import { NextResponse } from 'next/server';
import { getDatabase } from '@/lib/db';
import { BOOKS } from '@/lib/rates';
import { BookType, MonthlyFlowRow } from '@/lib/types';
import { todayISO, mshow, round2 } from '@/lib/format';

export const dynamic = 'force-dynamic';

const noCacheHeaders = {
  'Cache-Control': 'no-store, no-cache, must-revalidate, proxy-revalidate',
};

export async function GET() {
  try {
    const db = await getDatabase();
    const currentMonth = todayISO().slice(0, 7);

    // Book level stats
    const bookStats: Record<BookType, { dr: number; cr: number; bal: number; count: number }> = {
      tea: { dr: 0, cr: 0, bal: 0, count: 0 },
      malka: { dr: 0, cr: 0, bal: 0, count: 0 },
      soap: { dr: 0, cr: 0, bal: 0, count: 0 },
      dlcash: { dr: 0, cr: 0, bal: 0, count: 0 },
      cash: { dr: 0, cr: 0, bal: 0, count: 0 },
      expense: { dr: 0, cr: 0, bal: 0, count: 0 },
    };

    for (const e of db.entries) {
      if (bookStats[e.book]) {
        bookStats[e.book].dr += Number(e.debit) || 0;
        bookStats[e.book].cr += Number(e.credit) || 0;
        bookStats[e.book].count++;
      }
    }

    for (const key of Object.keys(bookStats) as BookType[]) {
      bookStats[key].dr = round2(bookStats[key].dr);
      bookStats[key].cr = round2(bookStats[key].cr);
      bookStats[key].bal = round2(bookStats[key].dr - bookStats[key].cr);
    }

    // Cheques stats
    const chequesBreakdown = {
      'In hand': { count: 0, amount: 0 },
      Deposited: { count: 0, amount: 0 },
      Cleared: { count: 0, amount: 0 },
      Bounced: { count: 0, amount: 0 },
    };

    for (const c of db.cheques) {
      const st = c.status || 'In hand';
      if (chequesBreakdown[st]) {
        chequesBreakdown[st].count++;
        chequesBreakdown[st].amount = round2(chequesBreakdown[st].amount + (Number(c.amount) || 0));
      }
    }

    const totalReceivable = round2(bookStats.tea.bal + bookStats.malka.bal + bookStats.soap.bal);
    const totalCash = round2(bookStats.cash.bal + bookStats.dlcash.bal);
    const chequesInHandAmount = chequesBreakdown['In hand'].amount;
    const readyToBank = round2(totalCash + chequesInHandAmount);

    // Expenses this month
    const expenseThisMonth = round2(
      db.entries
        .filter((e) => e.book === 'expense' && (e.date || '').startsWith(currentMonth))
        .reduce((sum, e) => sum + (Number(e.debit) || 0), 0)
    );

    // Top outstanding parties (Receivable > 0)
    const partyBalances = new Map<string, { party: string; book: BookType; balance: number }>();
    for (const e of db.entries) {
      if (BOOKS[e.book]?.kind === 'party') {
        const key = `${e.book}|${e.party.trim().toLowerCase()}`;
        const existing = partyBalances.get(key) || { party: e.party.trim(), book: e.book, balance: 0 };
        existing.balance = round2(existing.balance + ((Number(e.debit) || 0) - (Number(e.credit) || 0)));
        partyBalances.set(key, existing);
      }
    }

    const topParties = Array.from(partyBalances.values())
      .filter((p) => p.balance > 0.01)
      .sort((a, b) => b.balance - a.balance)
      .slice(0, 10);

    // Expenses by head
    const expenseHeads = new Map<string, { name: string; thisMonth: number; allTime: number }>();
    for (const e of db.entries) {
      if (e.book === 'expense') {
        const headName = e.party.trim() || 'General';
        const key = headName.toLowerCase();
        const existing = expenseHeads.get(key) || { name: headName, thisMonth: 0, allTime: 0 };
        const amt = Number(e.debit) || 0;
        existing.allTime = round2(existing.allTime + amt);
        if ((e.date || '').startsWith(currentMonth)) {
          existing.thisMonth = round2(existing.thisMonth + amt);
        }
        expenseHeads.set(key, existing);
      }
    }

    const topExpenseHeads = Array.from(expenseHeads.values())
      .sort((a, b) => b.allTime - a.allTime)
      .slice(0, 10);

    // Monthly flow helper
    const buildMonthlyFlow = (book: BookType): MonthlyFlowRow[] => {
      const monthMap = new Map<string, { dr: number; cr: number }>();
      const entries = db.entries
        .filter((e) => e.book === book)
        .sort((a, b) => (a.date || '').localeCompare(b.date || ''));

      for (const e of entries) {
        const m = (e.date || '').slice(0, 7);
        if (!m) continue;
        const curr = monthMap.get(m) || { dr: 0, cr: 0 };
        curr.dr += Number(e.debit) || 0;
        curr.cr += Number(e.credit) || 0;
        monthMap.set(m, curr);
      }

      const sortedMonths = Array.from(monthMap.keys()).sort();
      let running = 0;
      return sortedMonths.map((m) => {
        const vals = monthMap.get(m)!;
        const open = round2(running);
        const dr = round2(vals.dr);
        const cr = round2(vals.cr);
        running = round2(running + dr - cr);
        return {
          month: m,
          label: mshow(m),
          open,
          dr,
          cr,
          close: running,
        };
      });
    };

    const teaFlow = buildMonthlyFlow('tea');
    const malkaFlow = buildMonthlyFlow('malka');

    return NextResponse.json(
      {
        success: true,
        data: {
          books: bookStats,
          cheques: chequesBreakdown,
          receivable: totalReceivable,
          cashInHand: totalCash,
          chequesInHand: chequesInHandAmount,
          readyToBank,
          expenseThisMonth,
          totalExpense: bookStats.expense.dr,
          totalBills: db.bills.length,
          totalBilledAmount: round2(db.bills.reduce((s, b) => s + (Number(b.total) || 0), 0)),
          topParties,
          topExpenseHeads,
          teaFlow,
          malkaFlow,
        },
      },
      { headers: noCacheHeaders }
    );
  } catch (error) {
    console.error('API /stats GET error:', error);
    return NextResponse.json(
      { success: false, error: 'Failed to compute stats' },
      { status: 500, headers: noCacheHeaders }
    );
  }
}
