import { NextRequest, NextResponse } from 'next/server';
import { formatDbError, query } from '@/lib/db';
import type { ProductInventorySummary, StockMovement } from '@/types';

const STOCK_SORT_MAP: Record<string, string> = {
  default: 'product_id ASC',
  stock_asc: 'quantity_on_hand ASC, product_id ASC',
  stock_desc: 'quantity_on_hand DESC, product_id ASC',
  avail_asc: 'available_qty ASC, product_id ASC',
  value_desc: 'stock_value_retail DESC, product_id ASC',
  shortage_desc: '(reorder_level - quantity_on_hand) DESC, quantity_on_hand ASC',
};

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const type = searchParams.get('type') || 'summary';
    const search = searchParams.get('search') || '';
    const zone = searchParams.get('zone') || '';
    const category = searchParams.get('category') || '';
    const stockStatus = searchParams.get('stock_status') || '';
    const sort = searchParams.get('sort') || 'default';

    if (type === 'movements') {
      const productId = searchParams.get('product_id');
      const movType = searchParams.get('movement_type');
      let sql = `
        SELECT sm.*, p.product_name, p.sku_code
        FROM stock_movements sm
        JOIN products p ON p.product_id = sm.product_id
        WHERE 1=1
      `;
      const params: unknown[] = [];
      if (productId) { sql += ' AND sm.product_id = ?'; params.push(Number(productId)); }
      if (movType) { sql += ' AND sm.movement_type = ?'; params.push(movType); }
      sql += ' ORDER BY sm.created_at DESC, sm.movement_id DESC LIMIT 200';
      const rows = await query<StockMovement>(sql, params);
      return NextResponse.json({ data: rows });
    }

    let sql = 'SELECT * FROM vw_product_inventory_summary WHERE 1=1';
    const params: unknown[] = [];
    if (search) {
      sql += ' AND (product_name LIKE ? OR sku_code LIKE ? OR brand_name LIKE ?)';
      params.push(`%${search}%`, `%${search}%`, `%${search}%`);
    }
    if (zone) {
      sql += ' AND warehouse_zone = ?';
      params.push(zone);
    }
    if (category) {
      sql += ' AND category_id = ?';
      params.push(Number(category));
    }
    if (stockStatus) {
      sql += ' AND stock_status = ?';
      params.push(stockStatus);
    }

    const orderBy = STOCK_SORT_MAP[sort] || STOCK_SORT_MAP.default;
    sql += ` ORDER BY ${orderBy}`;

    const rows = await query<ProductInventorySummary>(sql, params);
    return NextResponse.json({ data: rows });
  } catch (err: unknown) {
    return NextResponse.json({ error: formatDbError(err) }, { status: 500 });
  }
}
