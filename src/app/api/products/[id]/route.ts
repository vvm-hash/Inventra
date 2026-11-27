import { NextRequest, NextResponse } from 'next/server';
import pool, { formatDbError } from '@/lib/db';

export async function GET(_req: NextRequest, { params }: { params: { id: string } }) {
  const conn = await pool.getConnection();
  try {
    const [rows] = await conn.execute(
      `SELECT p.*, c.category_name, sup.supplier_name AS primary_supplier_name,
              sl.quantity_on_hand, sl.reserved_qty, sl.warehouse_zone, sl.last_updated,
              CASE
                WHEN sl.quantity_on_hand = 0 THEN 'OUT_OF_STOCK'
                WHEN sl.quantity_on_hand <= p.reorder_level THEN 'LOW_STOCK'
                ELSE 'IN_STOCK'
              END AS stock_status
       FROM products p
       JOIN categories c ON c.category_id = p.category_id
       JOIN stock_levels sl ON sl.product_id = p.product_id
       LEFT JOIN suppliers sup ON sup.supplier_id = p.primary_supplier_id
       WHERE p.product_id = ?`,
      [Number(params.id)]
    );
    const data = (rows as unknown[])[0];
    if (!data) return NextResponse.json({ error: 'Product not found' }, { status: 404 });
    return NextResponse.json({ data });
  } catch (err: unknown) {
    return NextResponse.json({ error: formatDbError(err) }, { status: 500 });
  } finally {
    conn.release();
  }
}

export async function PUT(req: NextRequest, { params }: { params: { id: string } }) {
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const body = await req.json();
    const {
      sku_code, product_name, brand_name, category_id, primary_supplier_id,
      image_url, unit_price, cost_price, reorder_level, status, warehouse_zone,
    } = body;

    if (!sku_code?.trim() || !product_name?.trim() || !category_id) {
      return NextResponse.json({ error: 'SKU code, product name, and category are required.' }, { status: 400 });
    }
    if (Number(unit_price) < 0 || Number(cost_price) < 0 || Number(reorder_level) < 0) {
      return NextResponse.json({ error: 'Prices and reorder level cannot be negative.' }, { status: 400 });
    }

    await conn.execute(
      `UPDATE products SET sku_code=?, product_name=?, brand_name=?, category_id=?, primary_supplier_id=?,
       image_url=?, unit_price=?, cost_price=?, reorder_level=?, status=? WHERE product_id=?`,
      [
        sku_code.trim().toUpperCase(),
        product_name.trim(),
        brand_name?.trim() || 'Generic',
        Number(category_id),
        primary_supplier_id ? Number(primary_supplier_id) : null,
        image_url?.trim() || null,
        Number(unit_price),
        Number(cost_price),
        Number(reorder_level),
        status || 'ACTIVE',
        Number(params.id),
      ]
    );

    if (warehouse_zone) {
      await conn.execute(
        `UPDATE stock_levels SET warehouse_zone=? WHERE product_id=?`,
        [warehouse_zone, Number(params.id)]
      );
    }

    await conn.commit();
    return NextResponse.json({ message: 'Product updated' });
  } catch (err: unknown) {
    await conn.rollback();
    return NextResponse.json({ error: formatDbError(err) }, { status: 400 });
  } finally {
    conn.release();
  }
}

export async function DELETE(_req: NextRequest, { params }: { params: { id: string } }) {
  const conn = await pool.getConnection();
  try {
    await conn.execute(`DELETE FROM products WHERE product_id=?`, [Number(params.id)]);
    return NextResponse.json({ message: 'Product deleted' });
  } catch (err: unknown) {
    const e = err as NodeJS.ErrnoException;
    if (e.code === 'ER_ROW_IS_REFERENCED_2') {
      return NextResponse.json({
        error: 'Cannot delete product with existing purchase or sales history. Mark it DISCONTINUED instead.',
      }, { status: 400 });
    }
    return NextResponse.json({ error: formatDbError(err) }, { status: 400 });
  } finally {
    conn.release();
  }
}
