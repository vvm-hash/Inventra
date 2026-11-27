'use client';
import { Suspense, useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { motion } from 'framer-motion';
import { Plus, Eye, CheckCheck, Ban, Trash2, ShoppingCart, Search } from 'lucide-react';
import { PageHeader, LoadingSpinner, ErrorBanner, EmptyState } from '@/components/UI';
import { PurchaseStatusBadge } from '@/components/Badge';
import { showToast } from '@/components/Toast';
import {
  CascadeRow,
  CollapsibleFilterPanel,
  FilterToggleButton,
  PageTransition,
} from '@/components/MotionPrimitives';
import Drawer from '@/components/Drawer';
import ConfirmModal from '@/components/ConfirmModal';
import type { Purchase, Supplier, Product } from '@/types';

function fmtCur(n: number) {
  return new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(Number(n) || 0);
}

interface LineItem { product_id: string; quantity: string; unit_cost: string; }

interface PurchaseDetail extends Purchase {
  items: Array<{ product_name: string; sku_code: string; quantity: number; unit_cost: number }>;
}

function PurchasesContent() {
  const searchParams = useSearchParams();
  const [purchases, setPurchases] = useState<Purchase[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [supplierFilter, setSupplierFilter] = useState('');
  const [sortBy, setSortBy] = useState('date_desc');
  const [filtersOpen, setFiltersOpen] = useState(false);

  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [products, setProducts] = useState<Product[]>([]);

  const [createOpen, setCreateOpen] = useState(false);
  const [viewOpen, setViewOpen] = useState(false);
  const [viewData, setViewData] = useState<PurchaseDetail | null>(null);

  const today = new Date().toISOString().slice(0, 10);
  const [form, setForm] = useState({
    supplier_id: '',
    purchase_date: today,
    expected_delivery_date: '',
    status: 'PENDING',
    notes: '',
  });
  const [lineItems, setLineItems] = useState<LineItem[]>([{ product_id: '', quantity: '1', unit_cost: '' }]);
  const [saving, setSaving] = useState(false);

  const [confirmAction, setConfirmAction] = useState<{
    type: 'receive' | 'cancel' | 'delete';
    po: Purchase;
  } | null>(null);
  const [actionLoading, setActionLoading] = useState(false);

  const fetchPurchases = useCallback(async () => {
    setLoading(true);
    try {
      const p = new URLSearchParams();
      if (search) p.set('search', search);
      if (statusFilter) p.set('status', statusFilter);
      if (supplierFilter) p.set('supplier', supplierFilter);
      if (dateFrom) p.set('date_from', dateFrom);
      if (dateTo) p.set('date_to', dateTo);
      if (sortBy) p.set('sort', sortBy);
      const r = await fetch(`/api/purchases?${p}`);
      const d = await r.json();
      if (d.error) setError(d.error); else { setError(''); setPurchases(d.data || []); }
    } catch (e: unknown) { setError((e as Error).message); }
    finally { setLoading(false); }
  }, [search, statusFilter, supplierFilter, dateFrom, dateTo, sortBy]);

  useEffect(() => { fetchPurchases(); }, [fetchPurchases]);
  useEffect(() => {
    fetch('/api/suppliers').then((r) => r.json()).then((d) => setSuppliers(d.data || []));
    fetch('/api/products').then((r) => r.json()).then((d) => setProducts(d.data || []));
  }, []);

  useEffect(() => {
    if (searchParams.get('new') === '1') {
      setCreateOpen(true);
    }
  }, [searchParams]);

  const addLine = () => setLineItems((p) => [...p, { product_id: '', quantity: '1', unit_cost: '' }]);
  const removeLine = (i: number) => setLineItems((p) => (p.length > 1 ? p.filter((_, idx) => idx !== i) : p));
  const updateLine = (i: number, k: keyof LineItem, v: string) =>
    setLineItems((p) => p.map((l, idx) => (idx === i ? { ...l, [k]: v } : l)));

  const autoFillCost = (i: number, productId: string) => {
    const p = products.find((item) => item.product_id === Number(productId));
    setLineItems((prev) =>
      prev.map((l, idx) =>
        idx === i
          ? { ...l, product_id: productId, unit_cost: p ? String(p.cost_price) : l.unit_cost }
          : l
      )
    );
  };

  const computedTotal = lineItems.reduce((s, l) => s + (Number(l.quantity) * Number(l.unit_cost) || 0), 0);

  const handleCreate = async () => {
    if (!form.supplier_id || !form.purchase_date) { showToast('Supplier and order date are required', 'error'); return; }
    const validItems = lineItems.filter((l) => l.product_id && Number(l.quantity) > 0 && l.unit_cost !== '');
    if (!validItems.length) { showToast('Add at least one valid line item', 'error'); return; }
    setSaving(true);
    try {
      const r = await fetch('/api/purchases', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...form,
          supplier_id: Number(form.supplier_id),
          items: validItems.map((l) => ({
            product_id: Number(l.product_id),
            quantity: Number(l.quantity),
            unit_cost: Number(l.unit_cost),
          })),
        }),
      });
      const d = await r.json();
      if (!r.ok) throw new Error(d.error);
      showToast(
        form.status === 'RECEIVED'
          ? 'Purchase order created & stock incremented!'
          : 'Purchase order created!',
        'success'
      );
      setCreateOpen(false);
      setForm({ supplier_id: '', purchase_date: today, expected_delivery_date: '', status: 'PENDING', notes: '' });
      setLineItems([{ product_id: '', quantity: '1', unit_cost: '' }]);
      fetchPurchases();
    } catch (e: unknown) { showToast((e as Error).message, 'error'); }
    finally { setSaving(false); }
  };

  const handleView = async (id: number) => {
    const r = await fetch(`/api/purchases/${id}`);
    const d = await r.json();
    setViewData(d.data);
    setViewOpen(true);
  };

  const runConfirmedAction = async () => {
    if (!confirmAction) return;
    setActionLoading(true);
    try {
      const { type, po } = confirmAction;
      if (type === 'receive') {
        const r = await fetch(`/api/purchases/${po.purchase_id}/receive`, { method: 'POST' });
        const d = await r.json();
        if (!r.ok) throw new Error(d.error);
        showToast(`PO-${po.purchase_id} received — stock levels & movements updated!`, 'success');
      } else if (type === 'cancel') {
        const r = await fetch(`/api/purchases/${po.purchase_id}`, {
          method: 'PUT', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ status: 'CANCELLED' }),
        });
        const d = await r.json();
        if (!r.ok) throw new Error(d.error);
        showToast(`PO-${po.purchase_id} cancelled`, 'warning');
      } else if (type === 'delete') {
        const r = await fetch(`/api/purchases/${po.purchase_id}`, { method: 'DELETE' });
        const d = await r.json();
        if (!r.ok) throw new Error(d.error);
        showToast(`PO-${po.purchase_id} deleted`, 'success');
      }
      setConfirmAction(null);
      fetchPurchases();
    } catch (e: unknown) {
      showToast((e as Error).message, 'error');
    } finally {
      setActionLoading(false);
    }
  };

  const activeFilterCount = [
    statusFilter, supplierFilter, dateFrom, dateTo, sortBy !== 'date_desc' ? sortBy : '',
  ].filter(Boolean).length;
  const hasFilters = Boolean(search || activeFilterCount > 0);
  const tableKey = `${search}-${statusFilter}-${supplierFilter}-${dateFrom}-${dateTo}-${sortBy}-${purchases.length}`;

  return (
    <PageTransition>
      <div className="min-h-screen bg-[#F8F7F4]">
        <PageHeader
          title="Purchase Orders"
          subtitle={`${purchases.length} orders · Receive pending shipments to increment warehouse stock`}
          actions={<button onClick={() => setCreateOpen(true)} className="btn-primary"><Plus size={15} /> New PO</button>}
        />

        <div className="px-6 lg:px-8 py-4 border-b border-[#E8E5DE] bg-white">
          <div className="flex items-center gap-3 flex-wrap">
            <div className="relative flex-1 min-w-44 max-w-sm">
              <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#9CA3AF]" />
              <input type="text" placeholder="Search PO #, supplier, notes…" value={search} onChange={(e) => setSearch(e.target.value)} className="input pl-9 h-9 text-sm" />
            </div>
            <FilterToggleButton
              open={filtersOpen}
              onClick={() => setFiltersOpen((o) => !o)}
              activeCount={activeFilterCount}
            />
            {hasFilters && (
              <button
                type="button"
                onClick={() => { setSearch(''); setStatusFilter(''); setSupplierFilter(''); setDateFrom(''); setDateTo(''); setSortBy('date_desc'); }}
                className="text-xs font-medium text-[#6B7280] hover:text-[#111827] px-2.5 py-1.5 rounded-lg hover:bg-[#F1EFEA]"
              >
                Reset all
              </button>
            )}
            <span className="text-xs text-[#9CA3AF] tabular-nums ml-auto">
              Showing {purchases.length} {purchases.length === 1 ? 'order' : 'orders'}
            </span>
          </div>

          <CollapsibleFilterPanel open={filtersOpen}>
            <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="input h-9 w-36 text-sm">
              <option value="">All Statuses</option>
              <option value="PENDING">Pending</option>
              <option value="RECEIVED">Received</option>
              <option value="CANCELLED">Cancelled</option>
            </select>
            <select value={supplierFilter} onChange={(e) => setSupplierFilter(e.target.value)} className="input h-9 w-44 text-sm">
              <option value="">All Suppliers</option>
              {suppliers.map((s) => <option key={s.supplier_id} value={s.supplier_id}>{s.supplier_name}</option>)}
            </select>
            <input type="date" value={dateFrom} onChange={(e) => setDateFrom(e.target.value)} className="input h-9 w-36 text-sm" />
            <span className="text-[#9CA3AF] text-sm">to</span>
            <input type="date" value={dateTo} onChange={(e) => setDateTo(e.target.value)} className="input h-9 w-36 text-sm" />
            <select value={sortBy} onChange={(e) => setSortBy(e.target.value)} className="input h-9 w-52 text-sm font-medium">
              <option value="date_desc">Sort: Order Date (Newest)</option>
              <option value="delivery_asc">Approaching Delivery Date</option>
              <option value="total_desc">Order Total: High → Low</option>
              <option value="total_asc">Order Total: Low → High</option>
            </select>
          </CollapsibleFilterPanel>
        </div>

        {error && <ErrorBanner message={error} />}
        {loading && <LoadingSpinner />}

        {!loading && !error && (
          <div className="p-6 lg:p-8">
            {purchases.length === 0 ? (
              <EmptyState
                title="No purchase orders"
                subtitle="Create a purchase order to replenish stock from a supplier"
                icon={<ShoppingCart size={40} />}
                action={<button onClick={() => setCreateOpen(true)} className="btn-primary"><Plus size={14} /> New PO</button>}
              />
            ) : (
              <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="card overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full">
                    <thead>
                      <tr className="bg-[#F8F7F4]">
                        <th className="table-th">PO #</th>
                        <th className="table-th">Supplier</th>
                        <th className="table-th">Order Date</th>
                        <th className="table-th">Delivery</th>
                        <th className="table-th text-right">Total</th>
                        <th className="table-th">Status</th>
                        <th className="table-th">Notes</th>
                        <th className="table-th text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody key={tableKey}>
                      {purchases.map((po, idx) => (
                        <CascadeRow key={po.purchase_id} index={idx}>
                          <td className="table-td font-mono text-sm text-[#065F46] font-semibold">PO-{po.purchase_id}</td>
                          <td className="table-td font-medium">{po.supplier_name}</td>
                          <td className="table-td tabular-nums text-sm">{po.purchase_date}</td>
                          <td className="table-td tabular-nums text-xs text-[#6B7280]">
                            {po.delivered_date ? (
                              <span className="text-[#065F46] font-medium">{po.delivered_date}</span>
                            ) : po.expected_delivery_date ? (
                              <span className="text-[#92400E] font-medium">Est. {po.expected_delivery_date}</span>
                            ) : (
                              <span className="text-[#9CA3AF]">—</span>
                            )}
                          </td>
                          <td className="table-td text-right tabular-nums font-semibold">{fmtCur(po.total_amount)}</td>
                          <td className="table-td"><PurchaseStatusBadge status={po.status} /></td>
                          <td className="table-td text-xs text-[#6B7280] max-w-xs truncate">{po.notes || '—'}</td>
                          <td className="table-td">
                            <div className="flex items-center gap-1 justify-end">
                              <button onClick={() => handleView(po.purchase_id)} className="p-1.5 rounded-lg hover:bg-[#F1EFEA] text-[#6B7280] hover:text-[#111827] transition-colors" title="View details">
                                <Eye size={14} />
                              </button>
                              {po.status === 'PENDING' && (
                                <>
                                  <button
                                    onClick={() => setConfirmAction({ type: 'receive', po })}
                                    className="px-2.5 py-1 rounded-lg text-xs font-medium bg-[#D1FAE5] text-[#065F46] hover:bg-[#A7F3D0] transition-colors flex items-center gap-1"
                                    title="Receive stock"
                                  >
                                    <CheckCheck size={13} /> Receive
                                  </button>
                                  <button
                                    onClick={() => setConfirmAction({ type: 'cancel', po })}
                                    className="p-1.5 rounded-lg hover:bg-[#FEF3C7] text-[#6B7280] hover:text-[#92400E] transition-colors"
                                    title="Cancel PO"
                                  >
                                    <Ban size={14} />
                                  </button>
                                </>
                              )}
                              {po.status !== 'RECEIVED' && (
                                <button
                                  onClick={() => setConfirmAction({ type: 'delete', po })}
                                  className="p-1.5 rounded-lg hover:bg-[#FFEDD5] text-[#6B7280] hover:text-[#C2410C] transition-colors"
                                  title="Delete PO"
                                >
                                  <Trash2 size={14} />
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

        {/* Create PO Drawer */}
        <Drawer
          open={createOpen}
          onClose={() => setCreateOpen(false)}
          title="New Purchase Order"
          subtitle="Order inventory from an active supplier"
          width="max-w-2xl"
        >
          <div className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="label">Supplier *</label>
                <select value={form.supplier_id} onChange={(e) => setForm((p) => ({ ...p, supplier_id: e.target.value }))} className="input">
                  <option value="">Select supplier…</option>
                  {suppliers.filter((s) => s.is_active).map((s) => (
                    <option key={s.supplier_id} value={s.supplier_id}>{s.supplier_name}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="label">Initial Status</label>
                <select value={form.status} onChange={(e) => setForm((p) => ({ ...p, status: e.target.value }))} className="input">
                  <option value="PENDING">Pending (Ordered)</option>
                  <option value="RECEIVED">Received (Post Stock Now)</option>
                </select>
              </div>
              <div>
                <label className="label">Order Date *</label>
                <input type="date" value={form.purchase_date} onChange={(e) => setForm((p) => ({ ...p, purchase_date: e.target.value }))} className="input" />
              </div>
              <div>
                <label className="label">Expected Delivery Date</label>
                <input type="date" value={form.expected_delivery_date} onChange={(e) => setForm((p) => ({ ...p, expected_delivery_date: e.target.value }))} className="input" />
              </div>
            </div>
            <div>
              <label className="label">Notes</label>
              <input value={form.notes} onChange={(e) => setForm((p) => ({ ...p, notes: e.target.value }))} placeholder="Optional reference or delivery note…" className="input" />
            </div>

            <div>
              <div className="flex items-center justify-between mb-2">
                <label className="label mb-0">Line Items *</label>
                <button type="button" onClick={addLine} className="text-xs text-[#0F5132] hover:text-[#065F46] font-semibold flex items-center gap-1">
                  <Plus size={12} /> Add Line
                </button>
              </div>
              <div className="space-y-2">
                {lineItems.map((line, i) => (
                  <div key={i} className="grid grid-cols-[2fr_1fr_1fr_auto] gap-2 items-end">
                    <div>
                      {i === 0 && <label className="label text-[10px]">Product</label>}
                      <select
                        value={line.product_id}
                        onChange={(e) => autoFillCost(i, e.target.value)}
                        className="input text-sm h-9"
                      >
                        <option value="">Select…</option>
                        {products.map((p) => <option key={p.product_id} value={p.product_id}>{p.sku_code} — {p.product_name}</option>)}
                      </select>
                    </div>
                    <div>
                      {i === 0 && <label className="label text-[10px]">Qty</label>}
                      <input type="number" min="1" value={line.quantity} onChange={(e) => updateLine(i, 'quantity', e.target.value)} placeholder="1" className="input text-sm h-9 tabular-nums" />
                    </div>
                    <div>
                      {i === 0 && <label className="label text-[10px]">Unit Cost (₹)</label>}
                      <input type="number" min="0" step="0.01" value={line.unit_cost} onChange={(e) => updateLine(i, 'unit_cost', e.target.value)} placeholder="0.00" className="input text-sm h-9 tabular-nums" />
                    </div>
                    <button type="button" onClick={() => removeLine(i)} className="p-2 rounded-lg hover:bg-[#FFEDD5] text-[#9CA3AF] hover:text-[#C2410C] transition-colors h-9">
                      ×
                    </button>
                  </div>
                ))}
              </div>
            </div>

            <div className="flex items-center justify-between px-4 py-3 rounded-xl bg-[#F8F7F4] border border-[#E8E5DE]">
              <span className="text-sm text-[#6B7280] font-medium">Order Total</span>
              <span className="tabular-nums font-bold text-base text-[#111827]">{fmtCur(computedTotal)}</span>
            </div>

            {form.status === 'RECEIVED' && (
              <div className="px-3 py-2.5 rounded-xl bg-[#ECFDF5] border border-[#A7F3D0] text-xs text-[#065F46]">
                Stock levels will be incremented and PURCHASE_IN audit movements recorded immediately.
              </div>
            )}

            <div className="pt-4 flex gap-3 border-t border-[#E8E5DE]">
              <button onClick={handleCreate} disabled={saving} className="btn-primary flex-1 justify-center">
                {saving ? 'Creating…' : 'Create Purchase Order'}
              </button>
              <button onClick={() => setCreateOpen(false)} className="btn-secondary">Cancel</button>
            </div>
          </div>
        </Drawer>

        {/* View Detail Drawer */}
        <Drawer open={viewOpen} onClose={() => setViewOpen(false)} title={`PO-${viewData?.purchase_id} Details`}>
          {viewData && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-4 p-4 rounded-xl bg-[#F8F7F4] border border-[#E8E5DE]">
                <div><p className="label">Supplier</p><p className="text-sm font-medium">{viewData.supplier_name}</p></div>
                <div><p className="label">Order Date</p><p className="text-sm tabular-nums">{viewData.purchase_date}</p></div>
                <div>
                  <p className="label">Delivery Date</p>
                  <p className="text-sm tabular-nums">
                    {viewData.delivered_date
                      ? viewData.delivered_date
                      : viewData.expected_delivery_date
                      ? `Est. ${viewData.expected_delivery_date}`
                      : 'Pending delivery'}
                  </p>
                </div>
                <div><p className="label">Status</p><PurchaseStatusBadge status={viewData.status} /></div>
                <div className="col-span-2 pt-2 border-t border-[#E8E5DE] flex items-center justify-between">
                  <span className="label mb-0">Total Amount</span>
                  <span className="text-base font-bold tabular-nums text-[#065F46]">{fmtCur(viewData.total_amount)}</span>
                </div>
              </div>
              {viewData.notes && <div><p className="label">Notes</p><p className="text-sm text-[#374151]">{viewData.notes}</p></div>}
              <div>
                <p className="label mb-2">Line Items</p>
                <div className="border border-[#E8E5DE] rounded-xl overflow-hidden">
                  <table className="w-full text-sm">
                    <thead className="bg-[#F8F7F4]">
                      <tr><th className="table-th">Product</th><th className="table-th text-right">Qty</th><th className="table-th text-right">Cost</th><th className="table-th text-right">Total</th></tr>
                    </thead>
                    <tbody>
                      {viewData.items?.map((item, i) => (
                        <tr key={i} className="table-row">
                          <td className="table-td"><div className="font-medium">{item.product_name}</div><div className="font-mono text-xs text-[#9CA3AF]">{item.sku_code}</div></td>
                          <td className="table-td text-right tabular-nums">{item.quantity}</td>
                          <td className="table-td text-right tabular-nums">{fmtCur(item.unit_cost)}</td>
                          <td className="table-td text-right tabular-nums font-semibold">{fmtCur(item.quantity * item.unit_cost)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
              {viewData.status === 'PENDING' && (
                <button
                  onClick={() => {
                    setViewOpen(false);
                    setConfirmAction({ type: 'receive', po: viewData });
                  }}
                  className="btn-primary w-full justify-center"
                >
                  <CheckCheck size={15} /> Mark as Received & Post Stock
                </button>
              )}
            </div>
          )}
        </Drawer>

        <ConfirmModal
          open={Boolean(confirmAction)}
          onClose={() => setConfirmAction(null)}
          onConfirm={runConfirmedAction}
          loading={actionLoading}
          variant={confirmAction?.type === 'receive' ? 'primary' : 'danger'}
          title={
            confirmAction?.type === 'receive'
              ? `Receive PO-${confirmAction.po.purchase_id}?`
              : confirmAction?.type === 'cancel'
              ? `Cancel PO-${confirmAction.po.purchase_id}?`
              : `Delete PO-${confirmAction?.po.purchase_id}?`
          }
          description={
            confirmAction?.type === 'receive'
              ? 'This will mark the purchase order as RECEIVED, record today as the delivery date, increment stock levels, and log PURCHASE_IN movements.'
              : confirmAction?.type === 'cancel'
              ? 'This pending purchase order will be marked CANCELLED and no stock will be added.'
              : 'This will permanently remove this purchase order and its line items.'
          }
          confirmLabel={
            confirmAction?.type === 'receive'
              ? 'Receive & Update Stock'
              : confirmAction?.type === 'cancel'
              ? 'Cancel PO'
              : 'Delete PO'
          }
        />
      </div>
    </PageTransition>
  );
}

export default function PurchasesPage() {
  return (
    <Suspense fallback={<LoadingSpinner />}>
      <PurchasesContent />
    </Suspense>
  );
}
