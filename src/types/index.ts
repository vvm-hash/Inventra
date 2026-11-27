// Shared TypeScript types for the Inventory Management System

export type ProductStatus = 'ACTIVE' | 'DISCONTINUED';
export type PurchaseStatus = 'PENDING' | 'RECEIVED' | 'CANCELLED';
export type PaymentStatus = 'PAID' | 'PENDING' | 'REFUNDED';
export type MovementType =
  | 'PURCHASE_IN'
  | 'SALE_OUT'
  | 'ADJUSTMENT_IN'
  | 'ADJUSTMENT_OUT'
  | 'RETURN_IN';
export type StockStatus = 'IN_STOCK' | 'LOW_STOCK' | 'OUT_OF_STOCK';

export interface Category {
  category_id: number;
  category_name: string;
  description: string | null;
  created_at: string;
}

export interface Supplier {
  supplier_id: number;
  supplier_name: string;
  contact_person: string | null;
  phone: string | null;
  email: string | null;
  city: string | null;
  is_active: number;
}

export interface Product {
  product_id: number;
  sku_code: string;
  product_name: string;
  brand_name: string;
  category_id: number;
  category_name?: string;
  primary_supplier_id?: number | null;
  primary_supplier_name?: string | null;
  image_url?: string | null;
  unit_price: number;
  cost_price: number;
  reorder_level: number;
  status: ProductStatus;
  created_at: string;
}

export interface StockLevel {
  stock_id: number;
  product_id: number;
  quantity_on_hand: number;
  reserved_qty: number;
  warehouse_zone: string;
  last_updated: string;
}

export interface ProductInventorySummary {
  product_id: number;
  sku_code: string;
  product_name: string;
  brand_name: string;
  category_id?: number;
  category_name: string;
  primary_supplier_id?: number | null;
  primary_supplier_name?: string | null;
  image_url?: string | null;
  cost_price: number;
  unit_price: number;
  margin: number;
  margin_pct: number;
  quantity_on_hand: number;
  reserved_qty: number;
  available_qty: number;
  stock_value_cost: number;
  stock_value_retail: number;
  reorder_level: number;
  warehouse_zone: string;
  status: ProductStatus;
  stock_status: StockStatus;
  last_updated: string;
}

export interface Purchase {
  purchase_id: number;
  supplier_id: number;
  supplier_name?: string;
  purchase_date: string;
  expected_delivery_date: string | null;
  delivered_date: string | null;
  status: PurchaseStatus;
  total_amount: number;
  notes: string | null;
  created_at: string;
}

export interface PurchaseItem {
  purchase_item_id: number;
  purchase_id: number;
  product_id: number;
  product_name?: string;
  sku_code?: string;
  quantity: number;
  unit_cost: number;
}

export interface Sale {
  sale_id: number;
  customer_name: string;
  sale_date: string;
  payment_status: PaymentStatus;
  total_amount: number;
  notes: string | null;
  created_at: string;
  items?: SaleItem[];
}

export interface SaleItem {
  sale_item_id: number;
  sale_id: number;
  product_id: number;
  product_name?: string;
  sku_code?: string;
  quantity: number;
  selling_price: number;
}

export interface StockMovement {
  movement_id: number;
  product_id: number;
  product_name?: string;
  sku_code?: string;
  movement_type: MovementType;
  quantity_change: number;
  reference_note: string | null;
  created_at: string;
}

export interface DashboardKPIs {
  active_products: number;
  active_suppliers: number;
  total_stock_value: number;
  total_sales_revenue: number;
  total_purchase_cost: number;
  low_stock_count: number;
}

export interface SupplierPurchaseSummary {
  supplier_id: number;
  supplier_name: string;
  contact_person: string | null;
  phone: string | null;
  email: string | null;
  city: string | null;
  is_active: number;
  total_orders: number;
  received_orders: number;
  pending_orders: number;
  cancelled_orders: number;
  total_spend: number;
  avg_order_value: number;
  last_order_date: string | null;
  last_delivery_date: string | null;
  last_delivered_date?: string | null;
  next_expected_delivery?: string | null;
}

export interface SalesLineReportRow {
  sale_id: number;
  sale_item_id: number;
  customer_name: string;
  sale_date: string;
  payment_status: PaymentStatus;
  sku_code: string;
  product_name: string;
  category_name: string;
  quantity: number;
  selling_price: number;
  line_total: number;
}

export interface CategorySalesPerformance {
  category_id: number;
  category_name: string;
  total_sales: number;
  units_sold: number;
  total_revenue: number;
  total_cogs: number;
  gross_profit: number;
  profit_margin_pct: number;
  avg_selling_price: number;
}

export interface ApiResponse<T = unknown> {
  data?: T;
  error?: string;
  message?: string;
}

export interface LineItem {
  product_id: number;
  quantity: number;
  unit_cost?: number;
  selling_price?: number;
}
