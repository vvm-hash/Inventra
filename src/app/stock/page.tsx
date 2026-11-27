'use client';
import { Suspense, useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { motion } from 'framer-motion';
import { Plus, ArrowUpDown, ArrowUpRight, ArrowDownRight, Filter, Search } from 'lucide-react';
import { PageHeader, LoadingSpinner, ErrorBanner, EmptyState } from '@/components/UI';
import { Badge } from '@/components/Badge';
import { showToast } from '@/components/Toast';
import {
  AnimatedTabs,
  CascadeRow,
  CollapsibleFilterPanel,
  FilterToggleButton,
  PageTransition,
  StockHealthMeter,
} from '@/components/MotionPrimitives';
import Drawer from '@/components/Drawer';
import type { Category, ProductInventorySummary, StockMovement, MovementType } from '@/types';

interface AdjustForm {
  product_id: string;
  movement_type: string;
  quantity: string;
  reference_note: string;
}

const mvtTypeColors: Record<string, string> = {
  PURCHASE_IN:    'emerald',
  SALE_OUT:       'red',
  ADJUSTMENT_IN:  'blue',
  ADJUSTMENT_OUT: 'amber',
  RETURN_IN:      'slate',
};

const mvtLabels: Record<string, string> = {
  PURCHASE_IN:    'Purchase In',
  SALE_OUT:       'Sale Out',
  ADJUSTMENT_IN:  'Adj. In',
  ADJUSTMENT_OUT: 'Adj. Out',
  RETURN_IN:      'Return In',
};

type BadgeVariant = 'emerald' | 'amber' | 'red' | 'blue' | 'gray' | 'slate';

function StockContent() {
  const searchParams = useSearchParams();
  const [view, setView] = useState<'inventory' | 'movements'>('inventory');
  const [inventory, setInventory] = useState<ProductInventorySummary[]>([]);
  const [movements, setMovements] = useState<StockMovement[]>([]);
  const [products, setProducts] = useState<ProductInventorySummary[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [invSearch, setInvSearch] = useState('');
  const [zoneFilter, setZoneFilter] = useState('');
  const [invCategory, setInvCategory] = useState('');
  const [invStockStatus, setInvStockStatus] = useState('');
  const [invSort, setInvSort] = useState('default');

  const [mvtTypeFilter, setMvtTypeFilter] = useState('');
  const [mvtDirection, setMvtDirection] = useState('');
  const [productFilter, setProductFilter] = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [mvtSearch, setMvtSearch] = useState('');
  const [mvtSort, setMvtSort] = useState('newest');
  const [filtersOpen, setFiltersOpen] = useState(false);

  const [adjustOpen, setAdjustOpen] = useState(false);
  const [adjustForm, setAdjustForm] = useState<AdjustForm>({ product_id: '', movement_type: 'ADJUSTMENT_IN', quantity: '', reference_note: '' });
  const [saving, setSaving] = useState(false);

  const fetchInventory = useCallback(async () => {
    setLoading(true);
    try {
      const p = new URLSearchParams();
      if (invSearch) p.set('search', invSearch);
      if (zoneFilter) p.set('zone', zoneFilter);
      if (invCategory) p.set('category', invCategory);
      if (invStockStatus) p.set('stock_status', invStockStatus);
      if (invSort) p.set('sort', invSort);
      const r = await fetch(`/api/stock?${p}`);
      const d = await r.json();
      if (d.error) setError(d.error);
      else {
        setError('');
        setInventory(d.data || []);
        if (!invSearch && !zoneFilter && !invCategory && !invStockStatus) setProducts(d.data || []);
      }
    } catch (e: unknown) { setError((e as Error).message); }
    finally { setLoading(false); }
  }, [invSearch, zoneFilter, invCategory, invStockStatus, invSort]);

  const fetchMovements = useCallback(async () => {
    setLoading(true);
    try {
      const p = new URLSearchParams();
      if (productFilter) p.set('product_id', productFilter);
      if (mvtTypeFilter) p.set('movement_type', mvtTypeFilter);
      if (mvtDirection) p.set('direction', mvtDirection);
      if (dateFrom) p.set('date_from', dateFrom);
      if (dateTo) p.set('date_to', dateTo);
      if (mvtSearch) p.set('search', mvtSearch);
      if (mvtSort) p.set('sort', mvtSort);
      const r = await fetch(`/api/movements?${p}`);
      const d = await r.json();
      if (d.error) setError(d.error); else { setError(''); setMovements(d.data || []); }
    } catch (e: unknown) { setError((e as Error).message); }
    finally { setLoading(false); }
  }, [productFilter, mvtTypeFilter, mvtDirection, dateFrom, dateTo, mvtSearch, mvtSort]);

  useEffect(() => {
    fetch('/api/categories').then((r) => r.json()).then((d) => setCategories(d.data || [])).catch(() => {});
  }, []);

  useEffect(() => {
    if (view === 'inventory') fetchInventory();
    else fetchMovements();
  }, [view, fetchInventory, fetchMovements]);

  useEffect(() => {
    if (searchParams.get('adjust') === '1') setAdjustOpen(true);
  }, [searchParams]);

  const selectedProduct = products.find((p) => p.product_id === Number(adjustForm.product_id));
  const qtyNum = Number(adjustForm.quantity) || 0;
  const isOut = adjustForm.movement_type === 'ADJUSTMENT_OUT';
  const projectedQty = selectedProduct
    ? isOut
      ? selectedProduct.quantity_on_hand - qtyNum
      : selectedProduct.quantity_on_hand + qtyNum
    : null;

  const handleAdjust = async () => {
    if (!adjustForm.product_id || !adjustForm.quantity) { showToast('Product and quantity are required', 'error'); return; }
    if (Number(adjustForm.quantity) <= 0) { showToast('Quantity must be > 0', 'error'); return; }
    setSaving(true);
    try {
      const r = await fetch('/api/stock/adjust', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          product_id: Number(adjustForm.product_id),
          movement_type: adjustForm.movement_type as MovementType,
          quantity: Number(adjustForm.quantity),
          reference_note: adjustForm.reference_note,
        }),
      });
      const d = await r.json();
      if (!r.ok) throw new Error(d.error);
      showToast('Stock adjustment recorded & audit log updated!', 'success');
      setAdjustOpen(false);
      setAdjustForm({ product_id: '', movement_type: 'ADJUSTMENT_IN', quantity: '', reference_note: '' });
      fetchInventory();
      if (view === 'movements') fetchMovements();
    } catch (e: unknown) { showToast((e as Error).message, 'error'); }
    finally { setSaving(false); }
  };

  const invFilterCount = [
    zoneFilter, invCategory, invStockStatus, invSort !== 'default' ? invSort : '',
  ].filter(Boolean).length;
  const mvtFilterCount = [
    productFilter, mvtTypeFilter, mvtDirection, dateFrom, dateTo, mvtSort !== 'newest' ? mvtSort : '',
  ].filter(Boolean).length;

  return (
    <PageTransition>
      <div className="min-h-screen bg-[#F8F7F4]">
        <PageHeader
          title="Stock & Audit Trail"
          subtitle="Warehouse inventory levels, adjustments, and full movement ledger"
          actions={
            <button onClick={() => setAdjustOpen(true)} className="btn-primary">
              <Plus size={15} /> Stock Adjustment
            </button>
          }
        />

        {/* Animated Tab Switcher, Search & Collapsible Filters */}
        <div className="px-6 lg:px-8 py-4 border-b border-[#E8E5DE] bg-white">
          <div className="flex items-center justify-between gap-3 flex-wrap">
            <AnimatedTabs
              layoutId="stock-view-tabs"
              active={view}
              onChange={setView}
              tabs={[
                { id: 'inventory', label: 'Inventory Levels', count: inventory.length },
                { id: 'movements', label: 'Movement History', count: view === 'movements' ? movements.length : undefined },
              ]}
            />

            <div className="flex items-center gap-2.5 flex-wrap flex-1 justify-end">
              <div className="relative w-56">
                <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#9CA3AF]" />
                {view === 'inventory' ? (
                  <input type="text" placeholder="Search SKU, name, brand…" value={invSearch} onChange={(e) => setInvSearch(e.target.value)} className="input pl-9 h-9 text-sm" />
                ) : (
                  <input type="text" placeholder="Search note, SKU, product…" value={mvtSearch} onChange={(e) => setMvtSearch(e.target.value)} className="input pl-9 h-9 text-sm" />
                )}
              </div>
              <FilterToggleButton
                open={filtersOpen}
                onClick={() => setFiltersOpen((o) => !o)}
                activeCount={view === 'inventory' ? invFilterCount : mvtFilterCount}
              />
              {view === 'inventory' && (invSearch || invFilterCount > 0) && (
                <button
                  type="button"
                  onClick={() => { setInvSearch(''); setZoneFilter(''); setInvCategory(''); setInvStockStatus(''); setInvSort('default'); }}
                  className="text-xs font-medium text-[#6B7280] hover:text-[#111827] px-2.5 py-1.5 rounded-lg hover:bg-[#F1EFEA]"
                >
                  Reset
                </button>
              )}
              {view === 'movements' && (mvtSearch || mvtFilterCount > 0) && (
                <button
                  type="button"
                  onClick={() => { setMvtSearch(''); setProductFilter(''); setMvtTypeFilter(''); setMvtDirection(''); setDateFrom(''); setDateTo(''); setMvtSort('newest'); }}
                  className="text-xs font-medium text-[#6B7280] hover:text-[#111827] px-2.5 py-1.5 rounded-lg hover:bg-[#F1EFEA]"
                >
                  Reset
                </button>
              )}
            </div>
          </div>

          <CollapsibleFilterPanel open={filtersOpen}>
            {view === 'inventory' ? (
              <>
                <select value={invCategory} onChange={(e) => setInvCategory(e.target.value)} className="input h-9 w-40 text-sm">
                  <option value="">All Categories</option>
                  {categories.map((c) => <option key={c.category_id} value={c.category_id}>{c.category_name}</option>)}
                </select>
                <select value={zoneFilter} onChange={(e) => setZoneFilter(e.target.value)} className="input h-9 w-32 text-sm">
                  <option value="">All Zones</option>
                  {['ZONE-A', 'ZONE-B', 'ZONE-C', 'ZONE-D'].map((z) => <option key={z} value={z}>{z}</option>)}
                </select>
                <select value={invStockStatus} onChange={(e) => setInvStockStatus(e.target.value)} className="input h-9 w-36 text-sm">
                  <option value="">All Statuses</option>
                  <option value="IN_STOCK">In Stock</option>
                  <option value="LOW_STOCK">Low Stock</option>
                  <option value="OUT_OF_STOCK">Out of Stock</option>
                </select>
                <select value={invSort} onChange={(e) => setInvSort(e.target.value)} className="input h-9 w-52 text-sm font-medium">
                  <option value="default">Sort: Default</option>
                  <option value="stock_asc">Stock Qty: Low → High</option>
                  <option value="stock_desc">Stock Qty: High → Low</option>
                  <option value="avail_asc">Available Qty: Low → High</option>
                  <option value="shortage_desc">Reorder Shortage First</option>
                  <option value="value_desc">Stock Value: High → Low</option>
                </select>
              </>
            ) : (
              <>
                <select value={productFilter} onChange={(e) => setProductFilter(e.target.value)} className="input h-9 w-44 text-sm">
                  <option value="">All Products</option>
                  {products.map((p) => <option key={p.product_id} value={p.product_id}>{p.sku_code} — {p.brand_name}</option>)}
                </select>
                <select value={mvtTypeFilter} onChange={(e) => setMvtTypeFilter(e.target.value)} className="input h-9 w-36 text-sm">
                  <option value="">All Types</option>
                  {Object.entries(mvtLabels).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                </select>
                <select value={mvtDirection} onChange={(e) => setMvtDirection(e.target.value)} className="input h-9 w-36 text-sm">
                  <option value="">All Directions</option>
                  <option value="in">Inbound (+)</option>
                  <option value="out">Outbound (-)</option>
                </select>
                <input type="date" value={dateFrom} onChange={(e) => setDateFrom(e.target.value)} className="input h-9 w-36 text-sm" />
                <input type="date" value={dateTo} onChange={(e) => setDateTo(e.target.value)} className="input h-9 w-36 text-sm" />
                <select value={mvtSort} onChange={(e) => setMvtSort(e.target.value)} className="input h-9 w-44 text-sm font-medium">
                  <option value="newest">Sort: Newest First</option>
                  <option value="oldest">Oldest First</option>
                  <option value="qty_desc">Largest Qty Change</option>
                </select>
              </>
            )}
          </CollapsibleFilterPanel>
        </div>

        {error && <ErrorBanner message={error} />}
        {loading && <LoadingSpinner />}

        {!loading && !error && (
          <div className="p-6 lg:p-8">
            {view === 'inventory' && (
              inventory.length === 0 ? (
                <EmptyState title="No inventory data" icon={<ArrowUpDown size={40} />} />
              ) : (
                <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="card overflow-hidden">
                  <div className="overflow-x-auto">
                    <table className="w-full">
                      <thead>
                        <tr className="bg-[#F8F7F4]">
                          <th className="table-th">Product & Brand</th>
                          <th className="table-th">Category</th>
                          <th className="table-th text-right">On Hand</th>
                          <th className="table-th text-right">Reserved</th>
                          <th className="table-th text-right">Available</th>
                          <th className="table-th text-right">Reorder At</th>
                          <th className="table-th text-right">Stock Value</th>
                          <th className="table-th">Zone</th>
                          <th className="table-th">Status</th>
                        </tr>
                      </thead>
                      <tbody key={`inv-${invSearch}-${zoneFilter}-${invCategory}-${invStockStatus}-${invSort}-${inventory.length}`}>
                        {inventory.map((item, idx) => (
                          <CascadeRow key={item.product_id} index={idx}>
                            <td className="table-td">
                              <div className="font-medium text-[#111827]">{item.product_name}</div>
                              <div className="text-xs text-[#6B7280] flex items-center gap-1.5">
                                <span className="font-semibold text-[#0F5132]">{item.brand_name || 'Generic'}</span>
                                <span className="text-[#D4D0C8]">·</span>
                                <span className="font-mono text-[#9CA3AF]">{item.sku_code}</span>
                              </div>
                            </td>
                            <td className="table-td text-xs text-[#6B7280]">{item.category_name}</td>
                            <td className="table-td text-right">
                              <span className={`tabular-nums text-sm font-semibold ${
                                item.stock_status === 'OUT_OF_STOCK' ? 'text-[#C2410C]' :
                                item.stock_status === 'LOW_STOCK' ? 'text-[#D97706]' : 'text-[#111827]'
                              }`}>{item.quantity_on_hand}</span>
                              <StockHealthMeter onHand={Number(item.quantity_on_hand)} reorderLevel={Number(item.reorder_level)} />
                            </td>
                            <td className="table-td text-right tabular-nums text-sm text-[#6B7280]">{item.reserved_qty}</td>
                            <td className="table-td text-right tabular-nums text-sm font-medium">{item.available_qty}</td>
                            <td className="table-td text-right tabular-nums text-sm text-[#9CA3AF]">{item.reorder_level}</td>
                            <td className="table-td text-right tabular-nums text-sm font-medium text-[#065F46]">
                              ₹{new Intl.NumberFormat('en-IN').format(Number(item.stock_value_retail) || 0)}
                            </td>
                            <td className="table-td">
                              <span className="font-mono text-xs bg-[#F1EFEA] px-2 py-0.5 rounded text-[#6B7280]">{item.warehouse_zone}</span>
                            </td>
                            <td className="table-td">
                              <Badge
                                label={item.stock_status === 'IN_STOCK' ? 'In Stock' : item.stock_status === 'LOW_STOCK' ? 'Low Stock' : 'Out'}
                                variant={item.stock_status === 'IN_STOCK' ? 'emerald' : item.stock_status === 'LOW_STOCK' ? 'amber' : 'red'}
                                dot
                              />
                            </td>
                          </CascadeRow>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </motion.div>
              )
            )}

            {view === 'movements' && (
              movements.length === 0 ? (
                <EmptyState title="No movements found" icon={<Filter size={40} />} subtitle="Adjust filters above" />
              ) : (
                <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="card overflow-hidden">
                  <div className="overflow-x-auto">
                    <table className="w-full">
                      <thead>
                        <tr className="bg-[#F8F7F4]">
                          <th className="table-th">#</th>
                          <th className="table-th">Product</th>
                          <th className="table-th">Type</th>
                          <th className="table-th text-right">Change</th>
                          <th className="table-th">Reference Note</th>
                          <th className="table-th text-right">Timestamp</th>
                        </tr>
                      </thead>
                      <tbody key={`mvt-${productFilter}-${mvtTypeFilter}-${mvtDirection}-${dateFrom}-${dateTo}-${mvtSearch}-${mvtSort}-${movements.length}`}>
                        {movements.map((m, idx) => (
                          <CascadeRow key={m.movement_id} index={idx}>
                            <td className="table-td font-mono text-xs text-[#9CA3AF]">#{m.movement_id}</td>
                            <td className="table-td">
                              <div className="font-medium text-[#111827]">{m.product_name}</div>
                              <div className="font-mono text-xs text-[#9CA3AF]">{m.sku_code}</div>
                            </td>
                            <td className="table-td">
                              <Badge label={mvtLabels[m.movement_type] || m.movement_type} variant={(mvtTypeColors[m.movement_type] as BadgeVariant) || 'gray'} />
                            </td>
                            <td className="table-td text-right">
                              <div className={`flex items-center justify-end gap-1 tabular-nums text-sm font-semibold ${m.quantity_change > 0 ? 'text-[#065F46]' : 'text-[#C2410C]'}`}>
                                {m.quantity_change > 0 ? <ArrowUpRight size={14} /> : <ArrowDownRight size={14} />}
                                {m.quantity_change > 0 ? '+' : ''}{m.quantity_change}
                              </div>
                            </td>
                            <td className="table-td text-xs text-[#6B7280] max-w-xs truncate">{m.reference_note || '—'}</td>
                            <td className="table-td text-right tabular-nums text-xs text-[#9CA3AF]">
                              {new Date(m.created_at).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' })}
                            </td>
                          </CascadeRow>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </motion.div>
              )
            )}
          </div>
        )}

        {/* Adjust Stock Drawer */}
        <Drawer
          open={adjustOpen}
          onClose={() => setAdjustOpen(false)}
          title="Manual Stock Adjustment"
          subtitle="Updates stock_levels and records an immutable audit movement"
        >
          <div className="space-y-4">
            <div>
              <label className="label">Product *</label>
              <select value={adjustForm.product_id} onChange={(e) => setAdjustForm((p) => ({ ...p, product_id: e.target.value }))} className="input">
                <option value="">Select product…</option>
                {products.map((p) => (
                  <option key={p.product_id} value={p.product_id}>
                    {p.sku_code} — {p.product_name} ({p.brand_name}) · On hand: {p.quantity_on_hand}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="label">Adjustment Type *</label>
              <select value={adjustForm.movement_type} onChange={(e) => setAdjustForm((p) => ({ ...p, movement_type: e.target.value }))} className="input">
                <option value="ADJUSTMENT_IN">Adjustment In (Audit surplus / restock)</option>
                <option value="ADJUSTMENT_OUT">Adjustment Out (Damaged / write-off)</option>
                <option value="RETURN_IN">Return In (Customer return)</option>
              </select>
            </div>
            <div>
              <label className="label">Quantity *</label>
              <input type="number" min="1" value={adjustForm.quantity} onChange={(e) => setAdjustForm((p) => ({ ...p, quantity: e.target.value }))} placeholder="Enter positive quantity" className="input tabular-nums" />
            </div>
            <div>
              <label className="label">Reference / Reason</label>
              <input value={adjustForm.reference_note} onChange={(e) => setAdjustForm((p) => ({ ...p, reference_note: e.target.value }))} placeholder="e.g. Cycle count correction in ZONE-A" className="input" />
            </div>

            {selectedProduct && qtyNum > 0 && projectedQty !== null && (
              <div className={`px-3.5 py-2.5 rounded-xl border text-xs flex items-center justify-between ${
                projectedQty < 0
                  ? 'bg-[#FFF7ED] border-[#FED7AA] text-[#C2410C]'
                  : 'bg-[#ECFDF5] border-[#A7F3D0] text-[#065F46]'
              }`}>
                <span>Projected Stock Level</span>
                <span className="tabular-nums font-bold">
                  {selectedProduct.quantity_on_hand} → {projectedQty}
                </span>
              </div>
            )}

            <div className="pt-4 flex gap-3 border-t border-[#E8E5DE]">
              <button onClick={handleAdjust} disabled={saving} className="btn-primary flex-1 justify-center">
                {saving ? 'Recording…' : 'Record Adjustment'}
              </button>
              <button onClick={() => setAdjustOpen(false)} className="btn-secondary">Cancel</button>
            </div>
          </div>
        </Drawer>
      </div>
    </PageTransition>
  );
}

export default function StockPage() {
  return (
    <Suspense fallback={<LoadingSpinner />}>
      <StockContent />
    </Suspense>
  );
}
