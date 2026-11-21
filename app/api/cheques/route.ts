import { NextRequest, NextResponse } from 'next/server';
import { getCheques, addCheque, updateCheque, deleteCheque } from '@/lib/db';
import { round2 } from '@/lib/format';

export const dynamic = 'force-dynamic';

const noCacheHeaders = {
  'Cache-Control': 'no-store, no-cache, must-revalidate, proxy-revalidate',
};

export async function GET() {
  try {
    const cheques = await getCheques();
    return NextResponse.json(
      { success: true, data: cheques },
      { headers: noCacheHeaders }
    );
  } catch (error) {
    console.error('API /cheques GET error:', error);
    return NextResponse.json(
      { success: false, error: 'Failed to fetch cheques' },
      { status: 500, headers: noCacheHeaders }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { date, party, no, bank, amount, due, status } = body;

    if (!date || !party) {
      return NextResponse.json(
        { success: false, error: 'Date and party are required' },
        { status: 400, headers: noCacheHeaders }
      );
    }

    const amt = round2(amount);
    if (amt <= 0) {
      return NextResponse.json(
        { success: false, error: 'Enter a valid amount' },
        { status: 400, headers: noCacheHeaders }
      );
    }

    const cheque = await addCheque({
      date,
      party: String(party).trim(),
      no: no ? String(no).trim() : '',
      bank: bank ? String(bank).trim() : '',
      amount: amt,
      due: due || '',
      status: status || 'In hand',
    });

    return NextResponse.json(
      { success: true, data: cheque },
      { headers: noCacheHeaders }
    );
  } catch (error) {
    console.error('API /cheques POST error:', error);
    return NextResponse.json(
      { success: false, error: 'Failed to create cheque' },
      { status: 500, headers: noCacheHeaders }
    );
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const body = await req.json();
    const { id, date, party, no, bank, amount, due, status } = body;

    if (!id) {
      return NextResponse.json(
        { success: false, error: 'Missing cheque id' },
        { status: 400, headers: noCacheHeaders }
      );
    }

    const patch: Record<string, unknown> = {};
    if (date !== undefined) patch.date = date;
    if (party !== undefined) patch.party = String(party).trim();
    if (no !== undefined) patch.no = String(no).trim();
    if (bank !== undefined) patch.bank = String(bank).trim();
    if (amount !== undefined) patch.amount = round2(amount);
    if (due !== undefined) patch.due = due;
    if (status !== undefined) patch.status = status;

    const updated = await updateCheque(id, patch);
    if (!updated) {
      return NextResponse.json(
        { success: false, error: 'Cheque not found' },
        { status: 404, headers: noCacheHeaders }
      );
    }

    return NextResponse.json(
      { success: true, data: updated },
      { headers: noCacheHeaders }
    );
  } catch (error) {
    console.error('API /cheques PATCH error:', error);
    return NextResponse.json(
      { success: false, error: 'Failed to update cheque' },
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
        { success: false, error: 'Missing cheque id' },
        { status: 400, headers: noCacheHeaders }
      );
    }

    const deleted = await deleteCheque(id);
    return NextResponse.json(
      { success: true, deleted },
      { headers: noCacheHeaders }
    );
  } catch (error) {
    console.error('API /cheques DELETE error:', error);
    return NextResponse.json(
      { success: false, error: 'Failed to delete cheque' },
      { status: 500, headers: noCacheHeaders }
    );
  }
}
