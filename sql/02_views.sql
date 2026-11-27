-- ============================================================
--  Inventory Management System — Views
--  Team: Ved Vishnu Marathe, Sahil Kabita, Pavani Prasad
-- ============================================================

USE inventory_db;

-- ─────────────────────────────────────────────
-- View 1 : vw_low_stock_alerts
--   Products whose quantity_on_hand <= reorder_level
-- ─────────────────────────────────────────────
CREATE OR REPLACE VIEW vw_low_stock_alerts AS
SELECT
  p.product_id,
  p.sku_code,
  p.product_name,
  c.category_name,
  sl.quantity_on_hand,
  p.reorder_level,
  (p.reorder_level - sl.quantity_on_hand) AS shortage,
  sl.warehouse_zone,
  CASE
    WHEN sl.quantity_on_hand = 0            THEN 'OUT_OF_STOCK'
    WHEN sl.quantity_on_hand <= p.reorder_level THEN 'LOW_STOCK'
    ELSE 'IN_STOCK'
  END AS stock_status
FROM products p
JOIN stock_levels sl ON sl.product_id = p.product_id
JOIN categories  c  ON c.category_id  = p.category_id
WHERE p.status = 'ACTIVE'
  AND sl.quantity_on_hand <= p.reorder_level
ORDER BY shortage DESC;

-- ─────────────────────────────────────────────
-- View 2 : vw_product_inventory_summary
--   Full product detail with stock and financial metrics
-- ─────────────────────────────────────────────
CREATE OR REPLACE VIEW vw_product_inventory_summary AS
SELECT
  p.product_id,
  p.sku_code,
  p.product_name,
  p.brand_name,
  p.category_id,
  c.category_name,
  p.primary_supplier_id,
  sup.supplier_name                                                    AS primary_supplier_name,
  p.image_url,
  p.cost_price,
  p.unit_price,
  ROUND(p.unit_price - p.cost_price, 2)                                AS margin,
  ROUND((p.unit_price - p.cost_price) / NULLIF(p.unit_price,0) * 100, 1) AS margin_pct,
  sl.quantity_on_hand,
  sl.reserved_qty,
  (sl.quantity_on_hand - sl.reserved_qty)                              AS available_qty,
  ROUND(sl.quantity_on_hand * p.cost_price, 2)                        AS stock_value_cost,
  ROUND(sl.quantity_on_hand * p.unit_price, 2)                        AS stock_value_retail,
  p.reorder_level,
  sl.warehouse_zone,
  p.status,
  CASE
    WHEN sl.quantity_on_hand = 0                THEN 'OUT_OF_STOCK'
    WHEN sl.quantity_on_hand <= p.reorder_level THEN 'LOW_STOCK'
    ELSE 'IN_STOCK'
  END AS stock_status,
  sl.last_updated
FROM products p
JOIN stock_levels sl ON sl.product_id = p.product_id
JOIN categories  c   ON c.category_id  = p.category_id
LEFT JOIN suppliers sup ON sup.supplier_id = p.primary_supplier_id;

-- ─────────────────────────────────────────────
-- View 3 : vw_supplier_purchase_summary
--   Supplier-level purchase aggregates
-- ─────────────────────────────────────────────
CREATE OR REPLACE VIEW vw_supplier_purchase_summary AS
SELECT
  s.supplier_id,
  s.supplier_name,
  s.contact_person,
  s.phone,
  s.email,
  s.city,
  s.is_active,
  COUNT(DISTINCT pu.purchase_id)                           AS total_orders,
  COALESCE(SUM(CASE WHEN pu.status='RECEIVED'  THEN 1 END), 0) AS received_orders,
  COALESCE(SUM(CASE WHEN pu.status='PENDING'   THEN 1 END), 0) AS pending_orders,
  COALESCE(SUM(CASE WHEN pu.status='CANCELLED' THEN 1 END), 0) AS cancelled_orders,
  COALESCE(SUM(pu.total_amount), 0.00)                    AS total_spend,
  COALESCE(AVG(pu.total_amount), 0.00)                    AS avg_order_value,
  MAX(pu.purchase_date)                                   AS last_order_date,
  MAX(COALESCE(
    pu.delivered_date,
    CASE WHEN pu.status = 'PENDING' THEN pu.expected_delivery_date END
  ))                                                      AS last_delivery_date,
  MAX(pu.delivered_date)                                  AS last_delivered_date,
  MAX(CASE WHEN pu.status = 'PENDING' THEN pu.expected_delivery_date END) AS next_expected_delivery
FROM suppliers s
LEFT JOIN purchases pu ON pu.supplier_id = s.supplier_id
GROUP BY s.supplier_id, s.supplier_name, s.contact_person, s.phone, s.email, s.city, s.is_active;

-- ─────────────────────────────────────────────
-- View 4 : vw_sales_performance_by_category
--   Revenue, volume and margin metrics per category
-- ─────────────────────────────────────────────
CREATE OR REPLACE VIEW vw_sales_performance_by_category AS
SELECT
  c.category_id,
  c.category_name,
  COUNT(DISTINCT sl.sale_id)                                AS total_sales,
  SUM(si.quantity)                                          AS units_sold,
  ROUND(SUM(si.quantity * si.selling_price), 2)             AS total_revenue,
  ROUND(SUM(si.quantity * p.cost_price), 2)                 AS total_cogs,
  ROUND(SUM(si.quantity * si.selling_price)
        - SUM(si.quantity * p.cost_price), 2)               AS gross_profit,
  ROUND(
    (SUM(si.quantity * si.selling_price) - SUM(si.quantity * p.cost_price))
    / NULLIF(SUM(si.quantity * si.selling_price),0) * 100, 1
  )                                                         AS profit_margin_pct,
  ROUND(AVG(si.selling_price), 2)                           AS avg_selling_price
FROM categories c
LEFT JOIN products  p  ON p.category_id = c.category_id
LEFT JOIN sale_items si ON si.product_id = p.product_id
LEFT JOIN sales      sl ON sl.sale_id    = si.sale_id
GROUP BY c.category_id, c.category_name;
