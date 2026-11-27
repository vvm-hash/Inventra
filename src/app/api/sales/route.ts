import { NextRequest, NextResponse } from 'next/server';
import pool, { formatDbError, query } from '@/lib/db';
import type { Sale, SaleItem } from '@/types';

const SALE_SORT_MAP: Record<string, string> = {
  date_desc: 'sale_date DESC, sale_id DESC',
  date_asc: 'sale_date ASC, sale_id ASC',
  total_desc: 'total_amount DESC, sale_id DESC',
  total_asc: 'total_amount ASC, sale_id DESC',
};

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const status = searchParams.get('status') || '';
    const dateFrom = searchParams.get('date_from') || '';
    const dateTo = searchParams.get('date_to') || '';
    const search = searchParams.get('search') || '';
    const amountTier = searchParams.get('amount_tier') || '';
    const sort = searchParams.get('sort') || 'date_desc';

    let sql = 'SELECT * FROM sales WHERE 1=1';
    const params: unknown[] = [];

    if (status) { sql += ' AND payment_status = ?'; params.push(status); }
    if (dateFrom) { sql += ' AND sale_date >= ?'; params.push(dateFrom); }
    if (dateTo) { sql += ' AND sale_date <= ?'; params.push(dateTo); }
    if (search) {
      sql += ` AND (
        customer_name LIKE ?
        OR notes LIKE ?
        OR CONCAT("S-", sale_id) LIKE ?
        OR EXISTS (
          SELECT 1 FROM sale_items si
          JOIN products p ON p.product_id = si.product_id
          WHERE si.sale_id = sales.sale_id
            AND (p.product_name LIKE ? OR p.sku_code LIKE ?)
        )
      )`;
      params.push(`%${search}%`, `%${search}%`, `%${search}%`, `%${search}%`, `%${search}%`);
    }
    if (amountTier === 'small') {
      sql += ' AND total_amount < 25000';
    } else if (amountTier === 'medium') {
      sql += ' AND total_amount >= 25000 AND total_amount <= 75000';
    } else if (amountTier === 'large') {
      sql += ' AND total_amount > 75000';
    }

    const orderBy = SALE_SORT_MAP[sort] || SALE_SORT_MAP.date_desc;
    sql += ` ORDER BY ${orderBy}`;

    const rows = await query<Sale>(sql, params);

    if (rows.length > 0) {
      const saleIds = rows.map((r) => r.sale_id);
      const placeholders = saleIds.map(() => '?').join(', ');
      const itemRows = await query<SaleItem>(
        `SELECT si.sale_item_id, si.sale_id, si.product_id,
                p.product_name, p.sku_code, si.quantity, si.selling_price
         FROM sale_items si
         JOIN products p ON p.product_id = si.product_id
         WHERE si.sale_id IN (${placeholders})
         ORDER BY si.sale_item_id ASC`,
        saleIds
      );

      const itemsBySale = new Map<number, SaleItem[]>();
      for (const item of itemRows) {
        const list = itemsBySale.get(item.sale_id);
        if (list) list.push(item);
        else itemsBySale.set(item.sale_id, [item]);
      }

      for (const row of rows) {
        row.items = itemsBySale.get(row.sale_id) ?? [];
      }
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
    const { customer_name, sale_date, payment_status, notes, items } = await req.json();

    if (!customer_name?.trim() || !sale_date || !items?.length) {
      return NextResponse.json({ error: 'Customer name, sale date, and at least one line item are required.' }, { status: 400 });
    }

    const typedItems = items as Array<{ product_id: number; quantity: number; selling_price: number }>;
    for (const item of typedItems) {
      if (!item.product_id || Number(item.quantity) <= 0 || Number(item.selling_price) < 0) {
        return NextResponse.json({ error: 'Each line item requires a product, positive quantity, and non-negative price.' }, { status: 400 });
      }
      const [rows] = await conn.execute(
        'SELECT quantity_on_hand, reserved_qty FROM stock_levels WHERE product_id=? FOR UPDATE',
        [Number(item.product_id)]
      );
      const stock = (rows as Array<{ quantity_on_hand: number; reserved_qty: number }>)[0];
      if (!stock) throw new Error(`Stock record not found for product ${item.product_id}`);
      const available = stock.quantity_on_hand - stock.reserved_qty;
      if (available < Number(item.quantity)) {
        const [pRows] = await conn.execute('SELECT product_name FROM products WHERE product_id=?', [Number(item.product_id)]);
        const pName = (pRows as Array<{ product_name: string }>)[0]?.product_name || `ID ${item.product_id}`;
        throw new Error(`Insufficient stock for "${pName}": available ${available}, requested ${item.quantity}`);
      }
    }

    const total = typedItems.reduce(
      (sum, i) => sum + Number(i.quantity) * Number(i.selling_price), 0
    );

    const [result] = await conn.execute(
      `INSERT INTO sales (customer_name, sale_date, payment_status, total_amount, notes)
       VALUES (?, ?, ?, ?, ?)`,
      [customer_name.trim(), sale_date, payment_status || 'PENDING', total, notes?.trim() || null]
    );
    const saleId = (result as { insertId: number }).insertId;

    for (const item of typedItems) {
      await conn.execute(
        `INSERT INTO sale_items (sale_id, product_id, quantity, selling_price) VALUES (?, ?, ?, ?)`,
        [saleId, Number(item.product_id), Number(item.quantity), Number(item.selling_price)]
      );
      await conn.execute(
        'UPDATE stock_levels SET quantity_on_hand = quantity_on_hand - ? WHERE product_id=?',
        [Number(item.quantity), Number(item.product_id)]
      );
      await conn.execute(
        `INSERT INTO stock_movements (product_id, movement_type, quantity_change, reference_note)
         VALUES (?, 'SALE_OUT', ?, ?)`,
        [Number(item.product_id), -Number(item.quantity), `Sale-${saleId} to ${customer_name.trim()}`]
      );
    }

    await conn.commit();
    return NextResponse.json({ message: 'Sale created', data: { sale_id: saleId } }, { status: 201 });
  } catch (err: unknown) {
    await conn.rollback();
    return NextResponse.json({ error: formatDbError(err) }, { status: 400 });
  } finally {
    conn.release();
  }
}
