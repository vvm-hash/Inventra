-- ============================================================
--  Inventory Management System — Analytical SQL Queries
--  Team: Ved Vishnu Marathe, Sahil Kabita, Pavani Prasad
-- ============================================================

USE inventory_db;

-- ─────────────────────────────────────────────
-- Q1. Total inventory value by category
--     (cost basis & retail basis)
-- ─────────────────────────────────────────────
SELECT
  c.category_name,
  COUNT(p.product_id)                                 AS product_count,
  SUM(sl.quantity_on_hand)                            AS total_units,
  ROUND(SUM(sl.quantity_on_hand * p.cost_price), 2)   AS total_cost_value,
  ROUND(SUM(sl.quantity_on_hand * p.unit_price), 2)   AS total_retail_value
FROM categories c
JOIN products    p  ON p.category_id = c.category_id
JOIN stock_levels sl ON sl.product_id = p.product_id
WHERE p.status = 'ACTIVE'
GROUP BY c.category_id, c.category_name
ORDER BY total_retail_value DESC;

-- ─────────────────────────────────────────────
-- Q2. Products below reorder level (Low Stock Alert)
-- ─────────────────────────────────────────────
SELECT
  p.sku_code,
  p.product_name,
  c.category_name,
  sl.quantity_on_hand,
  p.reorder_level,
  (p.reorder_level - sl.quantity_on_hand) AS shortage_qty
FROM products p
JOIN stock_levels sl ON sl.product_id = p.product_id
JOIN categories  c  ON c.category_id  = p.category_id
WHERE sl.quantity_on_hand <= p.reorder_level
  AND p.status = 'ACTIVE'
ORDER BY shortage_qty DESC;

-- ─────────────────────────────────────────────
-- Q3. Top 5 best-selling products by revenue
-- ─────────────────────────────────────────────
SELECT
  p.sku_code,
  p.product_name,
  c.category_name,
  SUM(si.quantity)                               AS total_units_sold,
  ROUND(SUM(si.quantity * si.selling_price), 2)  AS total_revenue,
  ROUND(AVG(si.selling_price), 2)                AS avg_selling_price
FROM sale_items si
JOIN products  p ON p.product_id  = si.product_id
JOIN categories c ON c.category_id = p.category_id
JOIN sales      s ON s.sale_id     = si.sale_id
WHERE s.payment_status != 'REFUNDED'
GROUP BY p.product_id, p.sku_code, p.product_name, c.category_name
ORDER BY total_revenue DESC
LIMIT 5;

-- ─────────────────────────────────────────────
-- Q4. Monthly purchase spend per supplier (Oct–Nov 2025)
-- ─────────────────────────────────────────────
SELECT
  s.supplier_name,
  DATE_FORMAT(pu.purchase_date, '%Y-%m') AS purchase_month,
  COUNT(pu.purchase_id)                  AS orders_placed,
  SUM(pu.total_amount)                   AS month_spend
FROM purchases pu
JOIN suppliers s ON s.supplier_id = pu.supplier_id
WHERE pu.status != 'CANCELLED'
GROUP BY s.supplier_id, s.supplier_name, purchase_month
ORDER BY s.supplier_name, purchase_month;

-- ─────────────────────────────────────────────
-- Q5. Average sale order value by payment status
-- ─────────────────────────────────────────────
SELECT
  payment_status,
  COUNT(*)                        AS order_count,
  ROUND(AVG(total_amount), 2)     AS avg_order_value,
  ROUND(SUM(total_amount), 2)     AS total_amount
FROM sales
GROUP BY payment_status
ORDER BY total_amount DESC;

-- ─────────────────────────────────────────────
-- Q6. Products that have NEVER been sold
--     (using a subquery / NOT IN)
-- ─────────────────────────────────────────────
SELECT
  p.product_id,
  p.sku_code,
  p.product_name,
  c.category_name,
  sl.quantity_on_hand
FROM products p
JOIN categories  c  ON c.category_id  = p.category_id
JOIN stock_levels sl ON sl.product_id = p.product_id
WHERE p.product_id NOT IN (
  SELECT DISTINCT product_id FROM sale_items
)
ORDER BY p.product_id;

-- ─────────────────────────────────────────────
-- Q7. Gross profit per product (revenue vs COGS)
-- ─────────────────────────────────────────────
SELECT
  p.sku_code,
  p.product_name,
  SUM(si.quantity)                                            AS qty_sold,
  ROUND(SUM(si.quantity * si.selling_price), 2)               AS revenue,
  ROUND(SUM(si.quantity * p.cost_price), 2)                   AS cogs,
  ROUND(SUM(si.quantity * si.selling_price)
        - SUM(si.quantity * p.cost_price), 2)                 AS gross_profit,
  ROUND(
    (SUM(si.quantity * si.selling_price) - SUM(si.quantity * p.cost_price))
    / NULLIF(SUM(si.quantity * si.selling_price), 0) * 100, 1
  )                                                           AS margin_pct
FROM sale_items si
JOIN products p ON p.product_id = si.product_id
JOIN sales    s ON s.sale_id    = si.sale_id
WHERE s.payment_status = 'PAID'
GROUP BY p.product_id, p.sku_code, p.product_name
HAVING gross_profit > 0
ORDER BY gross_profit DESC;

-- ─────────────────────────────────────────────
-- Q8. Suppliers whose total spend exceeds ₹50,000
--     (HAVING clause with aggregate)
-- ─────────────────────────────────────────────
SELECT
  s.supplier_name,
  s.city,
  COUNT(pu.purchase_id)      AS total_orders,
  SUM(pu.total_amount)       AS total_spend,
  MAX(pu.purchase_date)      AS latest_order_date
FROM suppliers s
JOIN purchases pu ON pu.supplier_id = s.supplier_id
WHERE pu.status = 'RECEIVED'
GROUP BY s.supplier_id, s.supplier_name, s.city
HAVING total_spend > 50000
ORDER BY total_spend DESC;

-- ─────────────────────────────────────────────
-- Q9. Stock movement audit for a specific product
--     (parameterised: replace ? with product_id)
-- ─────────────────────────────────────────────
SELECT
  sm.movement_id,
  sm.movement_type,
  sm.quantity_change,
  sm.reference_note,
  sm.created_at,
  p.sku_code,
  p.product_name
FROM stock_movements sm
JOIN products p ON p.product_id = sm.product_id
WHERE sm.product_id = 1          -- replace with desired product_id
ORDER BY sm.created_at DESC;

-- ─────────────────────────────────────────────
-- Q10. Customer-wise total sales with item details
--      (multi-table JOIN: sales ➜ sale_items ➜ products ➜ categories)
-- ─────────────────────────────────────────────
SELECT
  s.customer_name,
  s.sale_date,
  s.payment_status,
  p.product_name,
  c.category_name,
  si.quantity,
  si.selling_price,
  ROUND(si.quantity * si.selling_price, 2) AS line_total
FROM sales s
JOIN sale_items si ON si.sale_id    = s.sale_id
JOIN products   p  ON p.product_id  = si.product_id
JOIN categories c  ON c.category_id = p.category_id
ORDER BY s.sale_date DESC, s.sale_id, si.sale_item_id;

-- ─────────────────────────────────────────────
-- Q11. Products with highest inbound vs outbound movement ratio
--      (nested subquery per movement type)
-- ─────────────────────────────────────────────
SELECT
  p.sku_code,
  p.product_name,
  COALESCE(inb.total_in,  0) AS total_in,
  COALESCE(outb.total_out, 0) AS total_out,
  COALESCE(inb.total_in, 0) - COALESCE(outb.total_out, 0) AS net_movement
FROM products p
LEFT JOIN (
  SELECT product_id, SUM(quantity_change) AS total_in
  FROM stock_movements
  WHERE movement_type IN ('PURCHASE_IN','ADJUSTMENT_IN','RETURN_IN')
  GROUP BY product_id
) inb ON inb.product_id = p.product_id
LEFT JOIN (
  SELECT product_id, ABS(SUM(quantity_change)) AS total_out
  FROM stock_movements
  WHERE movement_type IN ('SALE_OUT','ADJUSTMENT_OUT')
  GROUP BY product_id
) outb ON outb.product_id = p.product_id
ORDER BY net_movement DESC;

-- ─────────────────────────────────────────────
-- Q12. Summary dashboard KPIs (single-row result)
-- ─────────────────────────────────────────────
SELECT
  (SELECT COUNT(*) FROM products WHERE status = 'ACTIVE')          AS active_products,
  (SELECT COUNT(*) FROM suppliers WHERE is_active = 1)             AS active_suppliers,
  (SELECT ROUND(SUM(sl.quantity_on_hand * p.cost_price),2)
   FROM stock_levels sl JOIN products p ON p.product_id = sl.product_id
   WHERE p.status = 'ACTIVE')                                       AS total_stock_value,
  (SELECT ROUND(SUM(total_amount),2) FROM sales
   WHERE payment_status = 'PAID')                                   AS total_sales_revenue,
  (SELECT ROUND(SUM(total_amount),2) FROM purchases
   WHERE status = 'RECEIVED')                                       AS total_purchase_cost,
  (SELECT COUNT(*) FROM stock_levels sl JOIN products p
   ON p.product_id = sl.product_id
   WHERE sl.quantity_on_hand <= p.reorder_level
     AND p.status = 'ACTIVE')                                       AS low_stock_count;
