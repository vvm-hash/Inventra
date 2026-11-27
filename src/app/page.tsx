'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { motion } from 'framer-motion';
import {
  Package, Truck, TrendingUp, AlertTriangle,
  ArrowUpRight, ArrowDownRight, Activity, ShoppingCart,
  Plus, ArrowRight,
} from 'lucide-react';
import { KPICard, PageHeader, LoadingSpinner, ErrorBanner } from '@/components/UI';
import { StockStatusBadge } from '@/components/Badge';
import { AnimatedBar, CascadeRow, PageTransition } from '@/components/MotionPrimitives';
import type { DashboardKPIs, ProductInventorySummary } from '@/types';

interface DashboardData {
  kpis: DashboardKPIs;
  lowStock: ProductInventorySummary[];
  topProducts: Array<{ sku_code: string; product_name: string; category_name: string; total_units_sold: number; revenue: number }>;
  recentMovements: Array<{ movement_id: number; product_name: string; sku_code: string; movement_type: string; quantity_change: number; created_at: string }>;
  catSales: Array<{ category_name: string; total_revenue: number; units_sold: number; gross_profit: number }>;
}

function fmt(n: number) {
  return new Intl.NumberFormat('en-IN', { maximumFractionDigits: 0 }).format(Number(n) || 0);
}
function fmtCur(n: number) {
  return new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(Number(n) || 0);
}

const mvtColors: Record<string, string> = {
  PURCHASE_IN:    'text-[#065F46] bg-[#D1FAE5]',
  SALE_OUT:       'text-[#9A3412] bg-[#FFEDD5]',
  ADJUSTMENT_IN:  'text-[#1E40AF] bg-[#EFF6FF]',
  ADJUSTMENT_OUT: 'text-[#92400E] bg-[#FEF3C7]',
  RETURN_IN:      'text-[#0F766E] bg-[#CCFBF1]',
};

export default function DashboardPage() {
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    fetch('/api/dashboard')
      .then((r) => r.json())
      .then((d) => {
        if (d.error) setError(d.error);
        else setData(d.data);
      })
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  }, []);

  const maxCatRev = data
    ? Math.max(1, ...data.catSales.map((c) => Number(c.total_revenue) || 0))
    : 1;

  const finMax = data
    ? Math.max(
        1,
        Number(data.kpis.total_stock_value) || 0,
        Number(data.kpis.total_sales_revenue) || 0,
        Number(data.kpis.total_purchase_cost) || 0
      )
    : 1;

  return (
    <PageTransition>
      <div className="min-h-screen bg-[#F8F7F4]">
        <PageHeader
          title="Operations Dashboard"
          subtitle="Real-time inventory health, valuation, and order flow"
          actions={
            <div className="flex items-center gap-2">
              <Link href="/purchases?new=1" className="btn-secondary">
                <Plus size={14} /> Purchase Order
              </Link>
              <Link href="/sales?new=1" className="btn-primary">
                <Plus size={14} /> New Sale
              </Link>
            </div>
          }
        />

        {error && <ErrorBanner message={error} />}
        {loading && <LoadingSpinner text="Loading operations metrics…" />}

        {data && (
          <div className="p-6 lg:p-8 space-y-6">
            {/* KPI Row */}
            <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-4">
              <KPICard
                index={0}
                label="Active Products"
                numericValue={Number(data.kpis.active_products) || 0}
                format={fmt}
                color="emerald"
                icon={<Package size={16} />}
              />
              <KPICard
                index={1}
                label="Active Suppliers"
                numericValue={Number(data.kpis.active_suppliers) || 0}
                format={fmt}
                color="blue"
                icon={<Truck size={16} />}
              />
              <KPICard
                index={2}
                label="Stock Value"
                numericValue={Number(data.kpis.total_stock_value) || 0}
                format={fmtCur}
                sub="at cost basis"
                color="emerald"
                icon={<Activity size={16} />}
              />
              <KPICard
                index={3}
                label="Paid Sales"
                numericValue={Number(data.kpis.total_sales_revenue) || 0}
                format={fmtCur}
                sub="settled revenue"
                color="emerald"
                icon={<TrendingUp size={16} />}
              />
              <KPICard
                index={4}
                label="Purchases"
                numericValue={Number(data.kpis.total_purchase_cost) || 0}
                format={fmtCur}
                sub="received POs"
                color="blue"
                icon={<ShoppingCart size={16} />}
              />
              <KPICard
                index={5}
                label="Low Stock Alerts"
                numericValue={Number(data.kpis.low_stock_count) || 0}
                format={fmt}
                sub="at or below reorder"
                color={Number(data.kpis.low_stock_count) > 0 ? 'amber' : 'emerald'}
                icon={<AlertTriangle size={16} />}
              />
            </div>

            {/* Financial Pulse Bar */}
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.25, delay: 0.12 }}
              className="card p-5"
            >
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h2 className="text-sm font-semibold text-[#111827]">Capital & Turnover Comparison</h2>
                  <p className="text-xs text-[#9CA3AF]">Inventory valuation vs. settled sales vs. received procurement</p>
                </div>
                <Link href="/reports" className="text-xs font-medium text-[#0F5132] hover:underline flex items-center gap-1">
                  Full Reports <ArrowRight size={12} />
                </Link>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                {[
                  { label: 'On-Hand Stock (Cost)', value: Number(data.kpis.total_stock_value) || 0, color: 'bg-[#0F5132]' },
                  { label: 'Received Procurement', value: Number(data.kpis.total_purchase_cost) || 0, color: 'bg-[#1D4ED8]' },
                  { label: 'Paid Sales Revenue', value: Number(data.kpis.total_sales_revenue) || 0, color: 'bg-[#10B981]' },
                ].map((bar, idx) => (
                  <div key={bar.label} className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-[#6B7280] font-medium">{bar.label}</span>
                      <span className="tabular-nums font-semibold text-[#111827]">{fmtCur(bar.value)}</span>
                    </div>
                    <AnimatedBar percent={(bar.value / finMax) * 100} colorClass={bar.color} heightClass="h-2" delay={0.15 + idx * 0.08} />
                  </div>
                ))}
              </div>
            </motion.div>

            {/* Top Products + Low Stock Alerts */}
            <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
              <motion.div
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.25, delay: 0.16 }}
                className="card xl:col-span-2 overflow-hidden"
              >
                <div className="px-5 py-4 border-b border-[#E8E5DE] flex items-center justify-between">
                  <h2 className="text-sm font-semibold text-[#111827]">Top Products by Revenue</h2>
                  <span className="text-xs text-[#9CA3AF]">Excludes refunded orders</span>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full">
                    <thead>
                      <tr className="bg-[#F8F7F4]">
                        <th className="table-th">Product</th>
                        <th className="table-th text-right">Units Sold</th>
                        <th className="table-th text-right">Revenue</th>
                      </tr>
                    </thead>
                    <tbody>
                      {data.topProducts.map((p, i) => (
                        <CascadeRow key={p.sku_code} index={i}>
                          <td className="table-td">
                            <div className="flex items-center gap-3">
                              <span className="w-6 h-6 rounded-md bg-[#F1EFEA] text-[#374151] font-mono text-xs font-semibold flex items-center justify-center shrink-0">
                                {i + 1}
                              </span>
                              <div>
                                <div className="font-medium text-[#111827]">{p.product_name}</div>
                                <div className="font-mono text-xs text-[#9CA3AF]">{p.sku_code} · {p.category_name}</div>
                              </div>
                            </div>
                          </td>
                          <td className="table-td text-right tabular-nums">{fmt(p.total_units_sold)}</td>
                          <td className="table-td text-right tabular-nums font-semibold text-[#065F46]">{fmtCur(p.revenue)}</td>
                        </CascadeRow>
                      ))}
                    </tbody>
                  </table>
                </div>
              </motion.div>

              <motion.div
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.25, delay: 0.2 }}
                className="card overflow-hidden flex flex-col"
              >
                <div className="px-5 py-4 border-b border-[#E8E5DE] flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <AlertTriangle size={14} className="text-[#D97706]" />
                    <h2 className="text-sm font-semibold text-[#111827]">Low Stock Alerts</h2>
                  </div>
                  <Link href="/purchases?new=1" className="text-xs font-medium text-[#0F5132] hover:underline">
                    Restock →
                  </Link>
                </div>
                <div className="divide-y divide-[#F1EFEA] flex-1">
                  {data.lowStock.length === 0 && (
                    <div className="px-5 py-10 text-center text-sm text-[#9CA3AF]">All products well stocked</div>
                  )}
                  {data.lowStock.map((item) => (
                    <div key={item.product_id} className="px-5 py-3 hover:bg-[#F8F7F4] transition-colors">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="text-sm font-medium text-[#111827] leading-tight">{item.product_name}</div>
                          <div className="font-mono text-xs text-[#9CA3AF] mt-0.5">{item.sku_code} · {item.warehouse_zone}</div>
                        </div>
                        <StockStatusBadge status={item.stock_status} />
                      </div>
                      <div className="mt-2 flex items-center gap-3 text-xs text-[#6B7280]">
                        <span>On hand: <strong className="tabular-nums text-[#111827]">{item.quantity_on_hand}</strong></span>
                        <span>Reorder at: <strong className="tabular-nums">{item.reorder_level}</strong></span>
                      </div>
                    </div>
                  ))}
                </div>
              </motion.div>
            </div>

            {/* Category Sales + Recent Movements */}
            <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
              <motion.div
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.25, delay: 0.24 }}
                className="card"
              >
                <div className="px-5 py-4 border-b border-[#E8E5DE] flex items-center justify-between">
                  <h2 className="text-sm font-semibold text-[#111827]">Sales Revenue by Category</h2>
                  <span className="text-xs text-[#9CA3AF]">Settled category performance</span>
                </div>
                <div className="p-5 space-y-3.5">
                  {data.catSales
                    .filter((c) => Number(c.total_revenue) > 0)
                    .map((cat, i) => {
                      const rev = Number(cat.total_revenue) || 0;
                      const pct = (rev / maxCatRev) * 100;
                      return (
                        <div key={cat.category_name}>
                          <div className="flex items-center justify-between mb-1.5">
                            <span className="text-sm text-[#374151] font-medium">{cat.category_name}</span>
                            <span className="tabular-nums text-sm font-semibold text-[#111827]">{fmtCur(rev)}</span>
                          </div>
                          <AnimatedBar percent={pct} colorClass="bg-[#10B981]" heightClass="h-2" delay={0.1 + i * 0.05} />
                        </div>
                      );
                    })}
                </div>
              </motion.div>

              <motion.div
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.25, delay: 0.28 }}
                className="card overflow-hidden"
              >
                <div className="px-5 py-4 border-b border-[#E8E5DE] flex items-center justify-between">
                  <h2 className="text-sm font-semibold text-[#111827]">Recent Stock Movements</h2>
                  <Link href="/stock" className="text-xs font-medium text-[#0F5132] hover:underline flex items-center gap-1">
                    Audit Log <ArrowRight size={12} />
                  </Link>
                </div>
                <div className="divide-y divide-[#F1EFEA]">
                  {data.recentMovements.map((m) => (
                    <div key={m.movement_id} className="px-5 py-3 flex items-center gap-3 hover:bg-[#F8F7F4] transition-colors">
                      <div className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${mvtColors[m.movement_type] || 'bg-[#F3F4F6] text-[#374151]'}`}>
                        {m.quantity_change > 0 ? <ArrowUpRight size={14} /> : <ArrowDownRight size={14} />}
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="text-sm font-medium text-[#111827] truncate">{m.product_name}</div>
                        <div className="text-xs text-[#9CA3AF] font-mono">{m.sku_code} · {m.movement_type}</div>
                      </div>
                      <div className={`tabular-nums text-sm font-semibold ${m.quantity_change > 0 ? 'text-[#065F46]' : 'text-[#C2410C]'}`}>
                        {m.quantity_change > 0 ? '+' : ''}{m.quantity_change}
                      </div>
                    </div>
                  ))}
                </div>
              </motion.div>
            </div>
          </div>
        )}
      </div>
    </PageTransition>
  );
}
