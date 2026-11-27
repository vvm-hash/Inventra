'use client';
import { useState } from 'react';
import { motion } from 'framer-motion';

function fmtCur(n: number) {
  return new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(Number(n) || 0);
}

const CHART_PALETTE = [
  '#0F5132', // Forest Emerald
  '#10B981', // Bright Emerald
  '#1F2937', // Charcoal Slate
  '#D97706', // Warm Amber
  '#0E7490', // Deep Teal
  '#C2410C', // Burnt Terracotta
  '#64748B', // Slate Grey
  '#047857', // Mid Emerald
];

/* ─────────────────────────────────────────────────────────────
 * 1. Category Stock Valuation Donut Chart
 * ───────────────────────────────────────────────────────────── */
export function CategoryValuationDonut({
  data,
}: {
  data: Array<{ category_name: string; retail_value: number; cost_value: number }>;
}) {
  const [hovered, setHovered] = useState<number | null>(null);
  const items = data.filter((d) => Number(d.retail_value) > 0);
  const total = items.reduce((s, d) => s + Number(d.retail_value), 0);

  const radius = 64;
  const circumference = 2 * Math.PI * radius;

  let cumulative = 0;
  const segments = items.map((item, idx) => {
    const val = Number(item.retail_value);
    const pct = total > 0 ? val / total : 0;
    const strokeDasharray = `${pct * circumference} ${circumference}`;
    const strokeDashoffset = -cumulative * circumference;
    cumulative += pct;
    return {
      ...item,
      val,
      pct,
      color: CHART_PALETTE[idx % CHART_PALETTE.length],
      strokeDasharray,
      strokeDashoffset,
    };
  });

  const activeSeg = hovered !== null ? segments[hovered] : null;

  return (
    <div className="card p-5 flex flex-col">
      <div className="mb-4">
        <h3 className="text-sm font-semibold text-[#111827]">Stock Valuation by Category</h3>
        <p className="text-xs text-[#9CA3AF]">Retail stock share across active categories</p>
      </div>

      {items.length === 0 ? (
        <div className="py-12 text-center text-sm text-[#9CA3AF]">No category valuation data</div>
      ) : (
        <div className="flex flex-col sm:flex-row items-center gap-6 flex-1">
          <div className="relative w-44 h-44 shrink-0 flex items-center justify-center">
            <svg viewBox="0 0 180 180" className="w-full h-full -rotate-90">
              <circle
                cx="90"
                cy="90"
                r={radius}
                fill="none"
                stroke="#F1EFEA"
                strokeWidth="22"
              />
              {segments.map((seg, idx) => (
                <motion.circle
                  key={seg.category_name}
                  cx="90"
                  cy="90"
                  r={radius}
                  fill="none"
                  stroke={seg.color}
                  strokeWidth={hovered === idx ? 26 : 22}
                  strokeDasharray={seg.strokeDasharray}
                  strokeDashoffset={seg.strokeDashoffset}
                  initial={{ opacity: 0 }}
                  animate={{ opacity: hovered !== null && hovered !== idx ? 0.45 : 1 }}
                  transition={{ duration: 0.25 }}
                  className="cursor-pointer transition-all"
                  onMouseEnter={() => setHovered(idx)}
                  onMouseLeave={() => setHovered(null)}
                />
              ))}
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center text-center pointer-events-none px-4">
              <span className="text-[10px] uppercase tracking-wider font-semibold text-[#6B7280] truncate max-w-[100px]">
                {activeSeg ? activeSeg.category_name : 'Total Retail'}
              </span>
              <span className="text-sm font-bold tabular-nums text-[#111827] mt-0.5">
                {fmtCur(activeSeg ? activeSeg.val : total)}
              </span>
              {activeSeg && (
                <span className="text-[11px] font-mono text-[#0F5132] font-semibold">
                  {(activeSeg.pct * 100).toFixed(1)}%
                </span>
              )}
            </div>
          </div>

          <div className="flex-1 w-full space-y-2">
            {segments.map((seg, idx) => (
              <div
                key={seg.category_name}
                onMouseEnter={() => setHovered(idx)}
                onMouseLeave={() => setHovered(null)}
                className={`flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg text-xs cursor-pointer transition-colors ${
                  hovered === idx ? 'bg-[#F1EFEA]' : 'hover:bg-[#F8F7F4]'
                }`}
              >
                <div className="flex items-center gap-2 min-w-0">
                  <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: seg.color }} />
                  <span className="font-medium text-[#374151] truncate">{seg.category_name}</span>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <span className="tabular-nums text-[#111827] font-semibold">{fmtCur(seg.val)}</span>
                  <span className="tabular-nums text-[#6B7280] w-11 text-right">
                    {(seg.pct * 100).toFixed(1)}%
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

/* ─────────────────────────────────────────────────────────────
 * 2. Monthly Sales vs. Purchases Grouped Column Chart
 * ───────────────────────────────────────────────────────────── */
export function MonthlyTrendChart({
  data,
}: {
  data: Array<{ month_key: string; sales_revenue: number; purchase_spend: number }>;
}) {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);
  const maxVal = Math.max(
    1,
    ...data.flatMap((d) => [Number(d.sales_revenue) || 0, Number(d.purchase_spend) || 0])
  );

  const formatMonth = (key: string) => {
    const [y, m] = key.split('-');
    const date = new Date(Number(y), Number(m) - 1, 1);
    return date.toLocaleString('en-US', { month: 'short', year: '2-digit' });
  };

  return (
    <div className="card p-5 flex flex-col">
      <div className="flex items-start justify-between gap-2 mb-4 flex-wrap">
        <div>
          <h3 className="text-sm font-semibold text-[#111827]">Monthly Sales vs. Procurement</h3>
          <p className="text-xs text-[#9CA3AF]">Revenue against purchase order spend</p>
        </div>
        <div className="flex items-center gap-3 text-xs">
          <span className="flex items-center gap-1.5 text-[#374151]">
            <span className="w-2.5 h-2.5 rounded-sm bg-[#10B981]" /> Sales
          </span>
          <span className="flex items-center gap-1.5 text-[#374151]">
            <span className="w-2.5 h-2.5 rounded-sm bg-[#1F2937]" /> Purchases
          </span>
        </div>
      </div>

      {data.length === 0 ? (
        <div className="py-12 text-center text-sm text-[#9CA3AF]">No monthly activity for selected period</div>
      ) : (
        <div className="flex-1 flex flex-col justify-end">
          <div className="relative h-48 flex items-end gap-4 pt-6 pb-2 border-b border-[#E8E5DE]">
            {/* Horizontal grid lines */}
            {[0.25, 0.5, 0.75, 1].map((line) => (
              <div
                key={line}
                className="absolute left-0 right-0 border-t border-dashed border-[#F1EFEA] pointer-events-none"
                style={{ bottom: `${line * 100}%` }}
              />
            ))}

            {data.map((row, idx) => {
              const salesH = ((Number(row.sales_revenue) || 0) / maxVal) * 100;
              const purH = ((Number(row.purchase_spend) || 0) / maxVal) * 100;
              const isHovered = hoveredIdx === idx;
              return (
                <div
                  key={row.month_key}
                  onMouseEnter={() => setHoveredIdx(idx)}
                  onMouseLeave={() => setHoveredIdx(null)}
                  className="relative flex-1 h-full flex flex-col justify-end items-center group cursor-pointer"
                >
                  {isHovered && (
                    <motion.div
                      initial={{ opacity: 0, y: 4 }}
                      animate={{ opacity: 1, y: 0 }}
                      className="absolute -top-2 z-20 bg-[#0F1419] text-white text-[11px] px-2.5 py-1.5 rounded-lg shadow-card whitespace-nowrap pointer-events-none"
                    >
                      <div className="font-semibold mb-0.5">{formatMonth(row.month_key)}</div>
                      <div className="tabular-nums text-[#34D399]">Sales: {fmtCur(row.sales_revenue)}</div>
                      <div className="tabular-nums text-[#D1D5DB]">Purchases: {fmtCur(row.purchase_spend)}</div>
                    </motion.div>
                  )}
                  <div className="w-full max-w-[76px] h-full flex items-end justify-center gap-1.5 px-1">
                    <motion.div
                      initial={{ height: 0 }}
                      animate={{ height: `${Math.max(salesH, row.sales_revenue > 0 ? 4 : 0)}%` }}
                      transition={{ duration: 0.55, delay: idx * 0.06, ease: [0.22, 1, 0.36, 1] }}
                      className="flex-1 bg-[#10B981] rounded-t-md group-hover:bg-[#059669] transition-colors"
                    />
                    <motion.div
                      initial={{ height: 0 }}
                      animate={{ height: `${Math.max(purH, row.purchase_spend > 0 ? 4 : 0)}%` }}
                      transition={{ duration: 0.55, delay: idx * 0.06 + 0.05, ease: [0.22, 1, 0.36, 1] }}
                      className="flex-1 bg-[#1F2937] rounded-t-md group-hover:bg-[#374151] transition-colors"
                    />
                  </div>
                </div>
              );
            })}
          </div>

          <div className="flex items-center gap-4 pt-2">
            {data.map((row) => (
              <div key={row.month_key} className="flex-1 text-center text-xs font-mono text-[#6B7280]">
                {formatMonth(row.month_key)}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

/* ─────────────────────────────────────────────────────────────
 * 3. Inventory Health Distribution Chart
 * ───────────────────────────────────────────────────────────── */
export function InventoryHealthChart({
  data,
}: {
  data: Array<{ stock_status: string; count: number }>;
}) {
  const counts = {
    IN_STOCK: Number(data.find((d) => d.stock_status === 'IN_STOCK')?.count || 0),
    LOW_STOCK: Number(data.find((d) => d.stock_status === 'LOW_STOCK')?.count || 0),
    OUT_OF_STOCK: Number(data.find((d) => d.stock_status === 'OUT_OF_STOCK')?.count || 0),
  };
  const total = Math.max(1, counts.IN_STOCK + counts.LOW_STOCK + counts.OUT_OF_STOCK);

  const buckets = [
    { key: 'IN_STOCK',     label: 'Healthy In Stock', count: counts.IN_STOCK,     color: 'bg-[#10B981]', badge: 'text-[#065F46] bg-[#D1FAE5]' },
    { key: 'LOW_STOCK',    label: 'Low Stock Alert',  count: counts.LOW_STOCK,    color: 'bg-[#D97706]', badge: 'text-[#92400E] bg-[#FEF3C7]' },
    { key: 'OUT_OF_STOCK', label: 'Out of Stock',     count: counts.OUT_OF_STOCK, color: 'bg-[#C2410C]', badge: 'text-[#9A3412] bg-[#FFEDD5]' },
  ];

  return (
    <div className="card p-5 flex flex-col justify-between">
      <div>
        <h3 className="text-sm font-semibold text-[#111827]">Inventory Health Distribution</h3>
        <p className="text-xs text-[#9CA3AF]">Active SKUs segmented by reorder threshold</p>

        {/* Stacked proportional bar */}
        <div className="mt-5 h-3.5 w-full rounded-full bg-[#F1EFEA] overflow-hidden flex gap-0.5 p-0.5">
          {buckets.map((b, idx) => {
            const pct = (b.count / total) * 100;
            if (pct === 0) return null;
            return (
              <motion.div
                key={b.key}
                initial={{ width: 0 }}
                animate={{ width: `${pct}%` }}
                transition={{ duration: 0.6, delay: idx * 0.08, ease: [0.22, 1, 0.36, 1] }}
                className={`h-full rounded-full ${b.color}`}
              />
            );
          })}
        </div>
      </div>

      <div className="mt-5 space-y-3">
        {buckets.map((b, idx) => {
          const pct = ((b.count / total) * 100).toFixed(1);
          return (
            <div key={b.key} className="space-y-1">
              <div className="flex items-center justify-between text-xs">
                <span className="font-medium text-[#374151]">{b.label}</span>
                <div className="flex items-center gap-2">
                  <span className={`px-2 py-0.5 rounded-full font-semibold tabular-nums ${b.badge}`}>
                    {b.count} SKUs
                  </span>
                  <span className="tabular-nums text-[#6B7280] w-11 text-right">{pct}%</span>
                </div>
              </div>
              <div className="h-1.5 w-full bg-[#F1EFEA] rounded-full overflow-hidden">
                <motion.div
                  initial={{ width: 0 }}
                  animate={{ width: `${(b.count / total) * 100}%` }}
                  transition={{ duration: 0.6, delay: 0.1 + idx * 0.06, ease: [0.22, 1, 0.36, 1] }}
                  className={`h-full rounded-full ${b.color}`}
                />
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
