import { NextRequest, NextResponse } from 'next/server';
import pool, { formatDbError } from '@/lib/db';

export async function GET(_req: NextRequest, { params }: { params: { id: string } }) {
  const conn = await pool.getConnection();
  try {
    const [rows] = await conn.execute(
      `SELECT p.*, s.supplier_name FROM purchases p
       JOIN suppliers s ON s.supplier_id = p.supplier_id WHERE p.purchase_id=?`,
      [Number(params.id)]
    );
    const purchase = (rows as unknown[])[0];
    if (!purchase) return NextResponse.json({ error: 'Purchase order not found' }, { status: 404 });

    const [items] = await conn.execute(
      `SELECT pi.*, p.product_name, p.sku_code FROM purchase_items pi
       JOIN products p ON p.product_id = pi.product_id WHERE pi.purchase_id=?`,
      [Number(params.id)]
    );

    return NextResponse.json({ data: { ...(purchase as object), items } });
  } catch (err: unknown) {
    return NextResponse.json({ error: formatDbError(err) }, { status: 500 });
  } finally {
    conn.release();
  }
}

export async function PUT(req: NextRequest, { params }: { params: { id: string } }) {
  const conn = await pool.getConnection();
  try {
    const { status, notes } = await req.json();
    const [rows] = await conn.execute('SELECT status, notes FROM purchases WHERE purchase_id=?', [Number(params.id)]);
    const existing = (rows as Array<{ status: string; notes: string | null }>)[0];
    if (!existing) return NextResponse.json({ error: 'Purchase order not found' }, { status: 404 });

    if (existing.status === 'RECEIVED' && status && status !== 'RECEIVED') {
      return NextResponse.json({ error: 'Received purchase orders cannot be reverted or cancelled directly.' }, { status: 400 });
    }

    await conn.execute(
      'UPDATE purchases SET status=?, notes=? WHERE purchase_id=?',
      [status || existing.status, notes !== undefined ? (notes || null) : existing.notes, Number(params.id)]
    );
    return NextResponse.json({ message: 'Purchase updated' });
  } catch (err: unknown) {
    return NextResponse.json({ error: formatDbError(err) }, { status: 400 });
  } finally {
    conn.release();
  }
}

export async function DELETE(_req: NextRequest, { params }: { params: { id: string } }) {
  const conn = await pool.getConnection();
  try {
    const [rows] = await conn.execute('SELECT status FROM purchases WHERE purchase_id=?', [Number(params.id)]);
    const existing = (rows as Array<{ status: string }>)[0];
    if (!existing) return NextResponse.json({ error: 'Purchase order not found' }, { status: 404 });
    if (existing.status === 'RECEIVED') {
      return NextResponse.json({ error: 'Cannot delete a received purchase order (stock already posted).' }, { status: 400 });
    }
    await conn.execute('DELETE FROM purchases WHERE purchase_id=?', [Number(params.id)]);
    return NextResponse.json({ message: 'Purchase deleted' });
  } catch (err: unknown) {
    return NextResponse.json({ error: formatDbError(err) }, { status: 400 });
  } finally {
    conn.release();
  }
}
