'use client';
import { useCallback, useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { Search, Layers, TrendingUp, Truck, Table2, Download, Calendar } from 'lucide-react';
import { PageHeader, LoadingSpinner, ErrorBanner, KPICard } from '@/components/UI';
import { PaymentStatusBadge } from '@/components/Badge';
import { AnimatedBar, AnimatedTabs, CascadeRow, PageTransition } from '@/components/MotionPrimitives';
import {
  CategoryValuationDonut,
  MonthlyTrendChart,
  InventoryHealthChart,
} from '@/components/Charts';
import { exportOperationsPdf } from '@/lib/pdfExport';
import { showToast } from '@/components/Toast';
import type { SalesLineReportRow } from '@/types';

function fmtCur(n: number) {
  return new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(Number(n) || 0);
}
function fmt(n: number) { return new Intl.NumberFormat('en-IN').format(Number(n) || 0); }

interface ReportData {
  stockValue: { total_cost_value: number; total_retail_value: number; total_units: number; avg_unit_price: number };
  categoryBreakdown: Array<{ category_name: string; product_count: number; total_units: number; cost_value: number; retail_value: number }>;
  salesVsPurchases: { total_sales: number; pending_sales: number; avg_sale_value: number; total_orders: number };
  purchaseSummary: { received_total: number; pending_total: number; avg_purchase_value: number; total_purchase_orders: number };
  profitByCategory: Array<{ category_name: string; total_revenue: number; total_cogs: number; gross_profit: number; profit_margin_pct: number; units_sold: number }>;
  supplierSummary: Array<{ supplier_name: string; city: string; total_orders: number; received_orders: number; pending_orders: number; total_spend: number; avg_order_value: number; last_order_date: string | null; last_delivery_date?: string | null }>;
  salesLineReport: SalesLineReportRow[];
  monthlyTrend: Array<{ month_key: string; sales_revenue: number; purchase_spend: number }>;
  stockHealthDistribution: Array<{ stock_status: string; count: number }>;
  lowStockAlerts: Array<{ sku_code: string; product_name: string; category_name: string; quantity_on_hand: number; reorder_level: number; shortage: number; warehouse_zone: string }>;
  availableMonths: string[];
  availableYears: string[];
}

export default function ReportsPage() {
  const [data, setData] = useState<ReportData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [tab, setTab] = useState<'overview' | 'categories' | 'suppliers' | 'ledger'>('overview');
  const [ledgerSearch, setLedgerSearch] = useState('');

  const [period, setPeriod] = useState<'all' | 'monthly' | 'annual'>('all');
  const [selectedMonth, setSelectedMonth] = useState('');
  const [selectedYear, setSelectedYear] = useState('');
  const [exporting, setExporting] = useState(false);

  const fetchReports = useCallback(async () => {
    setLoading(true);
    try {
      const p = new URLSearchParams();
      p.set('period', period);
      if (period === 'monthly' && selectedMonth) p.set('month', selectedMonth);
      if (period === 'annual' && selectedYear) p.set('year', selectedYear);
      const r = await fetch(`/api/reports?${p}`);
      const d = await r.json();
      if (d.error) setError(d.error);
      else {
        setError('');
        setData(d.data);
        if (!selectedMonth && d.data?.availableMonths?.length) {
          setSelectedMonth(d.data.availableMonths[0]);
        }
        if (!selectedYear && d.data?.availableYears?.length) {
          setSelectedYear(d.data.availableYears[0]);
        }
      }
    } catch (e: unknown) {
      setError((e as Error).message);
    } finally {
      setLoading(false);
    }
  }, [period, selectedMonth, selectedYear]);

  useEffect(() => {
    fetchReports();
  }, [fetchReports]);

  const periodLabel =
    period === 'monthly' && selectedMonth
      ? `Monthly (${new Date(`${selectedMonth}-01T00:00:00`).toLocaleDateString('en-US', { month: 'long', year: 'numeric' })})`
      : period === 'annual' && selectedYear
      ? `Annual (${selectedYear})`
      : 'All-Time Cumulative';

  const handleExportPdf = () => {
    if (!data) return;
    setExporting(true);
    try {
      exportOperationsPdf({
        periodLabel,
        stockValue: data.stockValue,
        salesVsPurchases: data.salesVsPurchases,
        purchaseSummary: data.purchaseSummary,
        categoryBreakdown: data.categoryBreakdown,
        profitByCategory: data.profitByCategory,
        supplierSummary: data.supplierSummary,
        lowStockAlerts: data.lowStockAlerts,
      });
      showToast(`Exported PDF report (${periodLabel})`, 'success');
    } catch (e: unknown) {
      showToast((e as Error).message || 'Failed to generate PDF', 'error');
    } finally {
      setExporting(false);
    }
  };

  const filteredLedger = (data?.salesLineReport || []).filter((row) => {
    if (!ledgerSearch.trim()) return true;
    const q = ledgerSearch.toLowerCase();
    return (
      row.customer_name.toLowerCase().includes(q) ||
      row.product_name.toLowerCase().includes(q) ||
      row.sku_code.toLowerCase().includes(q) ||
      row.category_name.toLowerCase().includes(q)
    );
  });

  const maxCatProfit = data
    ? Math.max(1, ...data.profitByCategory.map((c) => Number(c.gross_profit) || 0))
    : 1;

  return (
    <PageTransition>
      <div className="min-h-screen bg-[#F8F7F4]">
        <PageHeader
          title="Reports & Executive Analytics"
          subtitle="Inventory valuation, margin analytics, and exportable monthly/annual statements"
          actions={
            <div className="flex items-center gap-2 flex-wrap">
              {/* Period Mode Selector */}
              <div className="inline-flex items-center gap-1.5 bg-[#F8F7F4] border border-[#E2DDD6] rounded-lg px-2.5 py-1.5">
                <Calendar size={14} className="text-[#6B7280]" />
                <select
                  value={period}
                  onChange={(e) => setPeriod(e.target.value as 'all' | 'monthly' | 'annual')}
                  className="bg-transparent text-xs font-semibold text-[#111827] focus:outline-none cursor-pointer"
                >
                  <option value="all">All Time</option>
                  <option value="monthly">Monthly</option>
                  <option value="annual">Annual</option>
                </select>

                {period === 'monthly' && (
                  <input
                    type="month"
                    value={selectedMonth}
                    onChange={(e) => setSelectedMonth(e.target.value)}
                    className="bg-white border border-[#E2DDD6] rounded px-2 py-0.5 text-xs font-mono text-[#111827] focus:outline-none focus:border-[#10B981]"
                  />
                )}

                {period === 'annual' && (
                  <select
                    value={selectedYear}
                    onChange={(e) => setSelectedYear(e.target.value)}
                    className="bg-white border border-[#E2DDD6] rounded px-2 py-0.5 text-xs font-mono text-[#111827] focus:outline-none focus:border-[#10B981]"
                  >
                    {(data?.availableYears?.length ? data.availableYears : ['2025', '2026']).map((y) => (
                      <option key={y} value={y}>{y}</option>
                    ))}
                  </select>
                )}
              </div>

              <button
                type="button"
                onClick={handleExportPdf}
                disabled={!data || loading || exporting}
                className="btn-primary"
              >
                <Download size={14} />
                {exporting ? 'Generating…' : 'Export PDF Report'}
              </button>
            </div>
          }
        />

        <div className="px-6 lg:px-8 py-4 border-b border-[#E8E5DE] bg-white flex items-center justify-between gap-4 flex-wrap">
          <AnimatedTabs
            layoutId="reports-view-tabs"
            active={tab}
            onChange={setTab}
            tabs={[
              { id: 'overview', label: 'Valuation & Charts' },
              { id: 'categories', label: 'Category Profit' },
              { id: 'suppliers', label: 'Supplier Spend' },
              { id: 'ledger', label: 'Sales Ledger', count: data?.salesLineReport?.length },
            ]}
          />
          {tab === 'ledger' && (
            <div className="relative w-64">
              <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#9CA3AF]" />
              <input
                type="text"
                value={ledgerSearch}
                onChange={(e) => setLedgerSearch(e.target.value)}
                placeholder="Filter customer, SKU, category…"
                className="input pl-9 h-9 text-sm"
              />
            </div>
          )}
        </div>

        {error && <ErrorBanner message={error} />}
        {loading && <LoadingSpinner text="Aggregating analytics…" />}

        {!loading && !error && data && (
          <div className="p-6 lg:p-8 space-y-6">
            {tab === 'overview' && (
              <>
                <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
                  <KPICard
                    index={0}
                    label="Stock Value (Retail)"
                    numericValue={Number(data.stockValue?.total_retail_value) || 0}
                    format={fmtCur}
                    sub={`Cost: ${fmtCur(data.stockValue?.total_cost_value)} · ${fmt(data.stockValue?.total_units)} units`}
                    color="emerald"
                    icon={<Layers size={16} />}
                  />
                  <KPICard
                    index={1}
                    label="Avg Product Price"
                    numericValue={Number(data.stockValue?.avg_unit_price) || 0}
                    format={fmtCur}
                    sub="Mean active SKU retail price"
                    color="blue"
                    icon={<Table2 size={16} />}
                  />
                  <KPICard
                    index={2}
                    label="Settled Sales Revenue"
                    numericValue={Number(data.salesVsPurchases?.total_sales) || 0}
                    format={fmtCur}
                    sub={`Avg order: ${fmtCur(data.salesVsPurchases?.avg_sale_value)} (${fmt(data.salesVsPurchases?.total_orders)} orders)`}
                    color="emerald"
                    icon={<TrendingUp size={16} />}
                  />
                  <KPICard
                    index={3}
                    label="Received Purchases"
                    numericValue={Number(data.purchaseSummary?.received_total) || 0}
                    format={fmtCur}
                    sub={`Avg PO: ${fmtCur(data.purchaseSummary?.avg_purchase_value)} (${fmt(data.purchaseSummary?.total_purchase_orders)} POs)`}
                    color="amber"
                    icon={<Truck size={16} />}
                  />
                </div>

                {/* Interactive Charts Section */}
                <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
                  <CategoryValuationDonut data={data.categoryBreakdown || []} />
                  <MonthlyTrendChart data={data.monthlyTrend || []} />
                  <InventoryHealthChart data={data.stockHealthDistribution || []} />
                </div>

                {/* Stock Category Breakdown */}
                <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="card overflow-hidden">
                  <div className="px-5 py-4 border-b border-[#E8E5DE] flex items-center justify-between">
                    <div>
                      <h2 className="text-sm font-semibold text-[#111827]">Stock Valuation by Category</h2>
                      <p className="text-xs text-[#9CA3AF]">Cost vs. retail valuation breakdown across active SKUs</p>
                    </div>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full">
                      <thead>
                        <tr className="bg-[#F8F7F4]">
                          <th className="table-th">Category</th>
                          <th className="table-th text-right">SKUs</th>
                          <th className="table-th text-right">Total Units</th>
                          <th className="table-th text-right">Cost Value</th>
                          <th className="table-th text-right">Retail Value</th>
                          <th className="table-th text-right">Unrealised Margin</th>
                        </tr>
                      </thead>
                      <tbody key={`cat-val-${period}-${selectedMonth}-${selectedYear}`}>
                        {data.categoryBreakdown?.map((row, idx) => (
                          <CascadeRow key={row.category_name} index={idx}>
                            <td className="table-td font-medium">{row.category_name}</td>
                            <td className="table-td text-right tabular-nums">{fmt(row.product_count)}</td>
                            <td className="table-td text-right tabular-nums">{fmt(row.total_units)}</td>
                            <td className="table-td text-right tabular-nums">{fmtCur(row.cost_value)}</td>
                            <td className="table-td text-right tabular-nums font-semibold">{fmtCur(row.retail_value)}</td>
                            <td className="table-td text-right tabular-nums text-[#065F46] font-semibold">
                              {fmtCur((Number(row.retail_value) || 0) - (Number(row.cost_value) || 0))}
                            </td>
                          </CascadeRow>
                        ))}
                        <tr className="bg-[#F8F7F4] font-semibold">
                          <td className="table-td">Total</td>
                          <td className="table-td text-right tabular-nums">
                            {fmt(data.categoryBreakdown?.reduce((s, r) => s + Number(r.product_count), 0))}
                          </td>
                          <td className="table-td text-right tabular-nums">
                            {fmt(data.categoryBreakdown?.reduce((s, r) => s + Number(r.total_units), 0))}
                          </td>
                          <td className="table-td text-right tabular-nums">
                            {fmtCur(data.categoryBreakdown?.reduce((s, r) => s + Number(r.cost_value), 0))}
                          </td>
                          <td className="table-td text-right tabular-nums">
                            {fmtCur(data.categoryBreakdown?.reduce((s, r) => s + Number(r.retail_value), 0))}
                          </td>
                          <td className="table-td text-right tabular-nums text-[#065F46]">
                            {fmtCur(data.categoryBreakdown?.reduce((s, r) => s + (Number(r.retail_value) - Number(r.cost_value)), 0))}
                          </td>
                        </tr>
                      </tbody>
                    </table>
                  </div>
                </motion.div>
              </>
            )}

            {tab === 'categories' && (
              <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="card overflow-hidden">
                <div className="px-5 py-4 border-b border-[#E8E5DE]">
                  <h2 className="text-sm font-semibold text-[#111827]">Sales Performance by Category</h2>
                  <p className="text-xs text-[#9CA3AF] mt-0.5">Period: {periodLabel}</p>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full">
                    <thead>
                      <tr className="bg-[#F8F7F4]">
                        <th className="table-th">Category</th>
                        <th className="table-th text-right">Units Sold</th>
                        <th className="table-th text-right">Revenue</th>
                        <th className="table-th text-right">COGS</th>
                        <th className="table-th text-right">Gross Profit</th>
                        <th className="table-th w-40">Profit Share</th>
                        <th className="table-th text-right">Margin %</th>
                      </tr>
                    </thead>
                    <tbody key={`cat-prof-${period}-${selectedMonth}-${selectedYear}`}>
                      {data.profitByCategory?.map((row, idx) => (
                        <CascadeRow key={row.category_name} index={idx}>
                          <td className="table-td font-medium">{row.category_name}</td>
                          <td className="table-td text-right tabular-nums">{fmt(row.units_sold || 0)}</td>
                          <td className="table-td text-right tabular-nums">{fmtCur(row.total_revenue || 0)}</td>
                          <td className="table-td text-right tabular-nums">{fmtCur(row.total_cogs || 0)}</td>
                          <td className="table-td text-right tabular-nums font-semibold text-[#065F46]">{fmtCur(row.gross_profit || 0)}</td>
                          <td className="table-td">
                            <AnimatedBar
                              percent={((Number(row.gross_profit) || 0) / maxCatProfit) * 100}
                              colorClass="bg-[#10B981]"
                              heightClass="h-1.5"
                              delay={idx * 0.04}
                            />
                          </td>
                          <td className="table-td text-right">
                            <span className={`tabular-nums font-semibold text-sm ${(Number(row.profit_margin_pct) || 0) > 20 ? 'text-[#065F46]' : (Number(row.profit_margin_pct) || 0) > 0 ? 'text-[#92400E]' : 'text-[#9CA3AF]'}`}>
                              {row.profit_margin_pct ? `${row.profit_margin_pct}%` : '—'}
                            </span>
                          </td>
                        </CascadeRow>
                      ))}
                    </tbody>
                  </table>
                </div>
              </motion.div>
            )}

            {tab === 'suppliers' && (
              <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="card overflow-hidden">
                <div className="px-5 py-4 border-b border-[#E8E5DE]">
                  <h2 className="text-sm font-semibold text-[#111827]">Supplier Procurement Summary</h2>
                  <p className="text-xs text-[#9CA3AF] mt-0.5">Order volume, spend, and fulfillment dates · {periodLabel}</p>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full">
                    <thead>
                      <tr className="bg-[#F8F7F4]">
                        <th className="table-th">Supplier</th>
                        <th className="table-th">City</th>
                        <th className="table-th text-right">Orders</th>
                        <th className="table-th text-right">Received</th>
                        <th className="table-th text-right">Pending</th>
                        <th className="table-th text-right">Total Spend</th>
                        <th className="table-th text-right">Avg Order</th>
                        <th className="table-th text-right">Order Date</th>
                        <th className="table-th text-right">Delivery Date</th>
                      </tr>
                    </thead>
                    <tbody key={`sup-sum-${period}-${selectedMonth}-${selectedYear}`}>
                      {data.supplierSummary?.map((row, idx) => (
                        <CascadeRow key={row.supplier_name} index={idx}>
                          <td className="table-td font-medium">{row.supplier_name}</td>
                          <td className="table-td text-xs text-[#6B7280]">{row.city || '—'}</td>
                          <td className="table-td text-right tabular-nums">{fmt(row.total_orders)}</td>
                          <td className="table-td text-right tabular-nums text-[#065F46] font-medium">{fmt(row.received_orders)}</td>
                          <td className="table-td text-right tabular-nums text-[#D97706] font-medium">{fmt(row.pending_orders)}</td>
                          <td className="table-td text-right tabular-nums font-semibold">{fmtCur(row.total_spend)}</td>
                          <td className="table-td text-right tabular-nums text-sm">{fmtCur(row.avg_order_value)}</td>
                          <td className="table-td text-right tabular-nums text-xs text-[#6B7280]">{row.last_order_date ? String(row.last_order_date).slice(0, 10) : 'No orders yet'}</td>
                          <td className="table-td text-right tabular-nums text-xs text-[#065F46]">{row.last_delivery_date ? String(row.last_delivery_date).slice(0, 10) : row.last_order_date ? 'Pending' : '—'}</td>
                        </CascadeRow>
                      ))}
                    </tbody>
                  </table>
                </div>
              </motion.div>
            )}

            {tab === 'ledger' && (
              <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="card overflow-hidden">
                <div className="px-5 py-4 border-b border-[#E8E5DE] flex items-center justify-between flex-wrap gap-2">
                  <div>
                    <h2 className="text-sm font-semibold text-[#111827]">Detailed Sales Line-Item Ledger</h2>
                    <p className="text-xs text-[#9CA3AF] mt-0.5">Order line items with customer, category, and settlement status · {periodLabel}</p>
                  </div>
                  <span className="text-xs text-[#6B7280] tabular-nums">{filteredLedger.length} line items</span>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full">
                    <thead>
                      <tr className="bg-[#F8F7F4]">
                        <th className="table-th">Sale #</th>
                        <th className="table-th">Date</th>
                        <th className="table-th">Customer</th>
                        <th className="table-th">Product</th>
                        <th className="table-th">Category</th>
                        <th className="table-th text-right">Qty</th>
                        <th className="table-th text-right">Unit Price</th>
                        <th className="table-th text-right">Line Total</th>
                        <th className="table-th">Status</th>
                      </tr>
                    </thead>
                    <tbody key={`ledger-${period}-${selectedMonth}-${selectedYear}-${ledgerSearch}`}>
                      {filteredLedger.map((row, idx) => (
                        <CascadeRow key={row.sale_item_id} index={idx}>
                          <td className="table-td font-mono text-xs text-[#065F46] font-semibold">S-{row.sale_id}</td>
                          <td className="table-td tabular-nums text-xs">{row.sale_date}</td>
                          <td className="table-td font-medium">{row.customer_name}</td>
                          <td className="table-td">
                            <div className="text-sm text-[#111827]">{row.product_name}</div>
                            <div className="font-mono text-xs text-[#9CA3AF]">{row.sku_code}</div>
                          </td>
                          <td className="table-td text-xs text-[#6B7280]">{row.category_name}</td>
                          <td className="table-td text-right tabular-nums">{fmt(row.quantity)}</td>
                          <td className="table-td text-right tabular-nums">{fmtCur(row.selling_price)}</td>
                          <td className="table-td text-right tabular-nums font-semibold">{fmtCur(row.line_total)}</td>
                          <td className="table-td"><PaymentStatusBadge status={row.payment_status} /></td>
                        </CascadeRow>
                      ))}
                    </tbody>
                  </table>
                </div>
              </motion.div>
            )}
          </div>
        )}
      </div>
    </PageTransition>
  );
}
