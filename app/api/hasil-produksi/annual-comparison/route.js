import { NextResponse } from 'next/server';
import { fetchAnnualComparison } from '../../../../lib/server/hasilProduksiDaily';
import { requireAccess } from '../../../../lib/server/authorize';

export const dynamic = 'force-dynamic';

const VALID_FACTORIES = new Set(['all', 'wotan', 'cirebon']);

export async function GET(request) {
  try {
    const { searchParams } = new URL(request.url);
    const requestedFactory = (searchParams.get('factory') || 'all').toLowerCase();
    const factory = VALID_FACTORIES.has(requestedFactory) ? requestedFactory : 'all';
    const denied = await requireAccess(request, 'produksi', factory);
    if (denied) return denied;
    const result = await fetchAnnualComparison(factory, { year: searchParams.get('year') });
    return NextResponse.json(result, { headers: { 'Cache-Control': 'no-store' } });
  } catch (error) {
    if (error instanceof RangeError) return NextResponse.json({ error: error.message }, { status: 400 });
    console.error('Annual production comparison failed:', error);
    return NextResponse.json({ error: 'Gagal memuat perbandingan produksi tahunan.' }, { status: 502 });
  }
}
