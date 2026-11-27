import { NextRequest, NextResponse } from 'next/server';
import pool, { formatDbError, query } from '@/lib/db';
import type { ProductInventorySummary } from '@/types';

const SORT_MAP: Record<string, string> = {
  newest: 'p.product_id DESC',
  id_asc: 'p.product_id ASC',
  name_asc: 'p.product_name ASC, p.product_id ASC',
  name_desc: 'p.product_name DESC, p.product_id ASC',
  sku_asc: 'p.sku_code ASC, p.product_id ASC',
  brand_asc: 'p.brand_name ASC, p.product_name ASC',
  stock_asc: 'sl.quantity_on_hand ASC, p.product_id ASC',
  stock_desc: 'sl.quantity_on_hand DESC, p.product_id ASC',
  price_asc: 'p.unit_price ASC, p.product_id ASC',
  price_desc: 'p.unit_price DESC, p.product_id ASC',
  cost_asc: 'p.cost_price ASC, p.product_id ASC',
  value_asc: 'stock_value_retail ASC, p.product_id ASC',
  margin_asc: 'margin_pct ASC, p.product_id ASC',
  margin_desc: 'margin_pct DESC, p.product_id ASC',
};

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const search = searchParams.get('search') || '';
    const category = searchParams.get('category') || '';
    const brand = searchParams.get('brand') || '';
    const supplier = searchParams.get('supplier') || '';
    const zone = searchParams.get('zone') || '';
    const status = searchParams.get('status') || '';
    const stockStatus = searchParams.get('stock_status') || '';
    const sort = searchParams.get('sort') || 'newest';

    let sql = `
      SELECT p.product_id, p.sku_code, p.product_name, p.brand_name, c.category_name,
             p.category_id, p.primary_supplier_id, sup.supplier_name AS primary_supplier_name,
             p.image_url, p.cost_price, p.unit_price,
             ROUND(p.unit_price - p.cost_price, 2) AS margin,
             ROUND((p.unit_price - p.cost_price) / NULLIF(p.unit_price,0) * 100, 1) AS margin_pct,
             sl.quantity_on_hand, sl.reserved_qty,
             (sl.quantity_on_hand - sl.reserved_qty) AS available_qty,
             ROUND(sl.quantity_on_hand * p.cost_price, 2) AS stock_value_cost,
             ROUND(sl.quantity_on_hand * p.unit_price, 2) AS stock_value_retail,
             p.reorder_level, sl.warehouse_zone, p.status, sl.last_updated,
             CASE
               WHEN sl.quantity_on_hand = 0 THEN 'OUT_OF_STOCK'
               WHEN sl.quantity_on_hand <= p.reorder_level THEN 'LOW_STOCK'
               ELSE 'IN_STOCK'
             END AS stock_status
      FROM products p
      JOIN stock_levels sl ON sl.product_id = p.product_id
      JOIN categories c ON c.category_id = p.category_id
      LEFT JOIN suppliers sup ON sup.supplier_id = p.primary_supplier_id
      WHERE 1=1
    `;
    const params: unknown[] = [];

    if (search) {
      sql += ' AND (p.product_name LIKE ? OR p.sku_code LIKE ? OR p.brand_name LIKE ? OR sup.supplier_name LIKE ?)';
      params.push(`%${search}%`, `%${search}%`, `%${search}%`, `%${search}%`);
    }
    if (category) {
      sql += ' AND p.category_id = ?';
      params.push(Number(category));
    }
    if (brand) {
      sql += ' AND p.brand_name = ?';
      params.push(brand);
    }
    if (supplier) {
      sql += ' AND p.primary_supplier_id = ?';
      params.push(Number(supplier));
    }
    if (zone) {
      sql += ' AND sl.warehouse_zone = ?';
      params.push(zone);
    }
    if (status) {
      sql += ' AND p.status = ?';
      params.push(status);
    }

    const orderBy = SORT_MAP[sort] || SORT_MAP.newest;
    sql += ` ORDER BY ${orderBy}`;

    let rows = await query<ProductInventorySummary>(sql, params);
    if (stockStatus) {
      rows = rows.filter((r) => r.stock_status === stockStatus);
    }

    return NextResponse.json({ data: rows });
  } catch (err: unknown) {
    return NextResponse.json({ error: formatDbError(err) }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const body = await req.json();
    const {
      sku_code, product_name, brand_name, category_id, primary_supplier_id,
      image_url, unit_price, cost_price, reorder_level, status, warehouse_zone, initial_qty,
    } = body;

    if (!sku_code?.trim() || !product_name?.trim() || !category_id) {
      return NextResponse.json({ error: 'SKU code, product name, and category are required.' }, { status: 400 });
    }
    const uPrice = Number(unit_price ?? 0);
    const cPrice = Number(cost_price ?? 0);
    const rLevel = Number(reorder_level ?? 10);
    const initQty = Number(initial_qty ?? 0);
    if (uPrice < 0 || cPrice < 0 || rLevel < 0 || initQty < 0) {
      return NextResponse.json({ error: 'Prices, reorder level, and quantity cannot be negative.' }, { status: 400 });
    }

    const [result] = await conn.execute(
      `INSERT INTO products (sku_code, product_name, brand_name, category_id, primary_supplier_id, image_url, unit_price, cost_price, reorder_level, status)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        sku_code.trim().toUpperCase(),
        product_name.trim(),
        brand_name?.trim() || 'Generic',
        Number(category_id),
        primary_supplier_id ? Number(primary_supplier_id) : null,
        image_url?.trim() || null,
        uPrice,
        cPrice,
        rLevel,
        status || 'ACTIVE',
      ]
    );
    const productId = (result as { insertId: number }).insertId;

    await conn.execute(
      `INSERT INTO stock_levels (product_id, quantity_on_hand, reserved_qty, warehouse_zone)
       VALUES (?, ?, 0, ?)`,
      [productId, initQty, warehouse_zone || 'ZONE-A']
    );

    if (initQty > 0) {
      await conn.execute(
        `INSERT INTO stock_movements (product_id, movement_type, quantity_change, reference_note)
         VALUES (?, 'ADJUSTMENT_IN', ?, 'Opening stock on product creation')`,
        [productId, initQty]
      );
    }

    await conn.commit();
    return NextResponse.json({ message: 'Product created', data: { product_id: productId } }, { status: 201 });
  } catch (err: unknown) {
    await conn.rollback();
    return NextResponse.json({ error: formatDbError(err) }, { status: 400 });
  } finally {
    conn.release();
  }
}
