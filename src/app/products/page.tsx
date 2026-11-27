'use client';
import { Suspense, useCallback, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { motion } from 'framer-motion';
import { Plus, Search, Pencil, Trash2, Package, FolderPlus } from 'lucide-react';
import { PageHeader, LoadingSpinner, ErrorBanner, EmptyState } from '@/components/UI';
import { StockStatusBadge, ProductStatusBadge } from '@/components/Badge';
import { showToast } from '@/components/Toast';
import {
  CascadeRow,
  CollapsibleFilterPanel,
  FilterToggleButton,
  PageTransition,
  StockHealthMeter,
} from '@/components/MotionPrimitives';
import Drawer from '@/components/Drawer';
import ConfirmModal from '@/components/ConfirmModal';
import type { ProductInventorySummary, Category, SupplierPurchaseSummary } from '@/types';

function fmt(n: number) { return new Intl.NumberFormat('en-IN').format(Number(n) || 0); }
function fmtCur(n: number) {
  return new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(Number(n) || 0);
}

const ZONES = ['ZONE-A', 'ZONE-B', 'ZONE-C', 'ZONE-D'];

interface FormState {
  sku_code: string; product_name: string; brand_name: string; category_id: string;
  primary_supplier_id: string; image_url: string;
  unit_price: string; cost_price: string; reorder_level: string;
  status: string; warehouse_zone: string; initial_qty: string;
}

const emptyForm: FormState = {
  sku_code: '', product_name: '', brand_name: '', category_id: '',
  primary_supplier_id: '', image_url: '',
  unit_price: '', cost_price: '', reorder_level: '10',
  status: 'ACTIVE', warehouse_zone: 'ZONE-A', initial_qty: '0',
};

function ProductsContent() {
  const searchParams = useSearchParams();
  const [products, setProducts] = useState<ProductInventorySummary[]>([]);
  const [allBrands, setAllBrands] = useState<string[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [suppliers, setSuppliers] = useState<SupplierPurchaseSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [search, setSearch] = useState(() => searchParams.get('search') || '');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [brandFilter, setBrandFilter] = useState('');
  const [supplierFilter, setSupplierFilter] = useState('');
  const [zoneFilter, setZoneFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [stockFilter, setStockFilter] = useState('');
  const [sortBy, setSortBy] = useState('newest');
  const [filtersOpen, setFiltersOpen] = useState(false);

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [editing, setEditing] = useState<ProductInventorySummary | null>(null);
  const [form, setForm] = useState<FormState>(emptyForm);
  const [formErrors, setFormErrors] = useState<Partial<FormState>>({});
  const [saving, setSaving] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState<ProductInventorySummary | null>(null);
  const [deleting, setDeleting] = useState(false);

  const [catModalOpen, setCatModalOpen] = useState(false);
  const [newCatName, setNewCatName] = useState('');
  const [newCatDesc, setNewCatDesc] = useState('');
  const [savingCat, setSavingCat] = useState(false);

  const fetchProducts = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (search) params.set('search', search);
      if (categoryFilter) params.set('category', categoryFilter);
      if (brandFilter) params.set('brand', brandFilter);
      if (supplierFilter) params.set('supplier', supplierFilter);
      if (zoneFilter) params.set('zone', zoneFilter);
      if (statusFilter) params.set('status', statusFilter);
      if (stockFilter) params.set('stock_status', stockFilter);
      if (sortBy) params.set('sort', sortBy);
      const r = await fetch(`/api/products?${params}`);
      const d = await r.json();
      if (d.error) setError(d.error);
      else {
        setError('');
        const rows: ProductInventorySummary[] = d.data || [];
        setProducts(rows);
        if (!search && !categoryFilter && !brandFilter && !supplierFilter && !zoneFilter && !statusFilter && !stockFilter) {
          setAllBrands(Array.from(new Set(rows.map((p) => p.brand_name).filter(Boolean))).sort());
        }
      }
    } catch (e: unknown) {
      setError((e as Error).message);
    } finally {
      setLoading(false);
    }
  }, [search, categoryFilter, brandFilter, supplierFilter, zoneFilter, statusFilter, stockFilter, sortBy]);

  const fetchRefs = useCallback(async () => {
    try {
      const [cRes, sRes] = await Promise.all([fetch('/api/categories'), fetch('/api/suppliers')]);
      const [cData, sData] = await Promise.all([cRes.json(), sRes.json()]);
      setCategories(cData.data || []);
      setSuppliers(sData.data || []);
    } catch {}
  }, []);

  useEffect(() => { fetchProducts(); }, [fetchProducts]);
  useEffect(() => { fetchRefs(); }, [fetchRefs]);

  useEffect(() => {
    if (searchParams.get('new') === '1') {
      setEditing(null);
      setForm(emptyForm);
      setFormErrors({});
      setDrawerOpen(true);
    }
    const qSearch = searchParams.get('search');
    if (qSearch !== null) setSearch(qSearch);
  }, [searchParams]);

  const openCreate = () => { setEditing(null); setForm(emptyForm); setFormErrors({}); setDrawerOpen(true); };
  const openEdit = (p: ProductInventorySummary) => {
    setEditing(p);
    setForm({
      sku_code: p.sku_code,
      product_name: p.product_name,
      brand_name: p.brand_name || '',
      category_id: String(p.category_id ?? ''),
      primary_supplier_id: p.primary_supplier_id ? String(p.primary_supplier_id) : '',
      image_url: p.image_url || '',
      unit_price: String(p.unit_price),
      cost_price: String(p.cost_price),
      reorder_level: String(p.reorder_level),
      status: p.status,
      warehouse_zone: p.warehouse_zone,
      initial_qty: String(p.quantity_on_hand),
    });
    setFormErrors({});
    setDrawerOpen(true);
  };

  const validate = () => {
    const errors: Partial<FormState> = {};
    if (!form.sku_code.trim()) errors.sku_code = 'SKU code is required';
    if (!form.product_name.trim()) errors.product_name = 'Product name is required';
    if (!form.brand_name.trim()) errors.brand_name = 'Company / Brand name is required';
    if (!form.category_id) errors.category_id = 'Select a category';
    if (form.unit_price === '' || Number(form.unit_price) < 0) errors.unit_price = 'Must be ≥ 0';
    if (form.cost_price === '' || Number(form.cost_price) < 0) errors.cost_price = 'Must be ≥ 0';
    if (Number(form.reorder_level) < 0) errors.reorder_level = 'Must be ≥ 0';
    if (!editing && Number(form.initial_qty) < 0) errors.initial_qty = 'Must be ≥ 0';
    setFormErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleSave = async () => {
    if (!validate()) return;
    setSaving(true);
    try {
      const payload = {
        ...form,
        category_id: Number(form.category_id),
        primary_supplier_id: form.primary_supplier_id ? Number(form.primary_supplier_id) : null,
        unit_price: Number(form.unit_price),
        cost_price: Number(form.cost_price),
        reorder_level: Number(form.reorder_level),
        initial_qty: Number(form.initial_qty || 0),
      };
      const url = editing ? `/api/products/${editing.product_id}` : '/api/products';
      const method = editing ? 'PUT' : 'POST';
      const r = await fetch(url, { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) });
      const d = await r.json();
      if (!r.ok) throw new Error(d.error);
      showToast(editing ? 'Product updated successfully' : 'Product added to catalog', 'success');
      setDrawerOpen(false);
      fetchProducts();
    } catch (e: unknown) {
      showToast((e as Error).message, 'error');
    } finally {
      setSaving(false);
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      const r = await fetch(`/api/products/${deleteTarget.product_id}`, { method: 'DELETE' });
      const d = await r.json();
      if (!r.ok) throw new Error(d.error);
      showToast(`Deleted "${deleteTarget.product_name}"`, 'success');
      setDeleteTarget(null);
      fetchProducts();
    } catch (e: unknown) {
      showToast((e as Error).message, 'error');
    } finally {
      setDeleting(false);
    }
  };

  const handleAddCategory = async () => {
    if (!newCatName.trim()) { showToast('Category name is required', 'error'); return; }
    setSavingCat(true);
    try {
      const r = await fetch('/api/categories', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ category_name: newCatName, description: newCatDesc }),
      });
      const d = await r.json();
      if (!r.ok) throw new Error(d.error);
      showToast(`Category "${newCatName}" added`, 'success');
      await fetchRefs();
      if (d.data?.category_id) setForm((prev) => ({ ...prev, category_id: String(d.data.category_id) }));
      setCatModalOpen(false);
      setNewCatName('');
      setNewCatDesc('');
    } catch (e: unknown) {
      showToast((e as Error).message, 'error');
    } finally {
      setSavingCat(false);
    }
  };

  const f = (k: keyof FormState) => ({
    value: form[k],
    onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
      setForm((prev) => ({ ...prev, [k]: e.target.value }));
      if (formErrors[k]) setFormErrors((prev) => ({ ...prev, [k]: undefined }));
    },
    className: `input ${formErrors[k] ? 'input-error' : ''}`,
  });

  const activeFilterCount = [
    categoryFilter, brandFilter, supplierFilter, zoneFilter, statusFilter, stockFilter,
    sortBy !== 'newest' ? sortBy : '',
  ].filter(Boolean).length;
  const hasFilters = Boolean(search || activeFilterCount > 0);
  const totalRetailVal = useMemo(() => products.reduce((s, p) => s + (Number(p.stock_value_retail) || 0), 0), [products]);
  const totalUnits = useMemo(() => products.reduce((s, p) => s + (Number(p.quantity_on_hand) || 0), 0), [products]);

  return (
    <PageTransition>
      <div className="min-h-screen bg-[#F8F7F4]">
        <PageHeader
          title="Products Catalog"
          subtitle={`${products.length} SKUs · ${fmt(totalUnits)} units · ${fmtCur(totalRetailVal)} retail value`}
          actions={
            <div className="flex items-center gap-2">
              <button onClick={() => setCatModalOpen(true)} className="btn-secondary">
                <FolderPlus size={15} /> Add Category
              </button>
              <button onClick={openCreate} className="btn-primary">
                <Plus size={15} /> Add Product
              </button>
            </div>
          }
        />

        {/* Search Bar + Collapsible Filters */}
        <div className="px-6 lg:px-8 py-4 border-b border-[#E8E5DE] bg-white">
          <div className="flex items-center gap-3 flex-wrap">
            <div className="relative flex-1 min-w-48 max-w-sm">
              <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#9CA3AF]" />
              <input
                type="text" placeholder="Search name, brand, SKU, supplier…"
                value={search} onChange={(e) => setSearch(e.target.value)}
                className="input pl-9 h-9 text-sm"
              />
            </div>
            <FilterToggleButton
              open={filtersOpen}
              onClick={() => setFiltersOpen((o) => !o)}
              activeCount={activeFilterCount}
            />
            {hasFilters && (
              <button
                type="button"
                onClick={() => {
                  setSearch(''); setCategoryFilter(''); setBrandFilter('');
                  setSupplierFilter(''); setZoneFilter(''); setStatusFilter('');
                  setStockFilter(''); setSortBy('newest');
                }}
                className="text-xs font-medium text-[#6B7280] hover:text-[#111827] px-2.5 py-1.5 rounded-lg hover:bg-[#F1EFEA]"
              >
                Reset all
              </button>
            )}
            <span className="text-xs text-[#9CA3AF] tabular-nums ml-auto">
              Showing {products.length} {products.length === 1 ? 'product' : 'products'}
            </span>
          </div>

          <CollapsibleFilterPanel open={filtersOpen}>
            <select value={categoryFilter} onChange={(e) => setCategoryFilter(e.target.value)} className="input h-9 w-40 text-sm">
              <option value="">All Categories</option>
              {categories.map((c) => <option key={c.category_id} value={c.category_id}>{c.category_name}</option>)}
            </select>
            <select value={brandFilter} onChange={(e) => setBrandFilter(e.target.value)} className="input h-9 w-40 text-sm">
              <option value="">All Brands</option>
              {allBrands.map((b) => <option key={b} value={b}>{b}</option>)}
            </select>
            <select value={supplierFilter} onChange={(e) => setSupplierFilter(e.target.value)} className="input h-9 w-44 text-sm">
              <option value="">All Suppliers</option>
              {suppliers.map((s) => <option key={s.supplier_id} value={s.supplier_id}>{s.supplier_name}</option>)}
            </select>
            <select value={stockFilter} onChange={(e) => setStockFilter(e.target.value)} className="input h-9 w-36 text-sm">
              <option value="">All Stock</option>
              <option value="IN_STOCK">In Stock</option>
              <option value="LOW_STOCK">Low Stock</option>
              <option value="OUT_OF_STOCK">Out of Stock</option>
            </select>
            <select value={zoneFilter} onChange={(e) => setZoneFilter(e.target.value)} className="input h-9 w-32 text-sm">
              <option value="">All Zones</option>
              {ZONES.map((z) => <option key={z} value={z}>{z}</option>)}
            </select>
            <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="input h-9 w-36 text-sm">
              <option value="">All Statuses</option>
              <option value="ACTIVE">Active</option>
              <option value="DISCONTINUED">Discontinued</option>
            </select>
            <select value={sortBy} onChange={(e) => setSortBy(e.target.value)} className="input h-9 w-60 text-sm font-medium">
              <option value="newest">Order: Newest First</option>
              <optgroup label="Ascending Order (↑)">
                <option value="id_asc">ID: Ascending (1 → N)</option>
                <option value="name_asc">Name: A → Z (Ascending)</option>
                <option value="sku_asc">SKU Code: A → Z (Ascending)</option>
                <option value="brand_asc">Brand: A → Z (Ascending)</option>
                <option value="stock_asc">Stock Qty: Low → High (Asc)</option>
                <option value="price_asc">Unit Price: Low → High (Asc)</option>
                <option value="cost_asc">Cost Price: Low → High (Asc)</option>
                <option value="value_asc">Stock Value: Low → High (Asc)</option>
                <option value="margin_asc">Margin %: Low → High (Asc)</option>
              </optgroup>
              <optgroup label="Descending Order (↓)">
                <option value="name_desc">Name: Z → A (Descending)</option>
                <option value="stock_desc">Stock Qty: High → Low (Desc)</option>
                <option value="price_desc">Unit Price: High → Low (Desc)</option>
                <option value="margin_desc">Margin %: High → Low (Desc)</option>
              </optgroup>
            </select>
          </CollapsibleFilterPanel>
        </div>

        {error && <ErrorBanner message={error} />}
        {loading && <LoadingSpinner />}

        {!loading && !error && (
          <div className="p-6 lg:p-8">
            {products.length === 0 ? (
              <EmptyState
                title="No products found"
                subtitle="Try adjusting your search or filters, or create a new SKU"
                icon={<Package size={40} />}
                action={<button onClick={openCreate} className="btn-primary"><Plus size={14} /> Add Product</button>}
              />
            ) : (
              <motion.div
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                className="card overflow-hidden"
              >
                <div className="overflow-x-auto">
                  <table className="w-full">
                    <thead>
                      <tr className="bg-[#F8F7F4]">
                        <th className="table-th w-12 text-center">#</th>
                        <th className="table-th">Product & Brand</th>
                        <th className="table-th">Category & Supplier</th>
                        <th className="table-th text-right">Cost</th>
                        <th className="table-th text-right">Price</th>
                        <th className="table-th text-right">Margin</th>
                        <th className="table-th text-right">Stock Health</th>
                        <th className="table-th text-right">Stock Value</th>
                        <th className="table-th">Status</th>
                        <th className="table-th">Availability</th>
                        <th className="table-th text-right">Zone</th>
                        <th className="table-th" />
                      </tr>
                    </thead>
                    <tbody key={`${search}-${categoryFilter}-${brandFilter}-${supplierFilter}-${zoneFilter}-${statusFilter}-${stockFilter}-${sortBy}-${products.length}`}>
                      {products.map((p, idx) => (
                        <CascadeRow key={p.product_id} index={idx} className="table-row group">
                          <td className="table-td text-center font-mono text-xs text-[#9CA3AF] tabular-nums w-12">
                            {idx + 1}
                          </td>
                          <td className="table-td">
                            <div className="flex items-center gap-3">
                              <div className="w-10 h-8 rounded-md bg-[#F8F7F4] border border-[#E8E5DE] overflow-hidden shrink-0 flex items-center justify-center">
                                {p.image_url ? (
                                  // eslint-disable-next-line @next/next/no-img-element
                                  <img src={p.image_url} alt={p.product_name} className="w-full h-full object-cover" />
                                ) : (
                                  <Package size={14} className="text-[#9CA3AF]" />
                                )}
                              </div>
                              <div>
                                <div className="font-medium text-[#111827]">{p.product_name}</div>
                                <div className="text-xs text-[#6B7280] flex items-center gap-1.5">
                                  <span className="font-semibold text-[#0F5132]">{p.brand_name || 'Generic'}</span>
                                  <span className="text-[#D4D0C8]">·</span>
                                  <span className="font-mono text-[#9CA3AF]">{p.sku_code}</span>
                                </div>
                              </div>
                            </div>
                          </td>
                          <td className="table-td">
                            <div className="text-xs font-medium text-[#374151]">{p.category_name}</div>
                            <div className="text-[11px] text-[#9CA3AF] truncate max-w-[160px]">
                              {p.primary_supplier_name || 'No primary supplier'}
                            </div>
                          </td>
                          <td className="table-td text-right tabular-nums text-sm">{fmtCur(p.cost_price)}</td>
                          <td className="table-td text-right tabular-nums text-sm">{fmtCur(p.unit_price)}</td>
                          <td className="table-td text-right">
                            <span className="tabular-nums text-sm font-medium text-[#065F46]">{p.margin_pct}%</span>
                          </td>
                          <td className="table-td text-right">
                            <span className={`tabular-nums text-sm font-semibold ${p.quantity_on_hand <= p.reorder_level ? 'text-[#C2410C]' : 'text-[#111827]'}`}>
                              {fmt(p.quantity_on_hand)}
                            </span>
                            <div className="text-[11px] text-[#9CA3AF]">min {p.reorder_level}</div>
                            <StockHealthMeter onHand={Number(p.quantity_on_hand)} reorderLevel={Number(p.reorder_level)} />
                          </td>
                          <td className="table-td text-right tabular-nums text-sm">{fmtCur(p.stock_value_retail)}</td>
                          <td className="table-td"><ProductStatusBadge status={p.status} /></td>
                          <td className="table-td"><StockStatusBadge status={p.stock_status} /></td>
                          <td className="table-td text-right">
                            <span className="font-mono text-xs bg-[#F1EFEA] px-2 py-0.5 rounded text-[#6B7280]">{p.warehouse_zone}</span>
                          </td>
                          <td className="table-td">
                            <div className="flex items-center gap-1 justify-end">
                              <button onClick={() => openEdit(p)} className="p-1.5 rounded-lg hover:bg-[#F1EFEA] text-[#6B7280] hover:text-[#111827] transition-colors" title="Edit product">
                                <Pencil size={14} />
                              </button>
                              <button onClick={() => setDeleteTarget(p)} className="p-1.5 rounded-lg hover:bg-[#FFEDD5] text-[#6B7280] hover:text-[#C2410C] transition-colors" title="Delete product">
                                <Trash2 size={14} />
                              </button>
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

        {/* Product Form Drawer */}
        <Drawer
          open={drawerOpen}
          onClose={() => setDrawerOpen(false)}
          title={editing ? 'Edit Product' : 'Add Product'}
          subtitle={editing ? `Editing ${editing.sku_code}` : 'Creates product record & initializes warehouse stock'}
        >
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="label">SKU Code *</label>
                <input {...f('sku_code')} placeholder="e.g. EL-005" />
                {formErrors.sku_code && <p className="text-xs text-[#C2410C] mt-1">{formErrors.sku_code}</p>}
              </div>
              <div>
                <label className="label">Status</label>
                <select {...f('status')}>
                  <option value="ACTIVE">Active</option>
                  <option value="DISCONTINUED">Discontinued</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="label">Product Name *</label>
                <input {...f('product_name')} placeholder="Enter product name" />
                {formErrors.product_name && <p className="text-xs text-[#C2410C] mt-1">{formErrors.product_name}</p>}
              </div>
              <div>
                <label className="label">Company / Brand Name *</label>
                <input {...f('brand_name')} placeholder="e.g. Logitech, Bosch, 3M" />
                {formErrors.brand_name && <p className="text-xs text-[#C2410C] mt-1">{formErrors.brand_name}</p>}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="label mb-0">Category *</label>
                  <button type="button" onClick={() => setCatModalOpen(true)} className="text-xs font-medium text-[#0F5132] hover:underline">
                    + New
                  </button>
                </div>
                <select {...f('category_id')}>
                  <option value="">Select category…</option>
                  {categories.map((c) => <option key={c.category_id} value={c.category_id}>{c.category_name}</option>)}
                </select>
                {formErrors.category_id && <p className="text-xs text-[#C2410C] mt-1">{formErrors.category_id}</p>}
              </div>

              <div>
                <label className="label">Primary Supplier</label>
                <select {...f('primary_supplier_id')}>
                  <option value="">Select supplier…</option>
                  {suppliers.map((s) => (
                    <option key={s.supplier_id} value={s.supplier_id}>{s.supplier_name}</option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="label">Product Image URL (Optional)</label>
              <input {...f('image_url')} placeholder="/images/products/el-001.svg or https://..." />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="label">Cost Price (₹)</label>
                <input type="number" min="0" step="0.01" {...f('cost_price')} placeholder="0.00" />
                {formErrors.cost_price && <p className="text-xs text-[#C2410C] mt-1">{formErrors.cost_price}</p>}
              </div>
              <div>
                <label className="label">Unit Selling Price (₹)</label>
                <input type="number" min="0" step="0.01" {...f('unit_price')} placeholder="0.00" />
                {formErrors.unit_price && <p className="text-xs text-[#C2410C] mt-1">{formErrors.unit_price}</p>}
              </div>
            </div>

            {form.unit_price && form.cost_price && Number(form.unit_price) > 0 && (
              <div className="px-3 py-2 rounded-lg bg-[#ECFDF5] border border-[#A7F3D0] text-sm text-[#065F46] flex items-center justify-between">
                <span>Estimated Unit Margin</span>
                <span className="tabular-nums font-semibold">
                  {fmtCur(Number(form.unit_price) - Number(form.cost_price))} ({((Number(form.unit_price) - Number(form.cost_price)) / Number(form.unit_price) * 100).toFixed(1)}%)
                </span>
              </div>
            )}

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="label">Reorder Level</label>
                <input type="number" min="0" {...f('reorder_level')} />
                {formErrors.reorder_level && <p className="text-xs text-[#C2410C] mt-1">{formErrors.reorder_level}</p>}
              </div>
              <div>
                <label className="label">Warehouse Zone</label>
                <select {...f('warehouse_zone')}>
                  {ZONES.map((z) => <option key={z} value={z}>{z}</option>)}
                </select>
              </div>
            </div>

            {!editing && (
              <div>
                <label className="label">Opening Stock Quantity</label>
                <input type="number" min="0" {...f('initial_qty')} placeholder="0" />
                {formErrors.initial_qty && <p className="text-xs text-[#C2410C] mt-1">{formErrors.initial_qty}</p>}
              </div>
            )}

            <div className="pt-4 flex gap-3 border-t border-[#E8E5DE]">
              <button onClick={handleSave} disabled={saving} className="btn-primary flex-1 justify-center">
                {saving ? 'Saving…' : editing ? 'Update Product' : 'Create Product'}
              </button>
              <button onClick={() => setDrawerOpen(false)} className="btn-secondary">Cancel</button>
            </div>
          </div>
        </Drawer>

        {/* New Category Drawer */}
        <Drawer open={catModalOpen} onClose={() => setCatModalOpen(false)} title="New Category" width="max-w-md">
          <div className="space-y-4">
            <div>
              <label className="label">Category Name *</label>
              <input value={newCatName} onChange={(e) => setNewCatName(e.target.value)} placeholder="e.g. Packaging Materials" className="input" />
            </div>
            <div>
              <label className="label">Description</label>
              <input value={newCatDesc} onChange={(e) => setNewCatDesc(e.target.value)} placeholder="Optional description" className="input" />
            </div>
            <div className="pt-4 flex gap-3 border-t border-[#E8E5DE]">
              <button onClick={handleAddCategory} disabled={savingCat} className="btn-primary flex-1 justify-center">
                {savingCat ? 'Saving…' : 'Create Category'}
              </button>
              <button onClick={() => setCatModalOpen(false)} className="btn-secondary">Cancel</button>
            </div>
          </div>
        </Drawer>

        <ConfirmModal
          open={Boolean(deleteTarget)}
          onClose={() => setDeleteTarget(null)}
          onConfirm={confirmDelete}
          loading={deleting}
          title="Delete Product"
          description={`Are you sure you want to delete "${deleteTarget?.product_name}" (${deleteTarget?.sku_code})? Products referenced by past orders cannot be deleted.`}
          confirmLabel="Delete Product"
        />
      </div>
    </PageTransition>
  );
}

export default function ProductsPage() {
  return (
    <Suspense fallback={<LoadingSpinner />}>
      <ProductsContent />
    </Suspense>
  );
}
