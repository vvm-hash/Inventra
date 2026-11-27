import { NextRequest, NextResponse } from 'next/server';
import pool, { formatDbError } from '@/lib/db';
import type { MovementType } from '@/types';

export async function POST(req: NextRequest) {
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const { product_id, movement_type, quantity, reference_note } = await req.json() as {
      product_id: number;
      movement_type: MovementType;
      quantity: number;
      reference_note: string;
    };

    const qty = Number(quantity);
    if (!product_id || !movement_type || !qty || qty <= 0) {
      return NextResponse.json({ error: 'Product, adjustment type, and positive quantity are required.' }, { status: 400 });
    }

    const allowedIn = ['ADJUSTMENT_IN', 'RETURN_IN'];
    const allowedOut = ['ADJUSTMENT_OUT'];
    const isIn = allowedIn.includes(movement_type);
    const isOut = allowedOut.includes(movement_type);

    if (!isIn && !isOut) {
      return NextResponse.json({ error: 'Adjustment type must be ADJUSTMENT_IN, ADJUSTMENT_OUT, or RETURN_IN.' }, { status: 400 });
    }

    if (isOut) {
      const [rows] = await conn.execute(
        'SELECT quantity_on_hand FROM stock_levels WHERE product_id=? FOR UPDATE', [Number(product_id)]
      );
      const stock = (rows as Array<{ quantity_on_hand: number }>)[0];
      if (!stock || stock.quantity_on_hand < qty) {
        throw new Error(`Insufficient stock: on hand ${stock?.quantity_on_hand ?? 0}, requested ${qty}`);
      }
    }

    const delta = isIn ? qty : -qty;
    await conn.execute(
      'UPDATE stock_levels SET quantity_on_hand = quantity_on_hand + ? WHERE product_id=?',
      [delta, Number(product_id)]
    );

    await conn.execute(
      `INSERT INTO stock_movements (product_id, movement_type, quantity_change, reference_note)
       VALUES (?, ?, ?, ?)`,
      [Number(product_id), movement_type, delta, reference_note?.trim() || null]
    );

    await conn.commit();
    return NextResponse.json({ message: 'Stock adjustment recorded' });
  } catch (err: unknown) {
    await conn.rollback();
    return NextResponse.json({ error: formatDbError(err) }, { status: 400 });
  } finally {
    conn.release();
  }
}
