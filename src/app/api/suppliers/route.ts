import { NextRequest, NextResponse } from 'next/server';
import pool, { formatDbError, query } from '@/lib/db';
import type { SupplierPurchaseSummary } from '@/types';

const SUPPLIER_SORT_MAP: Record<string, string> = {
  name_asc: 'supplier_name ASC, supplier_id ASC',
  name_desc: 'supplier_name DESC, supplier_id ASC',
  id_asc: 'supplier_id ASC',
  city_asc: "CASE WHEN city IS NULL OR city = '' THEN 1 ELSE 0 END ASC, city ASC, supplier_name ASC",
  delivery_asc: 'CASE WHEN next_expected_delivery IS NOT NULL THEN 0 ELSE 1 END ASC, next_expected_delivery ASC, CASE WHEN last_delivery_date IS NOT NULL THEN 0 ELSE 1 END ASC, last_delivery_date ASC, supplier_name ASC',
  order_date_asc: 'CASE WHEN last_order_date IS NULL THEN 1 ELSE 0 END ASC, last_order_date ASC, supplier_name ASC',
  order_date_desc: 'CASE WHEN last_order_date IS NULL THEN 1 ELSE 0 END ASC, last_order_date DESC, supplier_name ASC',
  spend_asc: 'total_spend ASC, supplier_name ASC',
  spend_desc: 'total_spend DESC, supplier_name ASC',
  orders_asc: 'total_orders ASC, supplier_name ASC',
  orders_desc: 'total_orders DESC, supplier_name ASC',
  pending_desc: 'pending_orders DESC, next_expected_delivery ASC, supplier_name ASC',
};

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const search = searchParams.get('search') || '';
    const active = searchParams.get('active');
    const city = searchParams.get('city') || '';
    const deliveryStatus = searchParams.get('delivery_status') || '';
    const sort = searchParams.get('sort') || 'name_asc';

    let sql = `SELECT * FROM vw_supplier_purchase_summary WHERE 1=1`;
    const params: unknown[] = [];

    if (search) {
      sql += ' AND (supplier_name LIKE ? OR city LIKE ? OR contact_person LIKE ? OR email LIKE ? OR phone LIKE ?)';
      params.push(`%${search}%`, `%${search}%`, `%${search}%`, `%${search}%`, `%${search}%`);
    }
    if (active !== null && active !== '') {
      sql += ' AND is_active = ?';
      params.push(Number(active));
    }
    if (city) {
      sql += ' AND city = ?';
      params.push(city);
    }
    if (deliveryStatus === 'pending') {
      sql += ' AND pending_orders > 0';
    } else if (deliveryStatus === 'settled') {
      sql += ' AND total_orders > 0 AND pending_orders = 0';
    } else if (deliveryStatus === 'none') {
      sql += ' AND total_orders = 0';
    }

    const orderBy = SUPPLIER_SORT_MAP[sort] || SUPPLIER_SORT_MAP.name_asc;
    sql += ` ORDER BY ${orderBy}`;

    const rows = await query<SupplierPurchaseSummary>(sql, params);
    return NextResponse.json({ data: rows });
  } catch (err: unknown) {
    return NextResponse.json({ error: formatDbError(err) }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  const conn = await pool.getConnection();
  try {
    const { supplier_name, contact_person, phone, email, city, is_active } = await req.json();
    if (!supplier_name?.trim()) {
      return NextResponse.json({ error: 'Supplier name is required.' }, { status: 400 });
    }

    const activeVal = is_active === false || is_active === 0 ? 0 : 1;
    const [result] = await conn.execute(
      `INSERT INTO suppliers (supplier_name, contact_person, phone, email, city, is_active)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [
        supplier_name.trim(),
        contact_person?.trim() || null,
        phone?.trim() || null,
        email?.trim() || null,
        city?.trim() || null,
        activeVal,
      ]
    );
    return NextResponse.json({ message: 'Supplier created', data: { supplier_id: (result as { insertId: number }).insertId } }, { status: 201 });
  } catch (err: unknown) {
    return NextResponse.json({ error: formatDbError(err) }, { status: 400 });
  } finally {
    conn.release();
  }
}
