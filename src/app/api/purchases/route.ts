import { NextRequest, NextResponse } from 'next/server';
import pool, { formatDbError, query } from '@/lib/db';
import type { Purchase } from '@/types';

const PUR_SORT_MAP: Record<string, string> = {
  date_desc: 'p.purchase_date DESC, p.purchase_id DESC',
  delivery_asc: "CASE WHEN p.status='PENDING' AND p.expected_delivery_date IS NOT NULL THEN 0 ELSE 1 END ASC, p.expected_delivery_date ASC, p.purchase_date DESC",
  total_desc: 'p.total_amount DESC, p.purchase_id DESC',
  total_asc: 'p.total_amount ASC, p.purchase_id DESC',
};

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const status = searchParams.get('status') || '';
    const supplier = searchParams.get('supplier') || '';
    const dateFrom = searchParams.get('date_from') || '';
    const dateTo = searchParams.get('date_to') || '';
    const search = searchParams.get('search') || '';
    const sort = searchParams.get('sort') || 'date_desc';

    let sql = `
      SELECT p.*, s.supplier_name
      FROM purchases p
      JOIN suppliers s ON s.supplier_id = p.supplier_id
      WHERE 1=1
    `;
    const params: unknown[] = [];

    if (status) { sql += ' AND p.status = ?'; params.push(status); }
    if (supplier) { sql += ' AND p.supplier_id = ?'; params.push(Number(supplier)); }
    if (dateFrom) { sql += ' AND p.purchase_date >= ?'; params.push(dateFrom); }
    if (dateTo) { sql += ' AND p.purchase_date <= ?'; params.push(dateTo); }
    if (search) {
      sql += ' AND (s.supplier_name LIKE ? OR p.notes LIKE ? OR CONCAT("PO-", p.purchase_id) LIKE ?)';
      params.push(`%${search}%`, `%${search}%`, `%${search}%`);
    }

    const orderBy = PUR_SORT_MAP[sort] || PUR_SORT_MAP.date_desc;
    sql += ` ORDER BY ${orderBy}`;

    const rows = await query<Purchase>(sql, params);
    return NextResponse.json({ data: rows });
  } catch (err: unknown) {
    return NextResponse.json({ error: formatDbError(err) }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const { supplier_id, purchase_date, expected_delivery_date, status, notes, items } = await req.json();

    if (!supplier_id || !purchase_date || !items?.length) {
      return NextResponse.json({ error: 'Supplier, order date, and at least one line item are required.' }, { status: 400 });
    }

    const typedItems = items as Array<{ product_id: number; quantity: number; unit_cost: number }>;
    for (const item of typedItems) {
      if (!item.product_id || Number(item.quantity) <= 0 || Number(item.unit_cost) < 0) {
        return NextResponse.json({ error: 'Each item must have a product, positive quantity, and non-negative cost.' }, { status: 400 });
      }
    }

    const total = typedItems.reduce((sum, i) => sum + Number(i.quantity) * Number(i.unit_cost), 0);
    const initialStatus = status === 'RECEIVED' ? 'RECEIVED' : 'PENDING';
    const deliveredDate = initialStatus === 'RECEIVED' ? purchase_date : null;

    const [result] = await conn.execute(
      `INSERT INTO purchases (supplier_id, purchase_date, expected_delivery_date, delivered_date, status, total_amount, notes)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [
        Number(supplier_id),
        purchase_date,
        expected_delivery_date || null,
        deliveredDate,
        initialStatus,
        total,
        notes?.trim() || null,
      ]
    );
    const purchaseId = (result as { insertId: number }).insertId;

    for (const item of typedItems) {
      await conn.execute(
        `INSERT INTO purchase_items (purchase_id, product_id, quantity, unit_cost) VALUES (?, ?, ?, ?)`,
        [purchaseId, Number(item.product_id), Number(item.quantity), Number(item.unit_cost)]
      );

      if (initialStatus === 'RECEIVED') {
        await conn.execute(
          'UPDATE stock_levels SET quantity_on_hand = quantity_on_hand + ? WHERE product_id = ?',
          [Number(item.quantity), Number(item.product_id)]
        );
        await conn.execute(
          `INSERT INTO stock_movements (product_id, movement_type, quantity_change, reference_note)
           VALUES (?, 'PURCHASE_IN', ?, ?)`,
          [Number(item.product_id), Number(item.quantity), `PO-${purchaseId} received on creation`]
        );
      }
    }

    await conn.commit();
    return NextResponse.json({ message: 'Purchase order created', data: { purchase_id: purchaseId } }, { status: 201 });
  } catch (err: unknown) {
    await conn.rollback();
    return NextResponse.json({ error: formatDbError(err) }, { status: 400 });
  } finally {
    conn.release();
  }
}
