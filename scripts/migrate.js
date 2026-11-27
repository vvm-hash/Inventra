const fs = require('fs');
const path = require('path');
const mysql = require('mysql2/promise');

function loadEnvLocal(rootDir) {
  const envPath = path.join(rootDir, '.env.local');
  if (!fs.existsSync(envPath)) return;

  const lines = fs.readFileSync(envPath, 'utf8').split(/\r?\n/);
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eq = trimmed.indexOf('=');
    if (eq === -1) continue;
    const key = trimmed.slice(0, eq).trim();
    let val = trimmed.slice(eq + 1).trim();
    if (
      (val.startsWith('"') && val.endsWith('"')) ||
      (val.startsWith("'") && val.endsWith("'"))
    ) {
      val = val.slice(1, -1);
    }
    if (process.env[key] === undefined) {
      process.env[key] = val;
    }
  }
}

function targetDbSql(sql, dbName) {
  if (!dbName || dbName === 'inventory_db') return sql;
  return sql
    .replace(/CREATE DATABASE IF NOT EXISTS\s+inventory_db/gi, `CREATE DATABASE IF NOT EXISTS \`${dbName}\``)
    .replace(/USE\s+inventory_db\s*;/gi, `USE \`${dbName}\`;`);
}

async function ensureColumn(conn, dbName, tableName, columnName, alterSql) {
  const [rows] = await conn.execute(
    `SELECT 1 FROM INFORMATION_SCHEMA.COLUMNS
     WHERE TABLE_SCHEMA = ? AND TABLE_NAME = ? AND COLUMN_NAME = ?
     LIMIT 1`,
    [dbName, tableName, columnName]
  );
  if (rows.length === 0) {
    console.log(`[migrate] Adding missing column ${tableName}.${columnName}...`);
    await conn.query(alterSql);
  }
}

async function ensureForeignKey(conn, dbName, tableName, constraintName, alterSql) {
  const [rows] = await conn.execute(
    `SELECT 1 FROM INFORMATION_SCHEMA.TABLE_CONSTRAINTS
     WHERE CONSTRAINT_SCHEMA = ? AND TABLE_NAME = ? AND CONSTRAINT_NAME = ?
     LIMIT 1`,
    [dbName, tableName, constraintName]
  );
  if (rows.length === 0) {
    console.log(`[migrate] Adding missing constraint ${tableName}.${constraintName}...`);
    await conn.query(alterSql);
  }
}

async function main() {
  const rootDir = path.resolve(__dirname, '..');
  loadEnvLocal(rootDir);

  const dbName = process.env.DB_NAME || 'inventory_db';
  if (!/^[a-zA-Z0-9_]+$/.test(dbName)) {
    throw new Error(`Invalid DB_NAME "${dbName}". Only alphanumeric characters and underscores are allowed.`);
  }

  const sslConfig =
    process.env.DB_SSL === 'true'
      ? { rejectUnauthorized: process.env.DB_SSL_REJECT_UNAUTHORIZED === 'true' }
      : undefined;

  const host = process.env.DB_HOST || 'localhost';
  const port = Number(process.env.DB_PORT) || 3306;
  const user = process.env.DB_USER || 'root';
  const password = process.env.DB_PASSWORD || '';

  console.log(`[migrate] Connecting to MySQL at ${host}:${port} (database: ${dbName})...`);

  const conn = await mysql.createConnection({
    host,
    port,
    user,
    password,
    multipleStatements: true,
    ...(sslConfig ? { ssl: sslConfig } : {}),
  });

  try {
    const schemaPath = path.join(rootDir, 'sql', '01_schema.sql');
    const viewsPath = path.join(rootDir, 'sql', '02_views.sql');

    const schemaSql = targetDbSql(fs.readFileSync(schemaPath, 'utf8'), dbName);
    const viewsSql = targetDbSql(fs.readFileSync(viewsPath, 'utf8'), dbName);

    console.log('[migrate] Running sql/01_schema.sql...');
    await conn.query(schemaSql);

    await conn.query(`USE \`${dbName}\`;`);

    // Ensure idempotent schema evolution for columns added to pre-existing tables
    await ensureColumn(
      conn,
      dbName,
      'products',
      'brand_name',
      "ALTER TABLE products ADD COLUMN brand_name VARCHAR(120) NOT NULL DEFAULT 'Generic' AFTER product_name"
    );
    await ensureColumn(
      conn,
      dbName,
      'products',
      'primary_supplier_id',
      'ALTER TABLE products ADD COLUMN primary_supplier_id INT NULL AFTER category_id'
    );
    await ensureForeignKey(
      conn,
      dbName,
      'products',
      'fk_product_sup',
      'ALTER TABLE products ADD CONSTRAINT fk_product_sup FOREIGN KEY (primary_supplier_id) REFERENCES suppliers(supplier_id) ON DELETE SET NULL'
    );
    await ensureColumn(
      conn,
      dbName,
      'products',
      'image_url',
      'ALTER TABLE products ADD COLUMN image_url VARCHAR(500) NULL AFTER primary_supplier_id'
    );
    await ensureColumn(
      conn,
      dbName,
      'purchases',
      'expected_delivery_date',
      'ALTER TABLE purchases ADD COLUMN expected_delivery_date DATE NULL AFTER purchase_date'
    );
    await ensureColumn(
      conn,
      dbName,
      'purchases',
      'delivered_date',
      'ALTER TABLE purchases ADD COLUMN delivered_date DATE NULL AFTER expected_delivery_date'
    );

    console.log('[migrate] Running sql/02_views.sql...');
    await conn.query(viewsSql);

    console.log('[migrate] Migration completed successfully (seed data left untouched).');
  } finally {
    await conn.end();
  }
}

main().catch((err) => {
  console.error('[migrate] Migration failed:', err.message || err);
  process.exit(1);
});
