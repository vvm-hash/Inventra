import { NextRequest, NextResponse } from 'next/server';
import pool, { formatDbError, query } from '@/lib/db';
import type { Category } from '@/types';

export async function GET() {
  try {
    const rows = await query<Category>('SELECT * FROM categories ORDER BY category_name');
    return NextResponse.json({ data: rows });
  } catch (err: unknown) {
    return NextResponse.json({ error: formatDbError(err) }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  const conn = await pool.getConnection();
  try {
    const { category_name, description } = await req.json();
    if (!category_name?.trim()) return NextResponse.json({ error: 'Category name is required.' }, { status: 400 });
    const [result] = await conn.execute(
      'INSERT INTO categories (category_name, description) VALUES (?, ?)',
      [category_name.trim(), description?.trim() || null]
    );
    return NextResponse.json({ message: 'Category created', data: { category_id: (result as { insertId: number }).insertId } }, { status: 201 });
  } catch (err: unknown) {
    return NextResponse.json({ error: formatDbError(err) }, { status: 400 });
  } finally {
    conn.release();
  }
}
