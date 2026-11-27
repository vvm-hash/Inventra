import { NextResponse } from 'next/server';
import { formatDbError, query } from '@/lib/db';
import type { DashboardKPIs } from '@/types';

export async function GET() {
  try {
    const [kpiRow] = await query<DashboardKPIs>(`
      SELECT
        (SELECT COUNT(*) FROM products WHERE status = 'ACTIVE')          AS active_products,
        (SELECT COUNT(*) FROM suppliers WHERE is_active = 1)             AS active_suppliers,
        (SELECT ROUND(COALESCE(SUM(sl.quantity_on_hand * p.cost_price),0),2)
         FROM stock_levels sl JOIN products p ON p.product_id = sl.product_id
         WHERE p.status = 'ACTIVE')                                       AS total_stock_value,
        (SELECT ROUND(COALESCE(SUM(total_amount),0),2) FROM sales
         WHERE payment_status = 'PAID')                                   AS total_sales_revenue,
        (SELECT ROUND(COALESCE(SUM(total_amount),0),2) FROM purchases
         WHERE status = 'RECEIVED')                                       AS total_purchase_cost,
        (SELECT COUNT(*) FROM stock_levels sl JOIN products p
         ON p.product_id = sl.product_id
         WHERE sl.quantity_on_hand <= p.reorder_level
           AND p.status = 'ACTIVE')                                       AS low_stock_count
    `);

    const lowStock = await query(`SELECT * FROM vw_low_stock_alerts LIMIT 10`);
    const catSales = await query(`SELECT * FROM vw_sales_performance_by_category ORDER BY total_revenue DESC`);
    const topProducts = await query(`
      SELECT p.sku_code, p.product_name, c.category_name,
             SUM(si.quantity) AS total_units_sold,
             ROUND(SUM(si.quantity * si.selling_price),2) AS revenue
      FROM sale_items si
      JOIN products p ON p.product_id = si.product_id
      JOIN categories c ON c.category_id = p.category_id
      JOIN sales s ON s.sale_id = si.sale_id
      WHERE s.payment_status != 'REFUNDED'
      GROUP BY p.product_id, p.sku_code, p.product_name, c.category_name
      ORDER BY revenue DESC
      LIMIT 5
    `);
    const recentMovements = await query(`
      SELECT sm.*, p.product_name, p.sku_code
      FROM stock_movements sm
      JOIN products p ON p.product_id = sm.product_id
      ORDER BY sm.created_at DESC, sm.movement_id DESC
      LIMIT 8
    `);

    return NextResponse.json({
      data: { kpis: kpiRow, lowStock, catSales, topProducts, recentMovements }
    });
  } catch (err: unknown) {
    return NextResponse.json({ error: formatDbError(err) }, { status: 500 });
  }
}
