'use client';
import { Suspense, useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { motion } from 'framer-motion';
import {
  Plus, Search, Pencil, Trash2, Truck, Mail, Phone, MapPin,
  CheckCircle2, XCircle, Calendar, PackageCheck,
} from 'lucide-react';
import { PageHeader, LoadingSpinner, ErrorBanner, EmptyState } from '@/components/UI';
import { Badge } from '@/components/Badge';
import { showToast } from '@/components/Toast';
import {
  CollapsibleFilterPanel,
  FilterToggleButton,
  PageTransition,
} from '@/components/MotionPrimitives';
import Drawer from '@/components/Drawer';
import ConfirmModal from '@/components/ConfirmModal';
import type { SupplierPurchaseSummary } from '@/types';

function fmtCur(n: number) {
  return new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(Number(n) || 0);
}
function fmt(n: number) { return new Intl.NumberFormat('en-IN').format(Number(n) || 0); }

function fmtDate(d: string | null | undefined, fallback: string) {
  if (!d) return fallback;
  const clean = String(d).slice(0, 10);
  const parsed = new Date(`${clean}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return clean;
  return parsed.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
}

interface FormState {
  supplier_name: string; contact_person: string; phone: string;
  email: string; city: string; is_active: boolean;
}
const emptyForm: FormState = {
  supplier_name: '', contact_person: '', phone: '', email: '', city: '', is_active: true,
};

function SuppliersContent() {
  const searchParams = useSearchParams();
  const [suppliers, setSuppliers] = useState<SupplierPurchaseSummary[]>([]);
  const [cities, setCities] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [search, setSearch] = useState('');
  const [activeFilter, setActiveFilter] = useState('');
  const [cityFilter, setCityFilter] = useState('');
  const [deliveryFilter, setDeliveryFilter] = useState('');
  const [sortBy, setSortBy] = useState('name_asc');
  const [filtersOpen, setFiltersOpen] = useState(false);

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [editing, setEditing] = useState<SupplierPurchaseSummary | null>(null);
  const [form, setForm] = useState<FormState>(emptyForm);
  const [formErrors, setFormErrors] = useState<Partial<Record<keyof FormState, string>>>({});
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<SupplierPurchaseSummary | null>(null);
  const [deleting, setDeleting] = useState(false);

  const fetchSuppliers = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (search) params.set('search', search);
      if (activeFilter !== '') params.set('active', activeFilter);
      if (cityFilter) params.set('city', cityFilter);
      if (deliveryFilter) params.set('delivery_status', deliveryFilter);
      if (sortBy) params.set('sort', sortBy);
      const r = await fetch(`/api/suppliers?${params}`);
      const d = await r.json();
      if (d.error) setError(d.error);
      else {
        setError('');
        const rows: SupplierPurchaseSummary[] = d.data || [];
        setSuppliers(rows);
        if (!search && activeFilter === '' && !cityFilter && !deliveryFilter) {
          setCities(Array.from(new Set(rows.map((s) => s.city).filter((c): c is string => Boolean(c)))).sort());
        }
      }
    } catch (e: unknown) { setError((e as Error).message); }
    finally { setLoading(false); }
  }, [search, activeFilter, cityFilter, deliveryFilter, sortBy]);

  useEffect(() => { fetchSuppliers(); }, [fetchSuppliers]);

  useEffect(() => {
    if (searchParams.get('new') === '1') {
      setEditing(null);
      setForm(emptyForm);
      setFormErrors({});
      setDrawerOpen(true);
    }
  }, [searchParams]);

  const openCreate = () => { setEditing(null); setForm(emptyForm); setFormErrors({}); setDrawerOpen(true); };
  const openEdit = (s: SupplierPurchaseSummary) => {
    setEditing(s);
    setForm({
      supplier_name: s.supplier_name,
      contact_person: s.contact_person || '',
      phone: s.phone || '',
      email: s.email || '',
      city: s.city || '',
      is_active: Boolean(s.is_active),
    });
    setFormErrors({});
    setDrawerOpen(true);
  };

  const validate = () => {
    const errors: Partial<Record<keyof FormState, string>> = {};
    if (!form.supplier_name.trim()) errors.supplier_name = 'Supplier name is required';
    if (form.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email)) errors.email = 'Invalid email format';
    setFormErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleSave = async () => {
    if (!validate()) return;
    setSaving(true);
    try {
      const url = editing ? `/api/suppliers/${editing.supplier_id}` : '/api/suppliers';
      const method = editing ? 'PUT' : 'POST';
      const r = await fetch(url, {
        method, headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...form, is_active: form.is_active ? 1 : 0 }),
      });
      const d = await r.json();
      if (!r.ok) throw new Error(d.error);
      showToast(editing ? 'Supplier updated!' : 'Supplier added!', 'success');
      setDrawerOpen(false);
      fetchSuppliers();
    } catch (e: unknown) { showToast((e as Error).message, 'error'); }
    finally { setSaving(false); }
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      const r = await fetch(`/api/suppliers/${deleteTarget.supplier_id}`, { method: 'DELETE' });
      const d = await r.json();
      if (!r.ok) throw new Error(d.error);
      showToast(`Deleted "${deleteTarget.supplier_name}"`, 'success');
      setDeleteTarget(null);
      fetchSuppliers();
    } catch (e: unknown) { showToast((e as Error).message, 'error'); }
    finally { setDeleting(false); }
  };

  const fld = (k: keyof FormState) => ({
    value: form[k] as string,
    onChange: (e: React.ChangeEvent<HTMLInputElement>) => {
      setForm((p) => ({ ...p, [k]: e.target.value }));
      if (formErrors[k]) setFormErrors((prev) => ({ ...prev, [k]: undefined }));
    },
    className: `input ${formErrors[k] ? 'input-error' : ''}`,
  });

  const activeFilterCount = [
    activeFilter !== '' ? activeFilter : '',
    cityFilter,
    deliveryFilter,
    sortBy !== 'name_asc' ? sortBy : '',
  ].filter(Boolean).length;
  const hasFilters = Boolean(search || activeFilterCount > 0);

  return (
    <PageTransition>
      <div className="min-h-screen bg-[#F8F7F4]">
        <PageHeader
          title="Suppliers Directory"
          subtitle={`${suppliers.length} registered vendors · Order & delivery schedule tracking`}
          actions={<button onClick={openCreate} className="btn-primary"><Plus size={15} /> Add Supplier</button>}
        />

        {/* Search Bar + Collapsible Filters */}
        <div className="px-6 lg:px-8 py-4 border-b border-[#E8E5DE] bg-white">
          <div className="flex items-center gap-3 flex-wrap">
            <div className="relative flex-1 min-w-48 max-w-sm">
              <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#9CA3AF]" />
              <input type="text" placeholder="Search company, city, contact…" value={search} onChange={(e) => setSearch(e.target.value)} className="input pl-9 h-9 text-sm" />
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
                  setSearch(''); setActiveFilter(''); setCityFilter(''); setDeliveryFilter(''); setSortBy('name_asc');
                }}
                className="text-xs font-medium text-[#6B7280] hover:text-[#111827] px-2.5 py-1.5 rounded-lg hover:bg-[#F1EFEA]"
              >
                Reset all
              </button>
            )}
            <span className="text-xs text-[#9CA3AF] tabular-nums ml-auto">
              Showing {suppliers.length} {suppliers.length === 1 ? 'supplier' : 'suppliers'}
            </span>
          </div>

          <CollapsibleFilterPanel open={filtersOpen}>
            <select value={activeFilter} onChange={(e) => setActiveFilter(e.target.value)} className="input h-9 w-36 text-sm">
              <option value="">All Statuses</option>
              <option value="1">Active Only</option>
              <option value="0">Inactive Only</option>
            </select>
            <select value={cityFilter} onChange={(e) => setCityFilter(e.target.value)} className="input h-9 w-36 text-sm">
              <option value="">All Cities</option>
              {cities.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
            <select value={deliveryFilter} onChange={(e) => setDeliveryFilter(e.target.value)} className="input h-9 w-44 text-sm">
              <option value="">All Delivery States</option>
              <option value="pending">Pending Delivery</option>
              <option value="settled">All POs Settled</option>
              <option value="none">No Orders Yet</option>
            </select>
            <select value={sortBy} onChange={(e) => setSortBy(e.target.value)} className="input h-9 w-64 text-sm font-medium">
              <optgroup label="Ascending Order (↑)">
                <option value="name_asc">Name: A → Z (Ascending)</option>
                <option value="id_asc">ID: Ascending (1 → N)</option>
                <option value="city_asc">City: A → Z (Ascending)</option>
                <option value="delivery_asc">Delivery Date: Ascending</option>
                <option value="order_date_asc">Order Date: Oldest → Newest (Asc)</option>
                <option value="spend_asc">Total Spend: Low → High (Asc)</option>
                <option value="orders_asc">Total Orders: Low → High (Asc)</option>
              </optgroup>
              <optgroup label="Descending Order (↓)">
                <option value="name_desc">Name: Z → A (Descending)</option>
                <option value="order_date_desc">Order Date: Latest First (Desc)</option>
                <option value="spend_desc">Total Spend: High → Low (Desc)</option>
                <option value="orders_desc">Total Orders: High → Low (Desc)</option>
                <option value="pending_desc">Pending Orders First (Desc)</option>
              </optgroup>
            </select>
          </CollapsibleFilterPanel>
        </div>

        {error && <ErrorBanner message={error} />}
        {loading && <LoadingSpinner />}

        {!loading && !error && (
          <div className="p-6 lg:p-8">
            {suppliers.length === 0 ? (
              <EmptyState
                title="No suppliers found"
                subtitle="Adjust filters or add a supplier to begin creating purchase orders"
                icon={<Truck size={40} />}
                action={<button onClick={openCreate} className="btn-primary"><Plus size={14} /> Add Supplier</button>}
              />
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                {suppliers.map((s, idx) => {
                  const hasOrder = Boolean(s.last_order_date);
                  const isExpectedOnly = !s.last_delivered_date && Boolean(s.next_expected_delivery);
                  const deliveryText = !hasOrder
                    ? 'No orders yet'
                    : s.last_delivery_date
                    ? fmtDate(s.last_delivery_date, 'Pending delivery')
                    : 'Pending delivery';

                  return (
                    <motion.div
                      key={`${s.supplier_id}-${sortBy}`}
                      initial={{ opacity: 0, y: -10 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.22, delay: Math.min(idx * 0.03, 0.3), ease: [0.22, 1, 0.36, 1] }}
                      whileHover={{ y: -2 }}
                      className="card p-5 hover:shadow-card-hover transition-shadow duration-200 flex flex-col justify-between"
                    >
                      <div>
                        <div className="flex items-start justify-between mb-3 gap-2">
                          <div className="flex items-center gap-3 min-w-0">
                            <div className={`relative w-10 h-10 rounded-xl flex items-center justify-center font-bold text-base shrink-0 ${s.is_active ? 'bg-[#D1FAE5] text-[#065F46]' : 'bg-[#F3F4F6] text-[#9CA3AF]'}`}>
                              {s.supplier_name[0]}
                            </div>
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5">
                                <span className="font-mono text-[11px] font-semibold text-[#6B7280] bg-[#F1EFEA] px-1.5 py-0.5 rounded tabular-nums shrink-0">
                                  #{String(idx + 1).padStart(2, '0')}
                                </span>
                                <div className="font-semibold text-[#111827] text-sm truncate">{s.supplier_name}</div>
                              </div>
                              {s.contact_person && <div className="text-xs text-[#6B7280] truncate mt-0.5">{s.contact_person}</div>}
                            </div>
                          </div>
                          <Badge label={s.is_active ? 'Active' : 'Inactive'} variant={s.is_active ? 'emerald' : 'gray'} dot />
                        </div>

                        <div className="space-y-1.5 text-xs text-[#6B7280] mb-3">
                          {s.city && (
                            <div className="flex items-center gap-2"><MapPin size={12} className="shrink-0 text-[#9CA3AF]" /> <span>{s.city}</span></div>
                          )}
                          {s.phone && (
                            <div className="flex items-center gap-2 font-mono"><Phone size={12} className="shrink-0 text-[#9CA3AF]" /> <span>{s.phone}</span></div>
                          )}
                          {s.email && (
                            <div className="flex items-center gap-2 truncate"><Mail size={12} className="shrink-0 text-[#9CA3AF]" /> <span className="truncate">{s.email}</span></div>
                          )}
                        </div>
                      </div>

                      <div>
                        {/* Order Date & Delivery Date Strip */}
                        <div className="mb-3 px-3 py-2.5 rounded-lg bg-[#F8F7F4] border border-[#E8E5DE] grid grid-cols-2 gap-3">
                          <div>
                            <div className="flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wider text-[#6B7280]">
                              <Calendar size={11} className="text-[#9CA3AF]" /> Order Date
                            </div>
                            <div className={`text-xs font-medium tabular-nums mt-0.5 ${hasOrder ? 'text-[#111827]' : 'text-[#9CA3AF]'}`}>
                              {fmtDate(s.last_order_date, 'No orders yet')}
                            </div>
                          </div>
                          <div>
                            <div className="flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wider text-[#6B7280]">
                              <PackageCheck size={11} className={isExpectedOnly ? 'text-[#D97706]' : 'text-[#10B981]'} />
                              {isExpectedOnly ? 'Exp. Delivery' : 'Delivery Date'}
                            </div>
                            <div className={`text-xs font-medium tabular-nums mt-0.5 ${
                              !s.last_delivery_date
                                ? 'text-[#9CA3AF]'
                                : isExpectedOnly
                                ? 'text-[#92400E]'
                                : 'text-[#065F46]'
                            }`}>
                              {deliveryText}
                            </div>
                          </div>
                        </div>

                        <div className="pt-3 border-t border-[#E8E5DE] grid grid-cols-3 gap-2 text-center">
                          <div>
                            <div className="tabular-nums text-sm font-bold text-[#111827]">{fmt(s.total_orders)}</div>
                            <div className="text-[11px] text-[#9CA3AF]">Orders</div>
                          </div>
                          <div>
                            <div className="tabular-nums text-sm font-bold text-[#065F46]">{fmt(s.received_orders)}</div>
                            <div className="text-[11px] text-[#9CA3AF]">Received</div>
                          </div>
                          <div>
                            <div className="tabular-nums text-sm font-bold text-[#111827]">{fmtCur(s.total_spend)}</div>
                            <div className="text-[11px] text-[#9CA3AF]">Total Spend</div>
                          </div>
                        </div>

                        <div className="mt-3 pt-2 border-t border-[#F1EFEA] flex items-center justify-between">
                          <span className="text-[11px] text-[#9CA3AF] tabular-nums">
                            {s.pending_orders > 0 ? `${s.pending_orders} pending PO` : 'All POs settled'}
                          </span>
                          <div className="flex items-center gap-1">
                            <button onClick={() => openEdit(s)} className="p-1.5 rounded-lg hover:bg-[#F1EFEA] text-[#6B7280] hover:text-[#111827] transition-colors" title="Edit supplier">
                              <Pencil size={14} />
                            </button>
                            <button onClick={() => setDeleteTarget(s)} className="p-1.5 rounded-lg hover:bg-[#FFEDD5] text-[#6B7280] hover:text-[#C2410C] transition-colors" title="Delete supplier">
                              <Trash2 size={14} />
                            </button>
                          </div>
                        </div>
                      </div>
                    </motion.div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        <Drawer
          open={drawerOpen}
          onClose={() => setDrawerOpen(false)}
          title={editing ? 'Edit Supplier' : 'Add Supplier'}
          subtitle={editing ? `Vendor ID #${editing.supplier_id}` : 'Register a new procurement partner'}
        >
          <div className="space-y-4">
            {editing && (
              <div className="p-3.5 rounded-xl bg-[#F8F7F4] border border-[#E8E5DE] grid grid-cols-2 gap-3 text-xs">
                <div>
                  <span className="text-[#6B7280] block text-[10px] uppercase tracking-wider font-semibold">Latest Order Date</span>
                  <span className="font-medium tabular-nums text-[#111827] mt-0.5 block">
                    {fmtDate(editing.last_order_date, 'No orders yet')}
                  </span>
                </div>
                <div>
                  <span className="text-[#6B7280] block text-[10px] uppercase tracking-wider font-semibold">Latest / Exp. Delivery</span>
                  <span className="font-medium tabular-nums text-[#065F46] mt-0.5 block">
                    {editing.last_order_date
                      ? fmtDate(editing.last_delivery_date, 'Pending delivery')
                      : 'No orders yet'}
                  </span>
                </div>
              </div>
            )}

            <div>
              <label className="label">Supplier Name *</label>
              <input {...fld('supplier_name')} placeholder="Company name" />
              {formErrors.supplier_name && <p className="text-xs text-[#C2410C] mt-1">{formErrors.supplier_name}</p>}
            </div>
            <div>
              <label className="label">Contact Person</label>
              <input {...fld('contact_person')} placeholder="Full name" />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="label">Phone</label>
                <input {...fld('phone')} placeholder="10-digit mobile" />
              </div>
              <div>
                <label className="label">City</label>
                <input {...fld('city')} placeholder="Mumbai, Delhi…" />
              </div>
            </div>
            <div>
              <label className="label">Email</label>
              <input type="email" {...fld('email')} placeholder="contact@company.com" />
              {formErrors.email && <p className="text-xs text-[#C2410C] mt-1">{formErrors.email}</p>}
            </div>
            <div className="flex items-center gap-3 pt-1">
              <button
                type="button"
                onClick={() => setForm((p) => ({ ...p, is_active: !p.is_active }))}
                className={`w-10 h-5 rounded-full transition-colors ${form.is_active ? 'bg-[#10B981]' : 'bg-[#D1D5DB]'} relative`}
              >
                <span className={`absolute top-0.5 w-4 h-4 rounded-full bg-white shadow transition-transform ${form.is_active ? 'translate-x-5' : 'translate-x-0.5'}`} />
              </button>
              <label className="text-sm text-[#374151] cursor-pointer" onClick={() => setForm((p) => ({ ...p, is_active: !p.is_active }))}>
                {form.is_active ? (
                  <span className="flex items-center gap-1 text-[#065F46] font-medium"><CheckCircle2 size={14} /> Active supplier</span>
                ) : (
                  <span className="flex items-center gap-1 text-[#6B7280]"><XCircle size={14} /> Inactive</span>
                )}
              </label>
            </div>
            <div className="pt-4 flex gap-3 border-t border-[#E8E5DE]">
              <button onClick={handleSave} disabled={saving} className="btn-primary flex-1 justify-center">
                {saving ? 'Saving…' : editing ? 'Update Supplier' : 'Create Supplier'}
              </button>
              <button onClick={() => setDrawerOpen(false)} className="btn-secondary">Cancel</button>
            </div>
          </div>
        </Drawer>

        <ConfirmModal
          open={Boolean(deleteTarget)}
          onClose={() => setDeleteTarget(null)}
          onConfirm={confirmDelete}
          loading={deleting}
          title="Delete Supplier"
          description={`Are you sure you want to delete "${deleteTarget?.supplier_name}"? Suppliers with existing purchase orders cannot be deleted.`}
          confirmLabel="Delete Supplier"
        />
      </div>
    </PageTransition>
  );
}

export default function SuppliersPage() {
  return (
    <Suspense fallback={<LoadingSpinner />}>
      <SuppliersContent />
    </Suspense>
  );
}
