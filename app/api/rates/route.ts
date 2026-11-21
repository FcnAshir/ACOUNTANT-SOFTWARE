import { NextRequest, NextResponse } from 'next/server';
import { getRates, saveRateList } from '@/lib/db';
import { RateItem } from '@/lib/types';

export const dynamic = 'force-dynamic';

const noCacheHeaders = {
  'Cache-Control': 'no-store, no-cache, must-revalidate, proxy-revalidate',
};

export async function GET() {
  try {
    const rates = await getRates();
    return NextResponse.json(
      { success: true, data: rates },
      { headers: noCacheHeaders }
    );
  } catch (error) {
    console.error('API /rates GET error:', error);
    return NextResponse.json(
      { success: false, error: 'Failed to fetch rates' },
      { status: 500, headers: noCacheHeaders }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { key, items, notes } = body;

    if (!key || (key !== 'pr' && key !== 'std')) {
      return NextResponse.json(
        { success: false, error: 'Invalid rate list key' },
        { status: 400, headers: noCacheHeaders }
      );
    }

    if (!items || !Array.isArray(items)) {
      return NextResponse.json(
        { success: false, error: 'Items array is required' },
        { status: 400, headers: noCacheHeaders }
      );
    }

    const sanitizedItems: RateItem[] = items.map((r, i) => ({
      id: r.id || `r-${Date.now()}-${i}`,
      name: String(r.name || '').trim(),
      g: Number(r.g) || 0,
      retail: Number(r.retail) || 0,
      trade: Number(r.trade) || 0,
      offer: Number(r.offer) || 0,
      extra: r.extra !== undefined ? Number(r.extra) : 0,
    }));

    const saved = await saveRateList(key, {
      items: sanitizedItems,
      notes: Array.isArray(notes) ? notes.map(String) : [],
    });

    return NextResponse.json(
      { success: true, data: saved },
      { headers: noCacheHeaders }
    );
  } catch (error) {
    console.error('API /rates POST error:', error);
    return NextResponse.json(
      { success: false, error: 'Failed to save rate list' },
      { status: 500, headers: noCacheHeaders }
    );
  }
}
