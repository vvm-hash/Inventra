import mysql from 'mysql2/promise';

declare global {
  // eslint-disable-next-line no-var
  var _mysqlPool: mysql.Pool | undefined;
}

const sslConfig =
  process.env.DB_SSL === 'true'
    ? { rejectUnauthorized: process.env.DB_SSL_REJECT_UNAUTHORIZED === 'true' }
    : undefined;

const pool =
  globalThis._mysqlPool ??
  mysql.createPool({
    host: process.env.DB_HOST || 'localhost',
    port: Number(process.env.DB_PORT) || 3306,
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
    database: process.env.DB_NAME || 'inventory_db',
    ...(sslConfig ? { ssl: sslConfig } : {}),
    waitForConnections: true,
    connectionLimit: 10,
    queueLimit: 0,
    dateStrings: true,
    decimalNumbers: true,
  });

if (process.env.NODE_ENV !== 'production') {
  globalThis._mysqlPool = pool;
}

export default pool;

export async function query<T = unknown>(
  sql: string,
  params?: unknown[]
): Promise<T[]> {
  const [rows] = await pool.execute(sql, params as Parameters<typeof pool.execute>[1]);
  return rows as T[];
}

export async function queryOne<T = unknown>(
  sql: string,
  params?: unknown[]
): Promise<T | null> {
  const rows = await query<T>(sql, params);
  return rows[0] ?? null;
}

export function formatDbError(err: unknown, fallback = 'Database operation failed'): string {
  const e = err as NodeJS.ErrnoException & { sqlMessage?: string };
  switch (e.code) {
    case 'ER_DUP_ENTRY':
      return e.sqlMessage?.includes('sku_code')
        ? 'A product with this SKU code already exists.'
        : e.sqlMessage?.includes('email')
        ? 'A supplier with this email already exists.'
        : e.sqlMessage?.includes('phone')
        ? 'A supplier with this phone number already exists.'
        : 'Duplicate entry violates a unique constraint.';
    case 'ER_ROW_IS_REFERENCED_2':
      return 'Cannot delete record because it is referenced by existing orders or movements.';
    case 'ER_NO_REFERENCED_ROW_2':
      return 'Selected category, supplier, or product does not exist.';
    case 'ER_CHECK_CONSTRAINT_VIOLATED':
      return 'Value violates database validation rules (e.g., negative price or quantity).';
    case 'ECONNREFUSED':
      return 'Unable to connect to MySQL server. Ensure MySQL is running and .env.local is configured.';
    case 'ER_ACCESS_DENIED_ERROR':
      return 'MySQL access denied. Check DB_USER and DB_PASSWORD in .env.local.';
    case 'ER_BAD_DB_ERROR':
      return 'Database "inventory_db" not found. Run sql/01_schema.sql, 02_views.sql, and 03_seed.sql.';
    default:
      return e.message || fallback;
  }
}
