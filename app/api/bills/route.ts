import { NextRequest, NextResponse } from 'next/server';
import { getBills, createBill, deleteBill } from '@/lib/db';
import { round2 } from '@/lib/format';

export const dynamic = 'force-dynamic';

const noCacheHeaders = {
  'Cache-Control': 'no-store, no-cache, must-revalidate, proxy-revalidate',
};

export async function GET() {
  try {
    const bills = await getBills();
    return NextResponse.json(
      { success: true, data: bills },
      { headers: noCacheHeaders }
    );
  } catch (error) {
    console.error('API /bills GET error:', error);
    return NextResponse.json(
      { success: false, error: 'Failed to fetch bills' },
      { status: 500, headers: noCacheHeaders }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { party, book, date, list, basis, lines, disc } = body;

    if (!party || !book || !date || !lines || !Array.isArray(lines) || lines.length === 0) {
      return NextResponse.json(
        { success: false, error: 'Please provide all required bill details and line items' },
        { status: 400, headers: noCacheHeaders }
      );
    }

    const validLines = lines
      .filter((l) => l.name && Number(l.qty) > 0 && Number(l.rate) >= 0)
      .map((l) => ({
        pid: String(l.pid || ''),
        name: String(l.name),
        qty: Number(l.qty),
        rate: round2(l.rate),
      }));

    if (validLines.length === 0) {
      return NextResponse.json(
        { success: false, error: 'Bill must have at least one valid line item' },
        { status: 400, headers: noCacheHeaders }
      );
    }

    const subtotal = round2(validLines.reduce((s, l) => s + l.qty * l.rate, 0));
    const discountPercent = Math.max(0, Math.min(100, Number(disc) || 0));
    const discountAmount = round2((subtotal * discountPercent) / 100);
    const total = round2(subtotal - discountAmount);

    const result = await createBill({
      party: String(party).trim(),
      book,
      date,
      list: list || 'std',
      basis: basis || 'trade',
      lines: validLines,
      subtotal,
      disc: discountPercent,
      total,
    });

    return NextResponse.json(
      { success: true, data: result },
      { headers: noCacheHeaders }
    );
  } catch (error) {
    console.error('API /bills POST error:', error);
    return NextResponse.json(
      { success: false, error: 'Failed to create bill' },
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
        { success: false, error: 'Missing bill id' },
        { status: 400, headers: noCacheHeaders }
      );
    }

    const deleted = await deleteBill(id);
    return NextResponse.json(
      { success: true, deleted },
      { headers: noCacheHeaders }
    );
  } catch (error) {
    console.error('API /bills DELETE error:', error);
    return NextResponse.json(
      { success: false, error: 'Failed to delete bill' },
      { status: 500, headers: noCacheHeaders }
    );
  }
}
