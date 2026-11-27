import { NextRequest, NextResponse } from 'next/server';
import { formatDbError, query } from '@/lib/db';
import type { StockMovement } from '@/types';

const MVT_SORT_MAP: Record<string, string> = {
  newest: 'sm.created_at DESC, sm.movement_id DESC',
  oldest: 'sm.created_at ASC, sm.movement_id ASC',
  qty_desc: 'ABS(sm.quantity_change) DESC, sm.movement_id DESC',
};

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const productId = searchParams.get('product_id');
    const movType = searchParams.get('movement_type');
    const direction = searchParams.get('direction') || '';
    const dateFrom = searchParams.get('date_from');
    const dateTo = searchParams.get('date_to');
    const search = searchParams.get('search') || '';
    const sort = searchParams.get('sort') || 'newest';

    let sql = `
      SELECT sm.*, p.product_name, p.sku_code
      FROM stock_movements sm
      JOIN products p ON p.product_id = sm.product_id
      WHERE 1=1
    `;
    const params: unknown[] = [];
    if (productId) { sql += ' AND sm.product_id = ?'; params.push(Number(productId)); }
    if (movType) { sql += ' AND sm.movement_type = ?'; params.push(movType); }
    if (direction === 'in') { sql += ' AND sm.quantity_change > 0'; }
    if (direction === 'out') { sql += ' AND sm.quantity_change < 0'; }
    if (dateFrom) { sql += ' AND DATE(sm.created_at) >= ?'; params.push(dateFrom); }
    if (dateTo) { sql += ' AND DATE(sm.created_at) <= ?'; params.push(dateTo); }
    if (search) {
      sql += ' AND (p.product_name LIKE ? OR p.sku_code LIKE ? OR sm.reference_note LIKE ?)';
      params.push(`%${search}%`, `%${search}%`, `%${search}%`);
    }

    const orderBy = MVT_SORT_MAP[sort] || MVT_SORT_MAP.newest;
    sql += ` ORDER BY ${orderBy} LIMIT 500`;

    const rows = await query<StockMovement>(sql, params);
    return NextResponse.json({ data: rows });
  } catch (err: unknown) {
    return NextResponse.json({ error: formatDbError(err) }, { status: 500 });
  }
}
