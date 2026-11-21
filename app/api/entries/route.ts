import { NextRequest, NextResponse } from 'next/server';
import { getEntries, addEntry, deleteEntry, updateEntry } from '@/lib/db';
import { BookType } from '@/lib/types';
import { round2 } from '@/lib/format';

export const dynamic = 'force-dynamic';

const noCacheHeaders = {
  'Cache-Control': 'no-store, no-cache, must-revalidate, proxy-revalidate',
};

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const book = searchParams.get('book') as BookType | null;
    const party = searchParams.get('party') || undefined;
    const q = searchParams.get('q') || undefined;

    const entries = await getEntries({
      book: book || undefined,
      party,
      q,
    });

    return NextResponse.json(
      { success: true, data: entries },
      { headers: noCacheHeaders }
    );
  } catch (error) {
    console.error('API /entries GET error:', error);
    return NextResponse.json(
      { success: false, error: 'Failed to fetch entries' },
      { status: 500, headers: noCacheHeaders }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { book, date, party, ref, narr, debit, credit } = body;

    if (!book || !date || !party) {
      return NextResponse.json(
        { success: false, error: 'Missing required fields (book, date, party)' },
        { status: 400, headers: noCacheHeaders }
      );
    }

    const dr = round2(debit);
    const cr = round2(credit);

    if (dr <= 0 && cr <= 0) {
      return NextResponse.json(
        { success: false, error: 'Enter a valid debit or credit amount' },
        { status: 400, headers: noCacheHeaders }
      );
    }

    const created = await addEntry({
      book,
      date,
      party: String(party).trim(),
      ref: ref ? String(ref).trim() : '',
      narr: narr ? String(narr).trim() : '',
      debit: dr,
      credit: cr,
    });

    return NextResponse.json(
      { success: true, data: created },
      { headers: noCacheHeaders }
    );
  } catch (error) {
    console.error('API /entries POST error:', error);
    return NextResponse.json(
      { success: false, error: 'Failed to create entry' },
      { status: 500, headers: noCacheHeaders }
    );
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const body = await req.json();
    const { id, date, party, ref, narr, debit, credit, book } = body;

    if (!id) {
      return NextResponse.json(
        { success: false, error: 'Missing entry id' },
        { status: 400, headers: noCacheHeaders }
      );
    }

    const patch: Record<string, unknown> = {};
    if (date !== undefined) patch.date = date;
    if (party !== undefined) patch.party = String(party).trim();
    if (ref !== undefined) patch.ref = String(ref).trim();
    if (narr !== undefined) patch.narr = String(narr).trim();
    if (debit !== undefined) patch.debit = round2(debit);
    if (credit !== undefined) patch.credit = round2(credit);
    if (book !== undefined) patch.book = book;

    const updated = await updateEntry(id, patch);
    if (!updated) {
      return NextResponse.json(
        { success: false, error: 'Entry not found' },
        { status: 404, headers: noCacheHeaders }
      );
    }

    return NextResponse.json(
      { success: true, data: updated },
      { headers: noCacheHeaders }
    );
  } catch (error) {
    console.error('API /entries PATCH error:', error);
    return NextResponse.json(
      { success: false, error: 'Failed to update entry' },
      { status: 500, headers: noCacheHeaders }
    );
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const id = searchParams.get('id');

    if (!id) {
      return NextResponse.json(
        { success: false, error: 'Missing entry id' },
        { status: 400, headers: noCacheHeaders }
      );
    }

    const deleted = await deleteEntry(id);
    return NextResponse.json(
      { success: true, deleted },
      { headers: noCacheHeaders }
    );
  } catch (error) {
    console.error('API /entries DELETE error:', error);
    return NextResponse.json(
      { success: false, error: 'Failed to delete entry' },
      { status: 500, headers: noCacheHeaders }
    );
  }
}
