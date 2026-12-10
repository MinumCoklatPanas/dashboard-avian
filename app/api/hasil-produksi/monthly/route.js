import { NextResponse } from 'next/server';
import { fetchMonthlyProduction } from '../../../../lib/server/hasilProduksiDaily';
import { requireAccess } from '../../../../lib/server/authorize';

const VALID_FACTORIES = new Set(['all', 'wotan', 'cirebon']);

export async function GET(request) {
  try {
    const { searchParams } = new URL(request.url);
    const factoryParam = String(searchParams.get('factory') || 'all').toLowerCase();
    const factory = VALID_FACTORIES.has(factoryParam) ? factoryParam : 'all';
    const denied = await requireAccess(request, 'produksi', factory);
    if (denied) return denied;

    const payload = await fetchMonthlyProduction(factory, { month: searchParams.get('month') });
    return NextResponse.json(payload, { status: 200 });
  } catch (error) {
    if (error instanceof RangeError) return NextResponse.json({ error: error.message }, { status: 400 });
    return NextResponse.json(
      {
        message: 'Failed to fetch monthly production data from backend.',
        error: error instanceof Error ? error.message : 'Unknown error',
      },
      { status: 500 },
    );
  }
}
