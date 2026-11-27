import { NextRequest, NextResponse } from 'next/server';
import pool, { formatDbError } from '@/lib/db';

export async function GET(_req: NextRequest, { params }: { params: { id: string } }) {
  const conn = await pool.getConnection();
  try {
    const [rows] = await conn.execute('SELECT * FROM suppliers WHERE supplier_id=?', [Number(params.id)]);
    const data = (rows as unknown[])[0];
    if (!data) return NextResponse.json({ error: 'Supplier not found' }, { status: 404 });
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
    const { supplier_name, contact_person, phone, email, city, is_active } = await req.json();
    if (!supplier_name?.trim()) {
      return NextResponse.json({ error: 'Supplier name is required.' }, { status: 400 });
    }
    await conn.execute(
      `UPDATE suppliers SET supplier_name=?, contact_person=?, phone=?, email=?, city=?, is_active=?
       WHERE supplier_id=?`,
      [
        supplier_name.trim(),
        contact_person?.trim() || null,
        phone?.trim() || null,
        email?.trim() || null,
        city?.trim() || null,
        is_active ? 1 : 0,
        Number(params.id),
      ]
    );
    return NextResponse.json({ message: 'Supplier updated' });
  } catch (err: unknown) {
    return NextResponse.json({ error: formatDbError(err) }, { status: 400 });
  } finally {
    conn.release();
  }
}

export async function DELETE(_req: NextRequest, { params }: { params: { id: string } }) {
  const conn = await pool.getConnection();
  try {
    await conn.execute('DELETE FROM suppliers WHERE supplier_id=?', [Number(params.id)]);
    return NextResponse.json({ message: 'Supplier deleted' });
  } catch (err: unknown) {
    const e = err as NodeJS.ErrnoException;
    if (e.code === 'ER_ROW_IS_REFERENCED_2') {
      return NextResponse.json({
        error: 'Cannot delete supplier with existing purchase orders. Set supplier to Inactive instead.',
      }, { status: 400 });
    }
    return NextResponse.json({ error: formatDbError(err) }, { status: 400 });
  } finally {
    conn.release();
  }
}
