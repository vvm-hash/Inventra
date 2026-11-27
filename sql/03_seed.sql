-- ============================================================
--  Inventory Management System — Seed Data (60-80 rows)
--  Team: Ved Vishnu Marathe, Sahil Kabita, Pavani Prasad
-- ============================================================

USE inventory_db;

-- ─────────────────────────────────────────────
-- Categories (8 rows)
-- ─────────────────────────────────────────────
INSERT INTO categories (category_name, description) VALUES
  ('Electronics',       'Consumer electronics, gadgets, and components'),
  ('Office Supplies',   'Stationery, paper, and office consumables'),
  ('Furniture',         'Desks, chairs, cabinets, and storage units'),
  ('Industrial Tools',  'Power tools, hand tools, and workshop equipment'),
  ('Packaging',         'Boxes, tapes, bubble wrap, and shipping material'),
  ('Cleaning Supplies', 'Janitorial and sanitation products'),
  ('Safety Equipment',  'PPE, helmets, gloves, and fire-safety items'),
  ('Networking',        'Routers, switches, cables, and network hardware');

-- ─────────────────────────────────────────────
-- Suppliers (10 rows)
-- ─────────────────────────────────────────────
INSERT INTO suppliers (supplier_name, contact_person, phone, email, city, is_active) VALUES
  ('TechSource Pvt Ltd',       'Ravi Kumar',       '9810001001', 'ravi@techsource.in',      'Mumbai',    1),
  ('OfficeWorld Traders',      'Meena Sharma',     '9810001002', 'meena@officeworld.in',    'Delhi',     1),
  ('FurniCraft Industries',    'Suresh Nair',      '9810001003', 'suresh@furnicraft.in',    'Bengaluru', 1),
  ('PowerTool Distributors',   'Anjali Mehta',     '9810001004', 'anjali@powertool.in',     'Chennai',   1),
  ('PackSmart Solutions',      'Farhan Shaikh',    '9810001005', 'farhan@packsmart.in',     'Pune',      1),
  ('CleanPro Supplies',        'Divya Pillai',     '9810001006', 'divya@cleanpro.in',       'Hyderabad', 1),
  ('SafeGuard Enterprises',    'Nikhil Joshi',     '9810001007', 'nikhil@safeguard.in',     'Ahmedabad', 1),
  ('NetLink Technologies',     'Priya Desai',      '9810001008', 'priya@netlink.in',        'Jaipur',    1),
  ('GlobalMart Wholesale',     'Amit Banerjee',    '9810001009', 'amit@globalmart.in',      'Kolkata',   1),
  ('SwiftCargo Imports',       'Kavitha Reddy',    '9810001010', 'kavitha@swiftcargo.in',   'Visakhapatnam', 0);

-- ─────────────────────────────────────────────
-- Products (20 rows)
-- ─────────────────────────────────────────────
INSERT INTO products (sku_code, product_name, brand_name, category_id, primary_supplier_id, image_url, unit_price, cost_price, reorder_level, status) VALUES
  ('EL-001', 'Wireless Bluetooth Headset',      'JBL',            1, 1, '/images/products/el-001.jpg',  3499.00, 2200.00,  15, 'ACTIVE'),
  ('EL-002', 'USB-C Charging Hub (7-port)',      'Anker',          1, 1, '/images/products/el-002.jpg',  1899.00, 1100.00,  20, 'ACTIVE'),
  ('EL-003', 'Mechanical Keyboard (TKL)',        'Keychron',       1, 1, '/images/products/el-003.jpg',  4999.00, 3200.00,  10, 'ACTIVE'),
  ('EL-004', 'Webcam 1080p Full HD',             'Logitech',       1, 1, '/images/products/el-004.jpg',  2799.00, 1750.00,  12, 'ACTIVE'),
  ('OS-001', 'A4 Copier Paper (500 sheets)',     'JK Paper',       2, 2, '/images/products/os-001.jpg',   399.00,  220.00,  50, 'ACTIVE'),
  ('OS-002', 'Ballpoint Pen (Box of 50)',        'Reynolds',       2, 2, '/images/products/os-002.jpg',   299.00,  150.00,  40, 'ACTIVE'),
  ('OS-003', 'Whiteboard Marker Set (12 pcs)',   'Camlin',         2, 2, '/images/products/os-003.jpg',   549.00,  310.00,  25, 'ACTIVE'),
  ('FU-001', 'Ergonomic Office Chair',           'Featherlite',    3, 3, '/images/products/fu-001.jpg', 12999.00, 8500.00,   5, 'ACTIVE'),
  ('FU-002', 'Height-Adjustable Standing Desk',  'Steelcase',      3, 3, '/images/products/fu-002.jpg', 24999.00,16000.00,   3, 'ACTIVE'),
  ('FU-003', 'Steel Filing Cabinet (4-drawer)',  'Godrej Interio', 3, 3, '/images/products/fu-003.jpg',  8499.00, 5400.00,   4, 'ACTIVE'),
  ('IT-001', 'Cordless Drill (20V)',             'Bosch',          4, 4, '/images/products/it-001.jpg',  5499.00, 3600.00,   8, 'ACTIVE'),
  ('IT-002', 'Digital Caliper (150mm)',          'Mitutoyo',       4, 4, '/images/products/it-002.jpg',   899.00,  520.00,  10, 'ACTIVE'),
  ('PK-001', 'Corrugated Box (Medium, 10-pack)', 'PackRight',      5, 5, '/images/products/pk-001.jpg',   349.00,  180.00,  60, 'ACTIVE'),
  ('PK-002', 'Bubble Wrap Roll (50m)',           'AeroPack',       5, 5, '/images/products/pk-002.jpg',   599.00,  340.00,  30, 'ACTIVE'),
  ('CL-001', 'All-Purpose Disinfectant (5 L)',   'Lizol Pro',      6, 6, '/images/products/cl-001.jpg',   799.00,  450.00,  20, 'ACTIVE'),
  ('CL-002', 'Microfiber Mop & Bucket Set',      'Scotch-Brite',   6, 6, '/images/products/cl-002.jpg',  1299.00,  780.00,  10, 'ACTIVE'),
  ('SE-001', 'Safety Helmet (Hard Hat, White)',  'Karam',          7, 7, '/images/products/se-001.jpg',   749.00,  420.00,  15, 'ACTIVE'),
  ('SE-002', 'Cut-Resistant Gloves (Pair)',      '3M',             7, 7, '/images/products/se-002.jpg',   349.00,  200.00,  25, 'ACTIVE'),
  ('NW-001', 'Gigabit Network Switch (8-port)',  'TP-Link',        8, 8, '/images/products/nw-001.jpg',  3299.00, 2100.00,   8, 'ACTIVE'),
  ('NW-002', 'CAT6 Ethernet Cable (50m Reel)',   'D-Link',         8, 8, '/images/products/nw-002.jpg',  1499.00,  850.00,  12, 'ACTIVE');

-- ─────────────────────────────────────────────
-- Stock Levels (one row per product, 20 rows)
-- ─────────────────────────────────────────────
INSERT INTO stock_levels (product_id, quantity_on_hand, reserved_qty, warehouse_zone) VALUES
  (1,  45, 5,  'ZONE-A'),
  (2,  80, 10, 'ZONE-A'),
  (3,  22, 2,  'ZONE-B'),
  (4,   8, 0,  'ZONE-A'),  -- LOW STOCK
  (5, 150, 20, 'ZONE-C'),
  (6, 200, 30, 'ZONE-C'),
  (7,  60, 5,  'ZONE-B'),
  (8,  12, 1,  'ZONE-D'),
  (9,   2, 0,  'ZONE-D'),  -- LOW STOCK
  (10,  7, 0,  'ZONE-D'),  -- LOW STOCK
  (11, 18, 2,  'ZONE-B'),
  (12, 35, 0,  'ZONE-B'),
  (13,120, 10, 'ZONE-C'),
  (14, 45, 5,  'ZONE-C'),
  (15, 30, 0,  'ZONE-A'),
  (16, 14, 0,  'ZONE-A'),  -- LOW STOCK
  (17, 40, 5,  'ZONE-B'),
  (18, 90, 15, 'ZONE-B'),
  (19, 20, 2,  'ZONE-A'),
  (20, 55, 0,  'ZONE-A');

-- ─────────────────────────────────────────────
-- Purchases (8 orders)
-- ─────────────────────────────────────────────
INSERT INTO purchases (supplier_id, purchase_date, expected_delivery_date, delivered_date, status, total_amount, notes) VALUES
  (1, '2025-10-05', '2025-10-09', '2025-10-08', 'RECEIVED',  158400.00, 'Q4 electronics restock'),
  (2, '2025-10-12', '2025-10-16', '2025-10-15', 'RECEIVED',   45600.00, 'Monthly office consumables'),
  (3, '2025-10-20', '2025-10-27', '2025-10-26', 'RECEIVED',  312000.00, 'Furniture for new wing'),
  (4, '2025-11-02', '2025-11-06', '2025-11-06', 'RECEIVED',   86400.00, 'Tools replenishment'),
  (5, '2025-11-08', '2025-11-15', NULL,         'PENDING',    28000.00, 'Packaging stock-up'),
  (6, '2025-11-14', '2025-11-21', NULL,         'PENDING',    18500.00, 'Cleaning quarterly order'),
  (7, '2025-11-18', NULL,         NULL,         'CANCELLED',  12000.00, 'Duplicate order — cancelled'),
  (8, '2025-11-22', '2025-11-29', NULL,         'PENDING',    67200.00, 'Network infra upgrade');

-- ─────────────────────────────────────────────
-- Purchase Items (18 rows across 8 purchases)
-- ─────────────────────────────────────────────
INSERT INTO purchase_items (purchase_id, product_id, quantity, unit_cost) VALUES
  (1,  1, 30, 2200.00),
  (1,  2, 40, 1100.00),
  (1,  4, 20, 1750.00),
  (2,  5, 80,  220.00),
  (2,  6, 60,  150.00),
  (2,  7, 30,  310.00),
  (3,  8, 10, 8500.00),
  (3,  9,  5,16000.00),
  (3, 10,  8, 5400.00),
  (4, 11, 15, 3600.00),
  (4, 12, 25,  520.00),
  (5, 13, 50,  180.00),
  (5, 14, 20,  340.00),
  (6, 15, 20,  450.00),
  (6, 16, 10,  780.00),
  (7, 17, 20,  420.00),
  (8, 19, 15, 2100.00),
  (8, 20, 20,  850.00);

-- ─────────────────────────────────────────────
-- Sales (10 sale orders)
-- ─────────────────────────────────────────────
INSERT INTO sales (customer_name, sale_date, payment_status, total_amount, notes) VALUES
  ('Infosys Ltd',              '2025-10-08', 'PAID',    87450.00, 'Bulk electronics order'),
  ('Delhi Public School',      '2025-10-15', 'PAID',    22350.00, 'Office supply order'),
  ('Tata Consultancy Services','2025-10-25', 'PAID',   149900.00, 'Furniture rollout'),
  ('Wipro Technologies',       '2025-11-01', 'PAID',    54950.00, 'Tools & safety gear'),
  ('Amazon Seller Central',    '2025-11-05', 'PENDING', 36400.00, 'Packaging bulk'),
  ('Flipkart Wholesale',       '2025-11-10', 'PAID',    47600.00, 'Mixed electronics'),
  ('Blue Star India',          '2025-11-13', 'PENDING', 19600.00, 'Cleaning products'),
  ('Mahindra & Mahindra',      '2025-11-17', 'PAID',    89250.00, 'Network setup'),
  ('HCL Technologies',         '2025-11-20', 'REFUNDED',34970.00, 'Returned — quality issue'),
  ('Reliance Retail',          '2025-11-24', 'PENDING', 62500.00, 'Mixed goods order');

-- ─────────────────────────────────────────────
-- Sale Items (22 rows across 10 sales)
-- ─────────────────────────────────────────────
INSERT INTO sale_items (sale_id, product_id, quantity, selling_price) VALUES
  (1,  1, 10, 3499.00),
  (1,  3,  5, 4999.00),
  (1,  4,  5, 2799.00),
  (2,  5, 20,  399.00),
  (2,  6, 30,  299.00),
  (2,  7, 15,  549.00),
  (3,  8,  5,12999.00),
  (3,  9,  2,24999.00),
  (3, 10,  3, 8499.00),
  (4, 11,  5, 5499.00),
  (4, 17, 10,  749.00),
  (4, 18, 20,  349.00),
  (5, 13, 50,  349.00),
  (5, 14, 20,  599.00),
  (6,  2, 15, 1899.00),
  (6,  1,  5, 3499.00),
  (7, 15, 10,  799.00),
  (7, 16,  8, 1299.00),
  (8, 19, 15, 3299.00),
  (8, 20, 25, 1499.00),
  (9,  3,  7, 4999.00),
  (10, 1, 10, 3499.00);

-- ─────────────────────────────────────────────
-- Stock Movements (20 rows — audit trail)
-- ─────────────────────────────────────────────
INSERT INTO stock_movements (product_id, movement_type, quantity_change, reference_note, created_at) VALUES
  (1,  'PURCHASE_IN',   30, 'PO-1 received from TechSource',           '2025-10-05 10:00:00'),
  (2,  'PURCHASE_IN',   40, 'PO-1 received from TechSource',           '2025-10-05 10:00:00'),
  (4,  'PURCHASE_IN',   20, 'PO-1 received from TechSource',           '2025-10-05 10:00:00'),
  (5,  'PURCHASE_IN',   80, 'PO-2 received from OfficeWorld',          '2025-10-12 11:00:00'),
  (6,  'PURCHASE_IN',   60, 'PO-2 received from OfficeWorld',          '2025-10-12 11:00:00'),
  (8,  'PURCHASE_IN',   10, 'PO-3 received from FurniCraft',           '2025-10-20 09:00:00'),
  (9,  'PURCHASE_IN',    5, 'PO-3 received from FurniCraft',           '2025-10-20 09:00:00'),
  (1,  'SALE_OUT',     -10, 'Sale-1 to Infosys Ltd',                   '2025-10-08 14:00:00'),
  (3,  'SALE_OUT',      -5, 'Sale-1 to Infosys Ltd',                   '2025-10-08 14:00:00'),
  (5,  'SALE_OUT',     -20, 'Sale-2 to Delhi Public School',           '2025-10-15 15:00:00'),
  (8,  'SALE_OUT',      -5, 'Sale-3 to TCS',                          '2025-10-25 16:00:00'),
  (11, 'SALE_OUT',      -5, 'Sale-4 to Wipro',                        '2025-11-01 11:00:00'),
  (13, 'SALE_OUT',     -50, 'Sale-5 to Amazon Seller Central',         '2025-11-05 10:00:00'),
  (2,  'SALE_OUT',     -15, 'Sale-6 to Flipkart Wholesale',            '2025-11-10 13:00:00'),
  (19, 'SALE_OUT',     -15, 'Sale-8 to Mahindra & Mahindra',           '2025-11-17 10:00:00'),
  (3,  'SALE_OUT',      -7, 'Sale-9 to HCL Technologies',              '2025-11-20 14:00:00'),
  (3,  'RETURN_IN',     7,  'Return-9 HCL Technologies refund',        '2025-11-21 09:00:00'),
  (4,  'ADJUSTMENT_OUT',-5, 'Damaged in warehouse — written off',      '2025-11-10 08:00:00'),
  (16, 'ADJUSTMENT_IN',  3, 'Found miscounted units in ZONE-A audit',  '2025-11-15 16:00:00'),
  (10, 'ADJUSTMENT_OUT',-2, 'Expired — disposed of per safety policy', '2025-11-18 09:00:00');
