# Inventory Management System — Inventra

> **Team:** Ved Vishnu Marathe · Sahil Kabita · Pavani Prasad  
> **Stack:** Next.js 14 (App Router) · TypeScript · Tailwind CSS · MySQL via `mysql2/promise`

---

## ⚡ Quick Start

### 1. Set up MySQL
Run the SQL scripts in order:
```bash
mysql -u root -p < sql/01_schema.sql
mysql -u root -p < sql/02_views.sql
mysql -u root -p < sql/03_seed.sql
```

### 2. Configure environment
Edit `.env.local` with your MySQL credentials:
```env
DB_HOST=localhost
DB_PORT=3306
DB_USER=root
DB_PASSWORD=your_password
DB_NAME=inventory_db
```

### 3. Install & run
```bash
npm install
npm run dev
```
Open **http://localhost:3000**

---

## 📁 Project Structure

```
src/
├── app/
│   ├── api/              # Route Handlers (Next.js App Router)
│   │   ├── products/
│   │   ├── suppliers/
│   │   ├── purchases/
│   │   ├── sales/
│   │   ├── stock/
│   │   ├── movements/
│   │   ├── categories/
│   │   ├── dashboard/
│   │   └── reports/
│   ├── products/         # Products CRUD page
│   ├── suppliers/        # Suppliers CRUD page
│   ├── purchases/        # Purchase Orders page
│   ├── sales/            # Sales Orders page
│   ├── stock/            # Stock levels + movements
│   ├── reports/          # Analytics & reports
│   └── page.tsx          # Dashboard
├── components/
│   ├── Sidebar.tsx       # Navigation sidebar
│   ├── Drawer.tsx        # Slide-over drawer/modal
│   ├── Badge.tsx         # Status badges
│   ├── Toast.tsx         # Toast notifications
│   └── UI.tsx            # Shared UI components
├── lib/
│   └── db.ts             # MySQL singleton pool
└── types/
    └── index.ts          # Shared TypeScript types

sql/
├── 01_schema.sql         # CREATE TABLE (7 tables, FK, CHECK)
├── 02_views.sql          # 4 SQL views
├── 03_seed.sql           # 60-80 realistic seed rows
└── 04_queries.sql        # 12 analytical SQL queries
```

## 🗄️ Database Schema

7 related tables in 3NF/BCNF:
- `categories` → `products` → `stock_levels`
- `suppliers` → `purchases` → `purchase_items`
- `sales` → `sale_items`
- `stock_movements` (audit log)

## ✨ Features
- **Dashboard** — KPI cards, top products, low-stock alerts, category chart, movement feed
- **Products** — Full CRUD with filter by category/status/stock level, margin calculation
- **Suppliers** — Card layout CRUD with order stats per supplier
- **Purchase Orders** — Create POs with line items; one-click "Receive" updates stock
- **Sales Orders** — Create sales with stock validation; auto-decrements stock
- **Stock Management** — Live inventory table + movement history with full audit log
- **Stock Adjustments** — ADJUSTMENT_IN / ADJUSTMENT_OUT / RETURN_IN via dedicated form
- **Reports** — Overview, by-category profit analysis, supplier spend summary
