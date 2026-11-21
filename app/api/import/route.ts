import { NextRequest, NextResponse } from 'next/server';
import { bulkInsertEntries, bulkInsertCheques, saveRateList, getRates } from '@/lib/db';
import { Entry, Cheque, RateItem } from '@/lib/types';
import { dshow, todayISO } from '@/lib/format';

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { kind, type, items, skipDuplicates = true, rateMode = 'add', fileName = 'imported' } = body;

    if (!items || !Array.isArray(items) || items.length === 0) {
      return NextResponse.json({ success: false, error: 'No items provided for import' }, { status: 400 });
    }

    if (kind === 'entry') {
      const entries: Entry[] = items.map((r, i) => ({
        id: `imp-ent-${Date.now()}-${i}`,
        book: r.book,
        date: r.date,
        party: String(r.party || '').trim(),
        ref: r.ref ? String(r.ref).trim() : '',
        narr: r.narr ? String(r.narr).trim() : '',
        debit: Number(r.debit) || 0,
        credit: Number(r.credit) || 0,
        ts: Date.now() + i,
      }));

      const res = await bulkInsertEntries(entries, skipDuplicates);
      return NextResponse.json({
        success: true,
        message: `Imported ${res.added} entries (${res.skipped} skipped duplicates)`,
        added: res.added,
        skipped: res.skipped,
      });
    }

    if (kind === 'cheque') {
      const cheques: Cheque[] = items.map((r, i) => ({
        id: `imp-chq-${Date.now()}-${i}`,
        date: r.date,
        party: String(r.party || '').trim(),
        no: r.no ? String(r.no).trim() : '',
        bank: r.bank ? String(r.bank).trim() : '',
        amount: Number(r.amount) || 0,
        due: r.due ? String(r.due) : '',
        status: r.status || 'In hand',
        ts: Date.now() + i,
      }));

      const res = await bulkInsertCheques(cheques, skipDuplicates);
      return NextResponse.json({
        success: true,
        message: `Imported ${res.added} cheques (${res.skipped} skipped duplicates)`,
        added: res.added,
        skipped: res.skipped,
      });
    }

    if (kind === 'rate') {
      const rateKey = (type === 'pr' ? 'pr' : 'std') as 'pr' | 'std';
      const currentRates = await getRates();
      const currentList = currentRates[rateKey];

      const newItems: RateItem[] = items.map((r, i) => ({
        id: `imp-rate-${Date.now()}-${i}`,
        name: String(r.name || '').trim(),
        g: Number(r.g) || 0,
        retail: Number(r.retail) || 0,
        trade: Number(r.trade) || 0,
        offer: Number(r.offer) || 0,
        extra: r.extra !== undefined ? Number(r.extra) : 0,
      }));

      const finalItems = rateMode === 'replace' ? newItems : [...currentList.items, ...newItems];
      const newNote = `Imported ${newItems.length} products from ${fileName} on ${dshow(todayISO())}`;
      const finalNotes = rateMode === 'replace' ? [newNote] : [...(currentList.notes || []), newNote];

      await saveRateList(rateKey, {
        items: finalItems,
        notes: finalNotes,
      });

      return NextResponse.json({
        success: true,
        message: `Imported ${newItems.length} items into ${rateKey.toUpperCase()} Rate List`,
        added: newItems.length,
        skipped: 0,
      });
    }

    return NextResponse.json({ success: false, error: 'Unknown import kind' }, { status: 400 });
  } catch (error) {
    console.error('API /import POST error:', error);
    return NextResponse.json({ success: false, error: 'Import failed' }, { status: 500 });
  }
}
