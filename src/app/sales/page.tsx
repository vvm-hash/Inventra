'use client';
import { Suspense, useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { motion } from 'framer-motion';
import { Plus, Eye, TrendingUp, Search, RotateCcw, CheckCircle2 } from 'lucide-react';
import { PageHeader, LoadingSpinner, ErrorBanner, EmptyState } from '@/components/UI';
import { PaymentStatusBadge } from '@/components/Badge';
import { showToast } from '@/components/Toast';
import {
  CascadeRow,
  CollapsibleFilterPanel,
  FilterToggleButton,
  PageTransition,
} from '@/components/MotionPrimitives';
import Drawer from '@/components/Drawer';
import ConfirmModal from '@/components/ConfirmModal';
import type { Sale, ProductInventorySummary } from '@/types';

function fmtCur(n: number) {
  return new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(Number(n) || 0);
}

interface LineItem { product_id: string; quantity: string; selling_price: string; }

function SalesContent() {
  const searchParams = useSearchParams();
  const [sales, setSales] = useState<Sale[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [statusFilter, setStatusFilter] = useState('');
  const [amountTier, setAmountTier] = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [search, setSearch] = useState('');
  const [sortBy, setSortBy] = useState('date_desc');
  const [filtersOpen, setFiltersOpen] = useState(false);

  const [products, setProducts] = useState<ProductInventorySummary[]>([]);
  const [createOpen, setCreateOpen] = useState(false);
  const [viewOpen, setViewOpen] = useState(false);
  const [viewData, setViewData] = useState<Sale | null>(null);

  const today = new Date().toISOString().slice(0, 10);
  const [form, setForm] = useState({ customer_name: '', sale_date: today, payment_status: 'PENDING', notes: '' });
  const [lineItems, setLineItems] = useState<LineItem[]>([{ product_id: '', quantity: '1', selling_price: '' }]);
  const [saving, setSaving] = useState(false);

  const [refundTarget, setRefundTarget] = useState<Sale | null>(null);
  const [refunding, setRefunding] = useState(false);

  const fetchSales = useCallback(async () => {
    setLoading(true);
    try {
      const p = new URLSearchParams();
      if (statusFilter) p.set('status', statusFilter);
      if (amountTier) p.set('amount_tier', amountTier);
      if (dateFrom) p.set('date_from', dateFrom);
      if (dateTo) p.set('date_to', dateTo);
      if (search) p.set('search', search);
      if (sortBy) p.set('sort', sortBy);
      const r = await fetch(`/api/sales?${p}`);
      const d = await r.json();
      if (d.error) setError(d.error); else { setError(''); setSales(d.data || []); }
    } catch (e: unknown) { setError((e as Error).message); }
    finally { setLoading(false); }
  }, [statusFilter, amountTier, dateFrom, dateTo, search, sortBy]);

  const fetchProducts = useCallback(() => {
    fetch('/api/products').then((r) => r.json()).then((d) => setProducts(d.data || [])).catch(() => {});
  }, []);

  useEffect(() => { fetchSales(); }, [fetchSales]);
  useEffect(() => { fetchProducts(); }, [fetchProducts]);

  useEffect(() => {
    if (searchParams.get('new') === '1') setCreateOpen(true);
  }, [searchParams]);

  const addLine = () => setLineItems((p) => [...p, { product_id: '', quantity: '1', selling_price: '' }]);
  const removeLine = (i: number) => setLineItems((p) => (p.length > 1 ? p.filter((_, idx) => idx !== i) : p));
  const updateLine = (i: number, k: keyof LineItem, v: string) =>
    setLineItems((p) => p.map((l, idx) => (idx === i ? { ...l, [k]: v } : l)));

  const autoFillPrice = (i: number, productId: string) => {
    const p = products.find((item) => item.product_id === Number(productId));
    setLineItems((prev) =>
      prev.map((l, idx) =>
        idx === i
          ? { ...l, product_id: productId, selling_price: p ? String(p.unit_price) : l.selling_price }
          : l
      )
    );
  };

  const computedTotal = lineItems.reduce((s, l) => s + (Number(l.quantity) * Number(l.selling_price) || 0), 0);

  const handleCreate = async () => {
    if (!form.customer_name.trim() || !form.sale_date) { showToast('Customer name and sale date are required', 'error'); return; }
    const validItems = lineItems.filter((l) => l.product_id && Number(l.quantity) > 0 && l.selling_price !== '');
    if (!validItems.length) { showToast('Add at least one valid line item', 'error'); return; }
    setSaving(true);
    try {
      const r = await fetch('/api/sales', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...form,
          items: validItems.map((l) => ({
            product_id: Number(l.product_id),
            quantity: Number(l.quantity),
            selling_price: Number(l.selling_price),
          })),
        }),
      });
      const d = await r.json();
      if (!r.ok) throw new Error(d.error);
      showToast('Sale created & warehouse stock decremented!', 'success');
      setCreateOpen(false);
      setForm({ customer_name: '', sale_date: today, payment_status: 'PENDING', notes: '' });
      setLineItems([{ product_id: '', quantity: '1', selling_price: '' }]);
      fetchSales();
      fetchProducts();
    } catch (e: unknown) { showToast((e as Error).message, 'error'); }
    finally { setSaving(false); }
  };

  const handleView = async (id: number) => {
    const r = await fetch(`/api/sales/${id}`);
    const d = await r.json();
    setViewData(d.data);
    setViewOpen(true);
  };

  const updateStatus = async (id: number, status: string) => {
    try {
      const r = await fetch(`/api/sales/${id}`, {
        method: 'PUT', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ payment_status: status }),
      });
      const d = await r.json();
      if (!r.ok) throw new Error(d.error);
      showToast(`Sale S-${id} marked ${status}`, 'success');
      fetchSales();
      fetchProducts();
      if (viewData?.sale_id === id) setViewData((p) => (p ? { ...p, payment_status: status as Sale['payment_status'] } : p));
    } catch (e: unknown) { showToast((e as Error).message, 'error'); }
  };

  const confirmRefund = async () => {
    if (!refundTarget) return;
    setRefunding(true);
    try {
      await updateStatus(refundTarget.sale_id, 'REFUNDED');
      setRefundTarget(null);
      setViewOpen(false);
    } finally {
      setRefunding(false);
    }
  };

  const activeFilterCount = [
    statusFilter, amountTier, dateFrom, dateTo, sortBy !== 'date_desc' ? sortBy : '',
  ].filter(Boolean).length;
  const hasFilters = Boolean(search || activeFilterCount > 0);

  return (
    <PageTransition>
      <div className="min-h-screen bg-[#F8F7F4]">
        <PageHeader
          title="Sales Orders"
          subtitle={`${sales.length} orders · Atomic stock verification prevents negative inventory`}
          actions={<button onClick={() => setCreateOpen(true)} className="btn-primary"><Plus size={15} /> New Sale</button>}
        />

        <div className="px-6 lg:px-8 py-4 border-b border-[#E8E5DE] bg-white">
          <div className="flex items-center gap-3 flex-wrap">
            <div className="relative flex-1 min-w-44 max-w-sm">
              <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#9CA3AF]" />
              <input type="text" placeholder="Search customer, product, S-#, notes…" value={search} onChange={(e) => setSearch(e.target.value)} className="input pl-9 h-9 text-sm" />
            </div>
            <FilterToggleButton
              open={filtersOpen}
              onClick={() => setFiltersOpen((o) => !o)}
              activeCount={activeFilterCount}
            />
            {hasFilters && (
              <button
                type="button"
                onClick={() => { setSearch(''); setStatusFilter(''); setAmountTier(''); setDateFrom(''); setDateTo(''); setSortBy('date_desc'); }}
                className="text-xs font-medium text-[#6B7280] hover:text-[#111827] px-2.5 py-1.5 rounded-lg hover:bg-[#F1EFEA]"
              >
                Reset all
              </button>
            )}
            <span className="text-xs text-[#9CA3AF] tabular-nums ml-auto">
              Showing {sales.length} {sales.length === 1 ? 'order' : 'orders'}
            </span>
          </div>

          <CollapsibleFilterPanel open={filtersOpen}>
            <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="input h-9 w-36 text-sm">
              <option value="">All Statuses</option>
              <option value="PAID">Paid</option>
              <option value="PENDING">Pending</option>
              <option value="REFUNDED">Refunded</option>
            </select>
            <select value={amountTier} onChange={(e) => setAmountTier(e.target.value)} className="input h-9 w-40 text-sm">
              <option value="">All Order Values</option>
              <option value="small">Under ₹25,000</option>
              <option value="medium">₹25,000 – ₹75,000</option>
              <option value="large">Over ₹75,000</option>
            </select>
            <input type="date" value={dateFrom} onChange={(e) => setDateFrom(e.target.value)} className="input h-9 w-36 text-sm" />
            <span className="text-[#9CA3AF] text-sm">to</span>
            <input type="date" value={dateTo} onChange={(e) => setDateTo(e.target.value)} className="input h-9 w-36 text-sm" />
            <select value={sortBy} onChange={(e) => setSortBy(e.target.value)} className="input h-9 w-48 text-sm font-medium">
              <option value="date_desc">Sort: Date (Newest)</option>
              <option value="date_asc">Date (Oldest)</option>
              <option value="total_desc">Order Total: High → Low</option>
              <option value="total_asc">Order Total: Low → High</option>
            </select>
          </CollapsibleFilterPanel>
        </div>

        {error && <ErrorBanner message={error} />}
        {loading && <LoadingSpinner />}

        {!loading && !error && (
          <div className="p-6 lg:p-8">
            {sales.length === 0 ? (
              <EmptyState
                title="No sales orders found"
                subtitle="Record a customer sale order to decrement stock and track revenue"
                icon={<TrendingUp size={40} />}
                action={<button onClick={() => setCreateOpen(true)} className="btn-primary"><Plus size={14} /> New Sale</button>}
              />
            ) : (
              <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="card overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full">
                    <thead>
                      <tr className="bg-[#F8F7F4]">
                        <th className="table-th">Sale #</th>
                        <th className="table-th">Customer</th>
                        <th className="table-th">Products / Items</th>
                        <th className="table-th">Date</th>
                        <th className="table-th text-right">Total</th>
                        <th className="table-th">Payment</th>
                        <th className="table-th">Notes</th>
                        <th className="table-th text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody key={`${search}-${statusFilter}-${amountTier}-${dateFrom}-${dateTo}-${sortBy}-${sales.length}`}>
                      {sales.map((s, idx) => (
                        <CascadeRow key={s.sale_id} index={idx}>
                          <td className="table-td font-mono text-sm text-[#065F46] font-semibold">S-{s.sale_id}</td>
                          <td className="table-td font-medium">{s.customer_name}</td>
                          <td className="table-td max-w-xs">
                            {s.items && s.items.length > 0 ? (
                              <div className="flex flex-col gap-1">
                                {s.items.slice(0, 3).map((item, itemIdx) => (
                                  <div
                                    key={item.sale_item_id ?? `${item.sku_code}-${itemIdx}`}
                                    className="flex items-center gap-1.5 text-xs leading-snug"
                                  >
                                    <span className="text-[#111827] font-medium truncate max-w-[200px]" title={`${item.product_name} (${item.sku_code})`}>
                                      {item.product_name}
                                    </span>
                                    <span className="font-mono text-[11px] font-semibold text-[#065F46] bg-[#ECFDF5] border border-[#A7F3D0] px-1.5 py-0.2 rounded tabular-nums shrink-0">
                                      ×{item.quantity}
                                    </span>
                                  </div>
                                ))}
                                {s.items.length > 3 && (
                                  <button
                                    type="button"
                                    onClick={() => handleView(s.sale_id)}
                                    className="self-start text-[11px] font-medium text-[#0F5132] hover:underline"
                                  >
                                    +{s.items.length - 3} more {s.items.length - 3 === 1 ? 'item' : 'items'}
                                  </button>
                                )}
                              </div>
                            ) : (
                              <span className="text-xs text-[#9CA3AF]">—</span>
                            )}
                          </td>
                          <td className="table-td tabular-nums text-sm">{s.sale_date}</td>
                          <td className="table-td text-right tabular-nums font-semibold">{fmtCur(s.total_amount)}</td>
                          <td className="table-td"><PaymentStatusBadge status={s.payment_status} /></td>
                          <td className="table-td text-xs text-[#6B7280] max-w-xs truncate">{s.notes || '—'}</td>
                          <td className="table-td">
                            <div className="flex items-center gap-1 justify-end">
                              <button onClick={() => handleView(s.sale_id)} className="p-1.5 rounded-lg hover:bg-[#F1EFEA] text-[#6B7280] hover:text-[#111827] transition-colors" title="View details">
                                <Eye size={14} />
                              </button>
                              {s.payment_status === 'PENDING' && (
                                <button onClick={() => updateStatus(s.sale_id, 'PAID')} className="px-2.5 py-1 rounded-lg text-xs font-medium bg-[#D1FAE5] text-[#065F46] hover:bg-[#A7F3D0] transition-colors flex items-center gap-1">
                                  <CheckCircle2 size={12} /> Mark Paid
                                </button>
                              )}
                              {s.payment_status !== 'REFUNDED' && (
                                <button onClick={() => setRefundTarget(s)} className="p-1.5 rounded-lg hover:bg-[#FFEDD5] text-[#6B7280] hover:text-[#C2410C] transition-colors" title="Refund & restore stock">
                                  <RotateCcw size={14} />
                                </button>
                              )}
                            </div>
                          </td>
                        </CascadeRow>
                      ))}
                    </tbody>
                  </table>
                </div>
              </motion.div>
            )}
          </div>
        )}

        {/* Create Sale Drawer */}
        <Drawer
          open={createOpen}
          onClose={() => setCreateOpen(false)}
          title="New Sale Order"
          subtitle="Validates available stock and logs SALE_OUT movements atomically"
          width="max-w-2xl"
        >
          <div className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="label">Customer Name *</label>
                <input value={form.customer_name} onChange={(e) => setForm((p) => ({ ...p, customer_name: e.target.value }))} placeholder="Company or person name" className="input" />
              </div>
              <div>
                <label className="label">Sale Date *</label>
                <input type="date" value={form.sale_date} onChange={(e) => setForm((p) => ({ ...p, sale_date: e.target.value }))} className="input" />
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="label">Payment Status</label>
                <select value={form.payment_status} onChange={(e) => setForm((p) => ({ ...p, payment_status: e.target.value }))} className="input">
                  <option value="PENDING">Pending</option>
                  <option value="PAID">Paid</option>
                </select>
              </div>
              <div>
                <label className="label">Notes</label>
                <input value={form.notes} onChange={(e) => setForm((p) => ({ ...p, notes: e.target.value }))} placeholder="Optional…" className="input" />
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-2">
                <label className="label mb-0">Line Items *</label>
                <button type="button" onClick={addLine} className="text-xs text-[#0F5132] hover:text-[#065F46] font-semibold flex items-center gap-1"><Plus size={12} /> Add Line</button>
              </div>
              <div className="space-y-2.5">
                {lineItems.map((line, i) => {
                  const selectedProd = products.find((p) => p.product_id === Number(line.product_id));
                  const avail = selectedProd ? Number(selectedProd.available_qty) : null;
                  const overStock = avail !== null && Number(line.quantity) > avail;
                  return (
                    <div key={i} className="space-y-1">
                      <div className="grid grid-cols-[2fr_1fr_1fr_auto] gap-2 items-end">
                        <div>
                          {i === 0 && <label className="label text-[10px]">Product</label>}
                          <select value={line.product_id} onChange={(e) => autoFillPrice(i, e.target.value)} className="input text-sm h-9">
                            <option value="">Select…</option>
                            {products.filter((p) => p.status === 'ACTIVE').map((p) => (
                              <option key={p.product_id} value={p.product_id}>
                                {p.sku_code} — {p.product_name} (Avail: {p.available_qty})
                              </option>
                            ))}
                          </select>
                        </div>
                        <div>
                          {i === 0 && <label className="label text-[10px]">Qty</label>}
                          <input
                            type="number" min="1" value={line.quantity}
                            onChange={(e) => updateLine(i, 'quantity', e.target.value)}
                            placeholder="1"
                            className={`input text-sm h-9 tabular-nums ${overStock ? 'input-error' : ''}`}
                          />
                        </div>
                        <div>
                          {i === 0 && <label className="label text-[10px]">Unit Price (₹)</label>}
                          <input type="number" min="0" step="0.01" value={line.selling_price} onChange={(e) => updateLine(i, 'selling_price', e.target.value)} placeholder="0.00" className="input text-sm h-9 tabular-nums" />
                        </div>
                        <button type="button" onClick={() => removeLine(i)} className="p-2 rounded-lg hover:bg-[#FFEDD5] text-[#9CA3AF] hover:text-[#C2410C] transition-colors h-9">×</button>
                      </div>
                      {overStock && (
                        <p className="text-[11px] text-[#C2410C]">
                          Requested {line.quantity} exceeds available stock ({avail}).
                        </p>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="flex items-center justify-between px-4 py-3 rounded-xl bg-[#F8F7F4] border border-[#E8E5DE]">
              <span className="text-sm text-[#6B7280] font-medium">Order Total</span>
              <span className="tabular-nums font-bold text-base text-[#111827]">{fmtCur(computedTotal)}</span>
            </div>

            <div className="px-3 py-2.5 rounded-xl bg-[#FFFBEB] border border-[#FDE68A] text-xs text-[#92400E]">
              Stock is checked and decremented inside a MySQL transaction. Insufficient stock will roll back the order safely.
            </div>

            <div className="pt-4 flex gap-3 border-t border-[#E8E5DE]">
              <button onClick={handleCreate} disabled={saving} className="btn-primary flex-1 justify-center">
                {saving ? 'Creating…' : 'Create Sale Order'}
              </button>
              <button onClick={() => setCreateOpen(false)} className="btn-secondary">Cancel</button>
            </div>
          </div>
        </Drawer>

        {/* View Detail Drawer */}
        <Drawer open={viewOpen} onClose={() => setViewOpen(false)} title={`Sale S-${viewData?.sale_id} Details`}>
          {viewData && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-4 p-4 rounded-xl bg-[#F8F7F4] border border-[#E8E5DE]">
                <div><p className="label">Customer</p><p className="text-sm font-medium">{viewData.customer_name}</p></div>
                <div><p className="label">Date</p><p className="text-sm tabular-nums">{viewData.sale_date}</p></div>
                <div><p className="label">Payment</p><PaymentStatusBadge status={viewData.payment_status} /></div>
                <div><p className="label">Total</p><p className="text-sm font-bold tabular-nums text-[#065F46]">{fmtCur(viewData.total_amount)}</p></div>
              </div>
              {viewData.notes && <div><p className="label">Notes</p><p className="text-sm text-[#374151]">{viewData.notes}</p></div>}
              <div>
                <p className="label mb-2">Line Items</p>
                <div className="border border-[#E8E5DE] rounded-xl overflow-hidden">
                  <table className="w-full text-sm">
                    <thead className="bg-[#F8F7F4]">
                      <tr><th className="table-th">Product</th><th className="table-th text-right">Qty</th><th className="table-th text-right">Price</th><th className="table-th text-right">Total</th></tr>
                    </thead>
                    <tbody>
                      {viewData.items?.map((item, i) => (
                        <tr key={i} className="table-row">
                          <td className="table-td"><div className="font-medium">{item.product_name}</div><div className="font-mono text-xs text-[#9CA3AF]">{item.sku_code}</div></td>
                          <td className="table-td text-right tabular-nums">{item.quantity}</td>
                          <td className="table-td text-right tabular-nums">{fmtCur(item.selling_price)}</td>
                          <td className="table-td text-right tabular-nums font-semibold">{fmtCur(item.quantity * item.selling_price)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
              <div className="flex gap-2.5 pt-2">
                {viewData.payment_status === 'PENDING' && (
                  <button onClick={() => { updateStatus(viewData.sale_id, 'PAID'); setViewOpen(false); }} className="btn-primary flex-1 justify-center">
                    <CheckCircle2 size={14} /> Mark as Paid
                  </button>
                )}
                {viewData.payment_status !== 'REFUNDED' && (
                  <button onClick={() => setRefundTarget(viewData)} className="btn-danger flex-1 justify-center">
                    <RotateCcw size={14} /> Refund & Restore Stock
                  </button>
                )}
              </div>
            </div>
          )}
        </Drawer>

        <ConfirmModal
          open={Boolean(refundTarget)}
          onClose={() => setRefundTarget(null)}
          onConfirm={confirmRefund}
          loading={refunding}
          title={`Refund Sale S-${refundTarget?.sale_id}?`}
          description={`Marking this order for "${refundTarget?.customer_name}" as REFUNDED will restore all sold quantities back into stock_levels and record RETURN_IN audit movements.`}
          confirmLabel="Confirm Refund & Restore Stock"
        />
      </div>
    </PageTransition>
  );
}

export default function SalesPage() {
  return (
    <Suspense fallback={<LoadingSpinner />}>
      <SalesContent />
    </Suspense>
  );
}
