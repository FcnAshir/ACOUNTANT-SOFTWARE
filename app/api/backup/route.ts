import { NextRequest, NextResponse } from 'next/server';
import { getDatabase, replaceAllData } from '@/lib/db';
import { DatabaseSchema } from '@/lib/types';

export async function GET() {
  try {
    const db = await getDatabase();
    const backup = {
      app: 'ma-firoz-accounts',
      version: 2,
      exportDate: new Date().toISOString(),
      entries: db.entries,
      bills: db.bills,
      cheques: db.cheques,
      rates: db.rates,
    };

    return new NextResponse(JSON.stringify(backup, null, 2), {
      status: 200,
      headers: {
        'Content-Type': 'application/json',
        'Content-Disposition': `attachment; filename="ma-firoz-accounts-backup-${new Date().toISOString().slice(0, 10)}.json"`,
      },
    });
  } catch (error) {
    console.error('API /backup GET error:', error);
    return NextResponse.json({ success: false, error: 'Backup generation failed' }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const payload = await req.json();

    if (!payload || !Array.isArray(payload.entries)) {
      return NextResponse.json(
        { success: false, error: 'Invalid backup format. Missing entries array.' },
        { status: 400 }
      );
    }

    const currentDb = await getDatabase();
    const mode = payload.mode || 'merge'; // 'merge' or 'replace'

    if (mode === 'replace') {
      const newDb: DatabaseSchema = {
        entries: payload.entries || [],
        bills: payload.bills || [],
        cheques: payload.cheques || [],
        rates: payload.rates || currentDb.rates,
      };
      await replaceAllData(newDb);
      return NextResponse.json({
        success: true,
        message: `Restored ${newDb.entries.length} entries, ${newDb.bills.length} bills, ${newDb.cheques.length} cheques (replaced existing).`,
      });
    }

    // Default 'merge': avoid duplicate entries and bills
    const existingEntrySigs = new Set(
      currentDb.entries.map(
        (e) => `${e.book}|${e.date}|${(e.party || '').trim().toLowerCase()}|${e.ref || ''}|${e.debit}|${e.credit}`
      )
    );
    const existingBillNos = new Set(currentDb.bills.map((b) => b.no));
    const existingChequeSigs = new Set(
      currentDb.cheques.map(
        (c) => `${c.date}|${(c.party || '').trim().toLowerCase()}|${c.no || ''}|${c.amount}`
      )
    );

    let addedEntries = 0;
    for (const e of payload.entries) {
      const sig = `${e.book}|${e.date}|${(e.party || '').trim().toLowerCase()}|${e.ref || ''}|${e.debit}|${e.credit}`;
      if (!existingEntrySigs.has(sig)) {
        currentDb.entries.push(e);
        existingEntrySigs.add(sig);
        addedEntries++;
      }
    }

    let addedBills = 0;
    for (const b of payload.bills || []) {
      if (!existingBillNos.has(b.no)) {
        currentDb.bills.push(b);
        existingBillNos.add(b.no);
        addedBills++;
      }
    }

    let addedCheques = 0;
    for (const c of payload.cheques || []) {
      const sig = `${c.date}|${(c.party || '').trim().toLowerCase()}|${c.no || ''}|${c.amount}`;
      if (!existingChequeSigs.has(sig)) {
        currentDb.cheques.push(c);
        existingChequeSigs.add(sig);
        addedCheques++;
      }
    }

    if (payload.rates) {
      if (payload.rates.pr?.items?.length) {
        currentDb.rates.pr = payload.rates.pr;
      }
      if (payload.rates.std?.items?.length) {
        currentDb.rates.std = payload.rates.std;
      }
    }

    await replaceAllData(currentDb);

    return NextResponse.json({
      success: true,
      message: `Successfully merged: added ${addedEntries} entries, ${addedBills} bills, and ${addedCheques} cheques.`,
      stats: { addedEntries, addedBills, addedCheques },
    });
  } catch (error) {
    console.error('API /backup POST error:', error);
    return NextResponse.json({ success: false, error: 'Failed to restore backup' }, { status: 500 });
  }
}
