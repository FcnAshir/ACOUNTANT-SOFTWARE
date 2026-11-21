'use client';

import React from 'react';
import { ArrowUpRight } from 'lucide-react';
import { BookType } from '@/lib/types';
import { BOOKS } from '@/lib/rates';
import { f2, rs } from '@/lib/format';

interface SummaryViewProps {
  stats: {
    books?: Record<BookType, { dr: number; cr: number; bal: number; count: number }>;
    cheques?: Record<string, { count: number; amount: number }>;
    receivable?: number;
    cashInHand?: number;
    chequesInHand?: number;
    readyToBank?: number;
    totalBills?: number;
    totalBilledAmount?: number;
    topParties?: { party: string; book: BookType; balance: number }[];
    topExpenseHeads?: { name: string; thisMonth: number; allTime: number }[];
  } | null;
  onNavigate: (view: string, party?: string) => void;
}

export default function SummaryView({ stats, onNavigate }: SummaryViewProps) {
  const books = stats?.books;
  const topParties = stats?.topParties || [];
  const topExpenseHeads = stats?.topExpenseHeads || [];

  return (
    <div className="space-y-6">
      {/* 5 KPI Stat Tiles */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3.5">
        <div className="bg-[var(--panel)] border border-[var(--line)] rounded-xl p-4 shadow-sm">
          <div className="text-xs uppercase font-semibold tracking-wider text-[var(--muted)]">
            Receivable
          </div>
          <div className="font-mono text-2xl font-bold mt-1 text-[var(--neg)]">
            {rs(stats?.receivable ?? 0)}
          </div>
          <div className="text-xs text-[var(--muted)] mt-1">
            Tea + Malka + Soap
          </div>
        </div>

        <div className="bg-[var(--panel)] border border-[var(--line)] rounded-xl p-4 shadow-sm">
          <div className="text-xs uppercase font-semibold tracking-wider text-[var(--muted)]">
            Cash in Hand
          </div>
          <div className="font-mono text-2xl font-bold mt-1 text-[var(--pos)]">
            {rs(stats?.cashInHand ?? 0)}
          </div>
          <div className="text-xs text-[var(--muted)] mt-1">
            Cash + DL Cash
          </div>
        </div>

        <div className="bg-[var(--panel)] border border-[var(--line)] rounded-xl p-4 shadow-sm">
          <div className="text-xs uppercase font-semibold tracking-wider text-[var(--muted)]">
            Cheques in Hand
          </div>
          <div className="font-mono text-2xl font-bold mt-1 text-[var(--ink)]">
            {rs(stats?.chequesInHand ?? 0)}
          </div>
          <div className="text-xs text-[var(--muted)] mt-1">
            {stats?.cheques?.['In hand']?.count ?? 0} cheques
          </div>
        </div>

        <div className="bg-[var(--panel)] border border-[var(--line)] rounded-xl p-4 shadow-sm">
          <div className="text-xs uppercase font-semibold tracking-wider text-[var(--muted)]">
            Cash + Cheques
          </div>
          <div className="font-mono text-2xl font-bold mt-1 text-[var(--pos)]">
            {rs(stats?.readyToBank ?? 0)}
          </div>
          <div className="text-xs text-[var(--muted)] mt-1">
            Ready to bank
          </div>
        </div>

        <div className="bg-[var(--panel)] border border-[var(--line)] rounded-xl p-4 shadow-sm">
          <div className="text-xs uppercase font-semibold tracking-wider text-[var(--muted)]">
            Bills Raised
          </div>
          <div className="font-mono text-2xl font-bold mt-1 text-[var(--ink)]">
            {stats?.totalBills ?? 0}
          </div>
          <div className="text-xs text-[var(--muted)] mt-1">
            Total {rs(stats?.totalBilledAmount ?? 0)}
          </div>
        </div>
      </div>

      {/* 3 Overview Tables */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Books Balances */}
        <div className="bg-[var(--panel)] border border-[var(--line)] rounded-xl shadow-sm overflow-hidden">
          <div className="p-4 border-b border-[var(--line)] bg-[var(--soft)]/50">
            <h3 className="font-bold text-xs uppercase tracking-wider text-[var(--muted)]">
              All Books Trial Balance
            </h3>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-[var(--soft)] border-b border-[var(--line)] text-[var(--muted)] uppercase font-semibold text-[11px]">
                  <th className="py-2.5 px-3">Book</th>
                  <th className="py-2.5 px-3 text-right num">Debit</th>
                  <th className="py-2.5 px-3 text-right num">Credit</th>
                  <th className="py-2.5 px-3 text-right num">Balance</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--line)]">
                {books ? (
                  (Object.keys(BOOKS) as BookType[]).map((bKey) => {
                    const b = BOOKS[bKey];
                    const s = books[bKey] || { dr: 0, cr: 0, bal: 0, count: 0 };
                    return (
                      <tr
                        key={bKey}
                        onClick={() => onNavigate(bKey)}
                        className="hover:bg-[var(--soft)]/60 cursor-pointer transition-colors"
                      >
                        <td className="py-2.5 px-3 font-semibold text-[var(--focus)] hover:underline flex items-center gap-1">
                          <span>{b.title}</span>
                          <ArrowUpRight className="w-3 h-3 opacity-60" />
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono text-[var(--ink)]">
                          {f2(s.dr)}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono text-[var(--muted)]">
                          {b.cr ? f2(s.cr) : '-'}
                        </td>
                        <td
                          className={`py-2.5 px-3 text-right font-mono font-bold ${
                            s.bal > 0 && b.kind === 'party'
                              ? 'text-[var(--neg)]'
                              : s.bal >= 0
                              ? 'text-[var(--pos)]'
                              : 'text-[var(--neg)]'
                          }`}
                        >
                          {f2(s.bal)}
                        </td>
                      </tr>
                    );
                  })
                ) : (
                  <tr>
                    <td colSpan={4} className="py-8 text-center text-[var(--muted)]">
                      Loading books...
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Top Outstanding Parties */}
        <div className="bg-[var(--panel)] border border-[var(--line)] rounded-xl shadow-sm overflow-hidden">
          <div className="p-4 border-b border-[var(--line)] bg-[var(--soft)]/50">
            <h3 className="font-bold text-xs uppercase tracking-wider text-[var(--muted)]">
              Top Outstanding Parties (Receivable)
            </h3>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-[var(--soft)] border-b border-[var(--line)] text-[var(--muted)] uppercase font-semibold text-[11px]">
                  <th className="py-2.5 px-3">Party</th>
                  <th className="py-2.5 px-3">Ledger</th>
                  <th className="py-2.5 px-3 text-right num">Receivable</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--line)]">
                {topParties.length > 0 ? (
                  topParties.map((p, idx) => (
                    <tr
                      key={idx}
                      onClick={() => onNavigate(p.book, p.party)}
                      className="hover:bg-[var(--soft)]/60 cursor-pointer transition-colors"
                    >
                      <td className="py-2.5 px-3 font-semibold text-[var(--ink)] truncate max-w-[130px]">
                        {p.party}
                      </td>
                      <td className="py-2.5 px-3 text-[11px] text-[var(--muted)] uppercase font-medium">
                        {BOOKS[p.book]?.title || p.book}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono font-bold text-[var(--neg)] whitespace-nowrap">
                        {f2(p.balance)}
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={3} className="py-8 text-center text-[var(--muted)]">
                      No outstanding balances.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Expenses by Head */}
        <div className="bg-[var(--panel)] border border-[var(--line)] rounded-xl shadow-sm overflow-hidden">
          <div className="p-4 border-b border-[var(--line)] bg-[var(--soft)]/50">
            <h3 className="font-bold text-xs uppercase tracking-wider text-[var(--muted)]">
              Top Expenses by Head
            </h3>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-[var(--soft)] border-b border-[var(--line)] text-[var(--muted)] uppercase font-semibold text-[11px]">
                  <th className="py-2.5 px-3">Expense Head</th>
                  <th className="py-2.5 px-3 text-right num">This Month</th>
                  <th className="py-2.5 px-3 text-right num">All Time</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--line)]">
                {topExpenseHeads.length > 0 ? (
                  topExpenseHeads.map((h, idx) => (
                    <tr
                      key={idx}
                      onClick={() => onNavigate('expense', h.name)}
                      className="hover:bg-[var(--soft)]/60 cursor-pointer transition-colors"
                    >
                      <td className="py-2.5 px-3 font-semibold text-[var(--ink)] truncate max-w-[140px]">
                        {h.name}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono font-medium text-[var(--neg)]">
                        {f2(h.thisMonth)}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono font-bold text-[var(--ink)]">
                        {f2(h.allTime)}
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={3} className="py-8 text-center text-[var(--muted)]">
                      No expenses recorded yet.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
