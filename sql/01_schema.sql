-- ============================================================
--  Inventory Management System — Schema
--  Team: Ved Vishnu Marathe, Sahil Kabita, Pavani Prasad
--  Database: inventory_db
-- ============================================================

CREATE DATABASE IF NOT EXISTS inventory_db
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE inventory_db;

-- ─────────────────────────────────────────────
-- 1. categories
-- ─────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS categories (
  category_id   INT            NOT NULL AUTO_INCREMENT,
  category_name VARCHAR(100)   NOT NULL,
  description   TEXT,
  created_at    TIMESTAMP      NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT pk_categories    PRIMARY KEY (category_id),
  CONSTRAINT uq_category_name UNIQUE (category_name)
);

-- ─────────────────────────────────────────────
-- 2. suppliers
-- ─────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS suppliers (
  supplier_id     INT          NOT NULL AUTO_INCREMENT,
  supplier_name   VARCHAR(150) NOT NULL,
  contact_person  VARCHAR(100),
  phone           VARCHAR(20),
  email           VARCHAR(150),
  city            VARCHAR(100),
  is_active       TINYINT(1)   NOT NULL DEFAULT 1,
  CONSTRAINT pk_suppliers    PRIMARY KEY (supplier_id),
  CONSTRAINT uq_supplier_phone UNIQUE (phone),
  CONSTRAINT uq_supplier_email UNIQUE (email)
);

-- ─────────────────────────────────────────────
-- 3. products
-- ─────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS products (
  product_id          INT              NOT NULL AUTO_INCREMENT,
  sku_code            VARCHAR(50)      NOT NULL,
  product_name        VARCHAR(200)     NOT NULL,
  brand_name          VARCHAR(120)     NOT NULL DEFAULT 'Generic',
  category_id         INT              NOT NULL,
  primary_supplier_id INT,
  image_url           VARCHAR(500),
  unit_price          DECIMAL(12,2)    NOT NULL DEFAULT 0.00,
  cost_price          DECIMAL(12,2)    NOT NULL DEFAULT 0.00,
  reorder_level       INT              NOT NULL DEFAULT 10,
  status              VARCHAR(20)      NOT NULL DEFAULT 'ACTIVE',
  created_at          TIMESTAMP        NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT pk_products      PRIMARY KEY (product_id),
  CONSTRAINT uq_sku_code      UNIQUE (sku_code),
  CONSTRAINT fk_product_cat   FOREIGN KEY (category_id)
                              REFERENCES categories(category_id)
                              ON DELETE RESTRICT,
  CONSTRAINT fk_product_sup   FOREIGN KEY (primary_supplier_id)
                              REFERENCES suppliers(supplier_id)
                              ON DELETE SET NULL,
  CONSTRAINT chk_unit_price   CHECK (unit_price >= 0),
  CONSTRAINT chk_cost_price   CHECK (cost_price >= 0),
  CONSTRAINT chk_reorder      CHECK (reorder_level >= 0),
  CONSTRAINT chk_prd_status   CHECK (status IN ('ACTIVE','DISCONTINUED'))
);

-- ─────────────────────────────────────────────
-- 4. stock_levels  (one row per product)
-- ─────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS stock_levels (
  stock_id          INT          NOT NULL AUTO_INCREMENT,
  product_id        INT          NOT NULL,
  quantity_on_hand  INT          NOT NULL DEFAULT 0,
  reserved_qty      INT          NOT NULL DEFAULT 0,
  warehouse_zone    VARCHAR(20)  NOT NULL DEFAULT 'ZONE-A',
  last_updated      TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP
                                 ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT pk_stock_levels   PRIMARY KEY (stock_id),
  CONSTRAINT uq_stock_product  UNIQUE (product_id),
  CONSTRAINT fk_stock_product  FOREIGN KEY (product_id)
                               REFERENCES products(product_id)
                               ON DELETE CASCADE,
  CONSTRAINT chk_qty_on_hand   CHECK (quantity_on_hand >= 0),
  CONSTRAINT chk_reserved_qty  CHECK (reserved_qty >= 0)
);

-- ─────────────────────────────────────────────
-- 5a. purchases
-- ─────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS purchases (
  purchase_id            INT           NOT NULL AUTO_INCREMENT,
  supplier_id            INT           NOT NULL,
  purchase_date          DATE          NOT NULL,
  expected_delivery_date DATE,
  delivered_date         DATE,
  status                 VARCHAR(20)   NOT NULL DEFAULT 'PENDING',
  total_amount           DECIMAL(14,2) NOT NULL DEFAULT 0.00,
  notes                  TEXT,
  created_at             TIMESTAMP     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT pk_purchases     PRIMARY KEY (purchase_id),
  CONSTRAINT fk_pur_supplier  FOREIGN KEY (supplier_id)
                              REFERENCES suppliers(supplier_id)
                              ON DELETE RESTRICT,
  CONSTRAINT chk_pur_status   CHECK (status IN ('PENDING','RECEIVED','CANCELLED'))
);

-- ─────────────────────────────────────────────
-- 5b. purchase_items
-- ─────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS purchase_items (
  purchase_item_id INT           NOT NULL AUTO_INCREMENT,
  purchase_id      INT           NOT NULL,
  product_id       INT           NOT NULL,
  quantity         INT           NOT NULL,
  unit_cost        DECIMAL(12,2) NOT NULL DEFAULT 0.00,
  CONSTRAINT pk_purchase_items  PRIMARY KEY (purchase_item_id),
  CONSTRAINT fk_pi_purchase     FOREIGN KEY (purchase_id)
                                REFERENCES purchases(purchase_id)
                                ON DELETE CASCADE,
  CONSTRAINT fk_pi_product      FOREIGN KEY (product_id)
                                REFERENCES products(product_id)
                                ON DELETE RESTRICT,
  CONSTRAINT chk_pi_qty         CHECK (quantity > 0),
  CONSTRAINT chk_pi_cost        CHECK (unit_cost >= 0)
);

-- ─────────────────────────────────────────────
-- 6a. sales
-- ─────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS sales (
  sale_id         INT           NOT NULL AUTO_INCREMENT,
  customer_name   VARCHAR(200)  NOT NULL,
  sale_date       DATE          NOT NULL,
  payment_status  VARCHAR(20)   NOT NULL DEFAULT 'PENDING',
  total_amount    DECIMAL(14,2) NOT NULL DEFAULT 0.00,
  notes           TEXT,
  created_at      TIMESTAMP     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT pk_sales          PRIMARY KEY (sale_id),
  CONSTRAINT chk_pay_status    CHECK (payment_status IN ('PAID','PENDING','REFUNDED'))
);

-- ─────────────────────────────────────────────
-- 6b. sale_items
-- ─────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS sale_items (
  sale_item_id  INT           NOT NULL AUTO_INCREMENT,
  sale_id       INT           NOT NULL,
  product_id    INT           NOT NULL,
  quantity      INT           NOT NULL,
  selling_price DECIMAL(12,2) NOT NULL DEFAULT 0.00,
  CONSTRAINT pk_sale_items    PRIMARY KEY (sale_item_id),
  CONSTRAINT fk_si_sale       FOREIGN KEY (sale_id)
                              REFERENCES sales(sale_id)
                              ON DELETE CASCADE,
  CONSTRAINT fk_si_product    FOREIGN KEY (product_id)
                              REFERENCES products(product_id)
                              ON DELETE RESTRICT,
  CONSTRAINT chk_si_qty       CHECK (quantity > 0),
  CONSTRAINT chk_si_price     CHECK (selling_price >= 0)
);

-- ─────────────────────────────────────────────
-- 7. stock_movements  (audit log)
-- ─────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS stock_movements (
  movement_id     INT          NOT NULL AUTO_INCREMENT,
  product_id      INT          NOT NULL,
  movement_type   VARCHAR(30)  NOT NULL,
  quantity_change INT          NOT NULL,
  reference_note  VARCHAR(255),
  created_at      TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT pk_stock_movements PRIMARY KEY (movement_id),
  CONSTRAINT fk_sm_product      FOREIGN KEY (product_id)
                                REFERENCES products(product_id)
                                ON DELETE CASCADE,
  CONSTRAINT chk_mv_type        CHECK (movement_type IN (
    'PURCHASE_IN','SALE_OUT','ADJUSTMENT_IN','ADJUSTMENT_OUT','RETURN_IN'
  ))
);
