import { NextRequest, NextResponse } from 'next/server';
import pool, { formatDbError } from '@/lib/db';

export async function POST(_req: NextRequest, { params }: { params: { id: string } }) {
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const purchaseId = Number(params.id);

    const [rows] = await conn.execute(
      'SELECT status FROM purchases WHERE purchase_id=? FOR UPDATE', [purchaseId]
    );
    const purchase = (rows as Array<{ status: string }>)[0];
    if (!purchase) return NextResponse.json({ error: 'Purchase order not found' }, { status: 404 });
    if (purchase.status !== 'PENDING') {
      return NextResponse.json({ error: `Purchase order is already ${purchase.status}` }, { status: 400 });
    }

    const [items] = await conn.execute(
      'SELECT product_id, quantity FROM purchase_items WHERE purchase_id=?', [purchaseId]
    );

    for (const item of items as Array<{ product_id: number; quantity: number }>) {
      await conn.execute(
        'UPDATE stock_levels SET quantity_on_hand = quantity_on_hand + ? WHERE product_id = ?',
        [item.quantity, item.product_id]
      );
      await conn.execute(
        `INSERT INTO stock_movements (product_id, movement_type, quantity_change, reference_note)
         VALUES (?, 'PURCHASE_IN', ?, ?)`,
        [item.product_id, item.quantity, `PO-${purchaseId} received`]
      );
    }

    await conn.execute(
      "UPDATE purchases SET status='RECEIVED', delivered_date=CURDATE() WHERE purchase_id=?",
      [purchaseId]
    );

    await conn.commit();
    return NextResponse.json({ message: 'Purchase marked as received and stock updated' });
  } catch (err: unknown) {
    await conn.rollback();
    return NextResponse.json({ error: formatDbError(err) }, { status: 500 });
  } finally {
    conn.release();
  }
}
