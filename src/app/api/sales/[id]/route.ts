import { NextRequest, NextResponse } from 'next/server';
import pool, { formatDbError } from '@/lib/db';

export async function GET(_req: NextRequest, { params }: { params: { id: string } }) {
  const conn = await pool.getConnection();
  try {
    const [rows] = await conn.execute('SELECT * FROM sales WHERE sale_id=?', [Number(params.id)]);
    const sale = (rows as unknown[])[0];
    if (!sale) return NextResponse.json({ error: 'Sale order not found' }, { status: 404 });

    const [items] = await conn.execute(
      `SELECT si.*, p.product_name, p.sku_code FROM sale_items si
       JOIN products p ON p.product_id = si.product_id WHERE si.sale_id=?`,
      [Number(params.id)]
    );
    return NextResponse.json({ data: { ...(sale as object), items } });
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
    const saleId = Number(params.id);
    const { payment_status, notes } = await req.json();

    const [rows] = await conn.execute('SELECT payment_status, notes, customer_name FROM sales WHERE sale_id=?', [saleId]);
    const existing = (rows as Array<{ payment_status: string; notes: string | null; customer_name: string }>)[0];
    if (!existing) return NextResponse.json({ error: 'Sale order not found' }, { status: 404 });

    if (existing.payment_status === 'REFUNDED' && payment_status !== 'REFUNDED') {
      return NextResponse.json({ error: 'Refunded orders cannot be reopened.' }, { status: 400 });
    }

    // If transitioning into REFUNDED, restore stock and record RETURN_IN movements
    if (payment_status === 'REFUNDED' && existing.payment_status !== 'REFUNDED') {
      const [items] = await conn.execute('SELECT product_id, quantity FROM sale_items WHERE sale_id=?', [saleId]);
      for (const item of items as Array<{ product_id: number; quantity: number }>) {
        await conn.execute(
          'UPDATE stock_levels SET quantity_on_hand = quantity_on_hand + ? WHERE product_id=?',
          [item.quantity, item.product_id]
        );
        await conn.execute(
          `INSERT INTO stock_movements (product_id, movement_type, quantity_change, reference_note)
           VALUES (?, 'RETURN_IN', ?, ?)`,
          [item.product_id, item.quantity, `Refund Sale-${saleId} (${existing.customer_name})`]
        );
      }
    }

    await conn.execute(
      'UPDATE sales SET payment_status=?, notes=? WHERE sale_id=?',
      [payment_status || existing.payment_status, notes !== undefined ? (notes || null) : existing.notes, saleId]
    );

    await conn.commit();
    return NextResponse.json({ message: 'Sale updated' });
  } catch (err: unknown) {
    await conn.rollback();
    return NextResponse.json({ error: formatDbError(err) }, { status: 400 });
  } finally {
    conn.release();
  }
}
