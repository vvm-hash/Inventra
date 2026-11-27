import { NextRequest, NextResponse } from 'next/server';
import { formatDbError, query } from '@/lib/db';

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const period = searchParams.get('period') || 'all'; // 'all' | 'monthly' | 'annual'
    const month = searchParams.get('month') || ''; // YYYY-MM
    const year = searchParams.get('year') || ''; // YYYY

    // Build optional date filters for sales & purchases
    let saleWhere = '';
    const saleParams: unknown[] = [];
    let purWhere = '';
    const purParams: unknown[] = [];

    if (period === 'monthly' && month) {
      saleWhere = " AND DATE_FORMAT(s.sale_date, '%Y-%m') = ?";
      saleParams.push(month);
      purWhere = " AND DATE_FORMAT(pu.purchase_date, '%Y-%m') = ?";
      purParams.push(month);
    } else if (period === 'annual' && year) {
      saleWhere = ' AND YEAR(s.sale_date) = ?';
      saleParams.push(Number(year));
      purWhere = ' AND YEAR(pu.purchase_date) = ?';
      purParams.push(Number(year));
    }

    const [stockValue] = await query<{
      total_cost_value: number;
      total_retail_value: number;
      total_units: number;
      avg_unit_price: number;
    }>(`
      SELECT
        ROUND(COALESCE(SUM(sl.quantity_on_hand * p.cost_price), 0), 2) AS total_cost_value,
        ROUND(COALESCE(SUM(sl.quantity_on_hand * p.unit_price), 0), 2) AS total_retail_value,
        COALESCE(SUM(sl.quantity_on_hand), 0) AS total_units,
        ROUND(COALESCE(AVG(p.unit_price), 0), 2) AS avg_unit_price
      FROM stock_levels sl JOIN products p ON p.product_id = sl.product_id
      WHERE p.status = 'ACTIVE'
    `);

    const categoryBreakdown = await query(`
      SELECT c.category_name,
             COUNT(p.product_id) AS product_count,
             COALESCE(SUM(sl.quantity_on_hand), 0) AS total_units,
             ROUND(COALESCE(SUM(sl.quantity_on_hand * p.cost_price), 0), 2) AS cost_value,
             ROUND(COALESCE(SUM(sl.quantity_on_hand * p.unit_price), 0), 2) AS retail_value
      FROM categories c
      JOIN products p ON p.category_id = c.category_id
      JOIN stock_levels sl ON sl.product_id = p.product_id
      WHERE p.status = 'ACTIVE'
      GROUP BY c.category_id, c.category_name
      ORDER BY retail_value DESC
    `);

    const salesVsPurchases = await query(`
      SELECT
        ROUND(COALESCE(SUM(CASE WHEN s.payment_status='PAID' THEN s.total_amount END),0),2) AS total_sales,
        ROUND(COALESCE(SUM(CASE WHEN s.payment_status='PENDING' THEN s.total_amount END),0),2) AS pending_sales,
        ROUND(COALESCE(AVG(CASE WHEN s.payment_status!='REFUNDED' THEN s.total_amount END),0),2) AS avg_sale_value,
        COUNT(DISTINCT s.sale_id) AS total_orders
      FROM sales s
      WHERE 1=1 ${saleWhere}
    `, saleParams);

    const [purchaseSummary] = await query(`
      SELECT
        ROUND(COALESCE(SUM(CASE WHEN pu.status='RECEIVED' THEN pu.total_amount END),0),2) AS received_total,
        ROUND(COALESCE(SUM(CASE WHEN pu.status='PENDING' THEN pu.total_amount END),0),2) AS pending_total,
        ROUND(COALESCE(AVG(CASE WHEN pu.status!='CANCELLED' THEN pu.total_amount END),0),2) AS avg_purchase_value,
        COUNT(*) AS total_purchase_orders
      FROM purchases pu
      WHERE 1=1 ${purWhere}
    `, purParams);

    const profitByCategory =
      period === 'all'
        ? await query(`SELECT * FROM vw_sales_performance_by_category ORDER BY gross_profit DESC`)
        : await query(`
            SELECT
              c.category_id,
              c.category_name,
              COUNT(DISTINCT s.sale_id) AS total_sales,
              COALESCE(SUM(si.quantity), 0) AS units_sold,
              ROUND(COALESCE(SUM(si.quantity * si.selling_price), 0), 2) AS total_revenue,
              ROUND(COALESCE(SUM(si.quantity * p.cost_price), 0), 2) AS total_cogs,
              ROUND(COALESCE(SUM(si.quantity * si.selling_price) - SUM(si.quantity * p.cost_price), 0), 2) AS gross_profit,
              ROUND(
                (SUM(si.quantity * si.selling_price) - SUM(si.quantity * p.cost_price))
                / NULLIF(SUM(si.quantity * si.selling_price), 0) * 100, 1
              ) AS profit_margin_pct,
              ROUND(COALESCE(AVG(si.selling_price), 0), 2) AS avg_selling_price
            FROM categories c
            LEFT JOIN products p ON p.category_id = c.category_id
            LEFT JOIN sale_items si ON si.product_id = p.product_id
            LEFT JOIN sales s ON s.sale_id = si.sale_id AND s.payment_status != 'REFUNDED' ${saleWhere}
            GROUP BY c.category_id, c.category_name
            ORDER BY gross_profit DESC
          `, saleParams);

    const supplierSummary =
      period === 'all'
        ? await query(`SELECT * FROM vw_supplier_purchase_summary ORDER BY total_spend DESC`)
        : await query(`
            SELECT
              s.supplier_id,
              s.supplier_name,
              s.contact_person,
              s.phone,
              s.email,
              s.city,
              s.is_active,
              COUNT(DISTINCT pu.purchase_id) AS total_orders,
              COALESCE(SUM(CASE WHEN pu.status='RECEIVED' THEN 1 END), 0) AS received_orders,
              COALESCE(SUM(CASE WHEN pu.status='PENDING' THEN 1 END), 0) AS pending_orders,
              COALESCE(SUM(CASE WHEN pu.status='CANCELLED' THEN 1 END), 0) AS cancelled_orders,
              COALESCE(SUM(pu.total_amount), 0.00) AS total_spend,
              COALESCE(AVG(pu.total_amount), 0.00) AS avg_order_value,
              MAX(pu.purchase_date) AS last_order_date,
              MAX(COALESCE(pu.delivered_date, CASE WHEN pu.status='PENDING' THEN pu.expected_delivery_date END)) AS last_delivery_date
            FROM suppliers s
            LEFT JOIN purchases pu ON pu.supplier_id = s.supplier_id ${purWhere}
            GROUP BY s.supplier_id, s.supplier_name, s.contact_person, s.phone, s.email, s.city, s.is_active
            ORDER BY total_spend DESC
          `, purParams);

    const salesLineReport = await query(`
      SELECT
        s.sale_id,
        si.sale_item_id,
        s.customer_name,
        s.sale_date,
        s.payment_status,
        p.sku_code,
        p.product_name,
        c.category_name,
        si.quantity,
        si.selling_price,
        ROUND(si.quantity * si.selling_price, 2) AS line_total
      FROM sales s
      JOIN sale_items si ON si.sale_id    = s.sale_id
      JOIN products   p  ON p.product_id  = si.product_id
      JOIN categories c  ON c.category_id = p.category_id
      WHERE 1=1 ${saleWhere}
      ORDER BY s.sale_date DESC, s.sale_id DESC, si.sale_item_id
      LIMIT 150
    `, saleParams);

    // Monthly trend (respecting annual year filter if selected, otherwise all months)
    const trendSaleWhere = period === 'annual' && year ? ' AND YEAR(sale_date) = ?' : '';
    const trendPurWhere = period === 'annual' && year ? ' AND YEAR(purchase_date) = ?' : '';
    const trendParams = period === 'annual' && year ? [Number(year), Number(year)] : [];

    const monthlyTrend = await query(`
      SELECT
        m.month_key,
        COALESCE(sr.sales_revenue, 0) AS sales_revenue,
        COALESCE(pr.purchase_spend, 0) AS purchase_spend
      FROM (
        SELECT DISTINCT DATE_FORMAT(sale_date, '%Y-%m') AS month_key FROM sales WHERE 1=1 ${trendSaleWhere}
        UNION
        SELECT DISTINCT DATE_FORMAT(purchase_date, '%Y-%m') AS month_key FROM purchases WHERE 1=1 ${trendPurWhere}
      ) m
      LEFT JOIN (
        SELECT DATE_FORMAT(sale_date, '%Y-%m') AS month_key, ROUND(SUM(total_amount), 2) AS sales_revenue
        FROM sales
        WHERE payment_status != 'REFUNDED'
        GROUP BY month_key
      ) sr ON sr.month_key = m.month_key
      LEFT JOIN (
        SELECT DATE_FORMAT(purchase_date, '%Y-%m') AS month_key, ROUND(SUM(total_amount), 2) AS purchase_spend
        FROM purchases
        WHERE status != 'CANCELLED'
        GROUP BY month_key
      ) pr ON pr.month_key = m.month_key
      ORDER BY m.month_key ASC
    `, trendParams);

    const stockHealthDistribution = await query(`
      SELECT stock_status, COUNT(*) AS count
      FROM vw_product_inventory_summary
      WHERE status = 'ACTIVE'
      GROUP BY stock_status
    `);

    const lowStockAlerts = await query(`SELECT * FROM vw_low_stock_alerts`);

    const periodChoices = await query<{ month_key: string }>(`
      SELECT DISTINCT month_key FROM (
        SELECT DATE_FORMAT(sale_date, '%Y-%m') AS month_key FROM sales
        UNION
        SELECT DATE_FORMAT(purchase_date, '%Y-%m') AS month_key FROM purchases
      ) t
      ORDER BY month_key DESC
    `);

    const availableMonths = periodChoices.map((r) => r.month_key);
    const availableYears = Array.from(new Set(availableMonths.map((m) => m.slice(0, 4))));

    return NextResponse.json({
      data: {
        stockValue,
        categoryBreakdown,
        salesVsPurchases: salesVsPurchases[0],
        purchaseSummary,
        profitByCategory,
        supplierSummary,
        salesLineReport,
        monthlyTrend,
        stockHealthDistribution,
        lowStockAlerts,
        availableMonths,
        availableYears,
      },
    });
  } catch (err: unknown) {
    return NextResponse.json({ error: formatDbError(err) }, { status: 500 });
  }
}
