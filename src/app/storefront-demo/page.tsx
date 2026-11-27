'use client';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import {
  Store, Search, ShoppingBag, Plus, Minus, Trash2, CheckCircle2, ShieldCheck, Package, Building2,
} from 'lucide-react';
import { PageHeader, LoadingSpinner, ErrorBanner, EmptyState } from '@/components/UI';
import { StockStatusBadge } from '@/components/Badge';
import { showToast } from '@/components/Toast';
import {
  CollapsibleFilterPanel,
  FilterToggleButton,
  PageTransition,
} from '@/components/MotionPrimitives';
import OrderSuccessModal, { type PlacedOrderReceipt } from './OrderSuccessModal';
import type { Category, ProductInventorySummary } from '@/types';

function fmtCur(n: number) {
  return new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(Number(n) || 0);
}

interface CartEntry {
  product: ProductInventorySummary;
  quantity: number;
}

export default function StorefrontDemoPage() {
  const [products, setProducts] = useState<ProductInventorySummary[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('');
  const [selectedBrand, setSelectedBrand] = useState('');
  const [inStockOnly, setInStockOnly] = useState(false);
  const [sortBy, setSortBy] = useState<'featured' | 'price_asc' | 'price_desc' | 'stock_asc'>('featured');
  const [filtersOpen, setFiltersOpen] = useState(false);

  const [cart, setCart] = useState<Record<number, number>>({});
  const [fullName, setFullName] = useState('');
  const [deliveryAddress, setDeliveryAddress] = useState('');
  const [paymentStatus, setPaymentStatus] = useState<'PAID' | 'PENDING'>('PAID');
  const [submitting, setSubmitting] = useState(false);

  const [placedOrder, setPlacedOrder] = useState<PlacedOrderReceipt | null>(null);

  const loadCatalog = useCallback(async () => {
    setLoading(true);
    try {
      const [pRes, cRes] = await Promise.all([
        fetch('/api/products?status=ACTIVE'),
        fetch('/api/categories'),
      ]);
      const [pData, cData] = await Promise.all([pRes.json(), cRes.json()]);
      if (pData.error) setError(pData.error);
      else {
        setError('');
        setProducts(pData.data || []);
      }
      setCategories(cData.data || []);
    } catch (e: unknown) {
      setError((e as Error).message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadCatalog();
  }, [loadCatalog]);

  const brands = useMemo(() => {
    return Array.from(new Set(products.map((p) => p.brand_name).filter(Boolean))).sort();
  }, [products]);

  const filteredProducts = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = products.filter((p) => {
      if (selectedCategory && String(p.category_id) !== selectedCategory) return false;
      if (selectedBrand && p.brand_name !== selectedBrand) return false;
      if (inStockOnly && Number(p.available_qty) <= 0) return false;
      if (!q) return true;
      return (
        p.product_name.toLowerCase().includes(q) ||
        p.brand_name.toLowerCase().includes(q) ||
        p.sku_code.toLowerCase().includes(q) ||
        p.category_name.toLowerCase().includes(q)
      );
    });

    const sorted = [...list];
    if (sortBy === 'price_asc') sorted.sort((a, b) => Number(a.unit_price) - Number(b.unit_price));
    else if (sortBy === 'price_desc') sorted.sort((a, b) => Number(b.unit_price) - Number(a.unit_price));
    else if (sortBy === 'stock_asc') sorted.sort((a, b) => Number(a.available_qty) - Number(b.available_qty));
    return sorted;
  }, [products, search, selectedCategory, selectedBrand, inStockOnly, sortBy]);

  const cartEntries: CartEntry[] = useMemo(() => {
    return Object.entries(cart)
      .filter(([, qty]) => qty > 0)
      .map(([id, qty]) => {
        const product = products.find((p) => p.product_id === Number(id));
        return product ? { product, quantity: qty } : null;
      })
      .filter((e): e is CartEntry => Boolean(e));
  }, [cart, products]);

  const cartTotal = cartEntries.reduce(
    (sum, item) => sum + item.quantity * Number(item.product.unit_price),
    0
  );
  const totalItemsCount = cartEntries.reduce((sum, item) => sum + item.quantity, 0);

  const setQty = (product: ProductInventorySummary, nextQty: number) => {
    const avail = Number(product.available_qty);
    if (nextQty <= 0) {
      setCart((prev) => {
        const copy = { ...prev };
        delete copy[product.product_id];
        return copy;
      });
      return;
    }
    if (nextQty > avail) {
      showToast(`Only ${avail} units available for ${product.product_name}`, 'warning');
      setCart((prev) => ({ ...prev, [product.product_id]: Math.max(0, avail) }));
      return;
    }
    setCart((prev) => ({ ...prev, [product.product_id]: nextQty }));
  };

  const quickOrderNow = (product: ProductInventorySummary) => {
    if (Number(product.available_qty) <= 0) {
      showToast(`${product.product_name} is out of stock`, 'error');
      return;
    }
    const current = cart[product.product_id] || 0;
    setQty(product, current + 1);
  };

  const handleCheckout = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fullName.trim()) {
      showToast('Please enter your full name for delivery', 'error');
      return;
    }
    if (cartEntries.length === 0) {
      showToast('Add at least one product to your cart', 'error');
      return;
    }

    setSubmitting(true);
    const saleDate = new Date().toISOString().slice(0, 10);
    const noteText = deliveryAddress.trim()
      ? `Online Storefront · Ship to: ${deliveryAddress.trim()}`
      : 'Online Storefront Order';

    try {
      const res = await fetch('/api/sales', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          customer_name: fullName.trim(),
          sale_date: saleDate,
          payment_status: paymentStatus,
          notes: noteText,
          items: cartEntries.map((entry) => ({
            product_id: entry.product.product_id,
            quantity: entry.quantity,
            selling_price: Number(entry.product.unit_price),
          })),
        }),
      });
      const d = await res.json();
      if (!res.ok) throw new Error(d.error || 'Failed to place order');

      setPlacedOrder({
        sale_id: d.data.sale_id,
        customer_name: fullName.trim(),
        sale_date: saleDate,
        payment_status: paymentStatus,
        total_amount: cartTotal,
        items: cartEntries.map((entry) => ({
          sku_code: entry.product.sku_code,
          product_name: entry.product.product_name,
          quantity: entry.quantity,
          selling_price: Number(entry.product.unit_price),
        })),
      });

      setCart({});
      setFullName('');
      setDeliveryAddress('');
      await loadCatalog();
    } catch (err: unknown) {
      showToast((err as Error).message, 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <PageTransition>
      <div className="min-h-screen bg-[#F8F7F4]">
        <PageHeader
          title="Inventra Direct Store"
          subtitle="Shop verified products with live warehouse availability and instant dispatch"
          actions={
            <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-[#ECFDF5] border border-[#A7F3D0] text-xs font-medium text-[#065F46]">
              <Store size={14} />
              <span>Customer Storefront Simulation</span>
            </div>
          }
        />

        {/* Search Bar + Collapsible Filters */}
        <div className="px-6 lg:px-8 py-4 border-b border-[#E8E5DE] bg-white">
          <div className="flex items-center gap-3 flex-wrap">
            <div className="relative flex-1 min-w-52 max-w-sm">
              <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#9CA3AF]" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search products, brands, or SKUs…"
                className="input pl-9 h-9 text-sm"
              />
            </div>

            <FilterToggleButton
              open={filtersOpen}
              onClick={() => setFiltersOpen((o) => !o)}
              activeCount={[selectedCategory, selectedBrand, inStockOnly ? '1' : '', sortBy !== 'featured' ? sortBy : ''].filter(Boolean).length}
            />

            {(search || selectedCategory || selectedBrand || inStockOnly || sortBy !== 'featured') && (
              <button
                type="button"
                onClick={() => {
                  setSearch(''); setSelectedCategory(''); setSelectedBrand('');
                  setInStockOnly(false); setSortBy('featured');
                }}
                className="text-xs font-medium text-[#6B7280] hover:text-[#111827] px-2.5 py-1.5 rounded-lg hover:bg-[#F1EFEA]"
              >
                Reset all
              </button>
            )}

            <span className="text-xs text-[#9CA3AF] tabular-nums ml-auto">
              Showing {filteredProducts.length} of {products.length} products
            </span>
          </div>

          <CollapsibleFilterPanel open={filtersOpen}>
            <div className="w-full space-y-3">
              <div className="flex items-center gap-2.5 flex-wrap">
                <select
                  value={selectedBrand}
                  onChange={(e) => setSelectedBrand(e.target.value)}
                  className="input h-9 w-44 text-sm"
                >
                  <option value="">All Brands</option>
                  {brands.map((b) => (
                    <option key={b} value={b}>{b}</option>
                  ))}
                </select>

                <select
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
                  className="input h-9 w-48 text-sm font-medium"
                >
                  <option value="featured">Sort: Featured</option>
                  <option value="price_asc">Price: Low to High</option>
                  <option value="price_desc">Price: High to Low</option>
                  <option value="stock_asc">Stock: Low to High</option>
                </select>

                <label className="inline-flex items-center gap-2 text-xs font-medium text-[#374151] cursor-pointer select-none px-3 h-9 rounded-lg border border-[#E2DDD6] bg-[#F8F7F4]">
                  <input
                    type="checkbox"
                    checked={inStockOnly}
                    onChange={(e) => setInStockOnly(e.target.checked)}
                    className="accent-[#0F5132]"
                  />
                  In Stock Only
                </label>
              </div>

              <div className="flex items-center gap-1.5 flex-wrap">
                <button
                  type="button"
                  onClick={() => setSelectedCategory('')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                    selectedCategory === ''
                      ? 'bg-[#111827] text-white'
                      : 'bg-[#F1EFEA] text-[#374151] hover:bg-[#E8E5DE]'
                  }`}
                >
                  All Categories ({products.length})
                </button>
                {categories.map((c) => (
                  <button
                    key={c.category_id}
                    type="button"
                    onClick={() => setSelectedCategory(String(c.category_id))}
                    className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                      selectedCategory === String(c.category_id)
                        ? 'bg-[#111827] text-white'
                        : 'bg-[#F1EFEA] text-[#374151] hover:bg-[#E8E5DE]'
                    }`}
                  >
                    {c.category_name}
                  </button>
                ))}
              </div>
            </div>
          </CollapsibleFilterPanel>
        </div>

        {error && <ErrorBanner message={error} />}
        {loading && <LoadingSpinner text="Loading live catalog…" />}

        {!loading && !error && (
          <div className="p-6 lg:p-8 grid grid-cols-1 xl:grid-cols-3 gap-6 items-start">
            {/* Catalog Grid */}
            <div className="xl:col-span-2">
              {filteredProducts.length === 0 ? (
                <EmptyState title="No matching products" subtitle="Try another search keyword, brand, or category" icon={<Package size={40} />} />
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {filteredProducts.map((p, idx) => {
                    const avail = Number(p.available_qty);
                    const inCart = cart[p.product_id] || 0;
                    const outOfStock = avail <= 0;

                    return (
                      <motion.div
                        key={p.product_id}
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: 0.2, delay: Math.min(idx * 0.025, 0.28) }}
                        className="card overflow-hidden flex flex-col justify-between hover:shadow-card-hover transition-shadow duration-200 group"
                      >
                        <div>
                          {/* Product Image Stage */}
                          <div className="relative h-48 w-full bg-white border-b border-[#E8E5DE] overflow-hidden flex items-center justify-center p-2">
                            {p.image_url ? (
                              // eslint-disable-next-line @next/next/no-img-element
                              <img
                                src={p.image_url}
                                alt={p.product_name}
                                className="w-full h-full object-contain group-hover:scale-[1.04] transition-transform duration-300"
                              />
                            ) : (
                              <Package size={44} className="text-[#D4D0C8]" />
                            )}
                            <div className="absolute top-3 left-3 flex items-center gap-1.5">
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-white/95 backdrop-blur-xs border border-[#E2DDD6] text-[11px] font-semibold text-[#111827] shadow-sm">
                                <Building2 size={11} className="text-[#0F5132]" />
                                {p.brand_name || 'Generic'}
                              </span>
                            </div>
                            <div className="absolute top-3 right-3">
                              <StockStatusBadge status={p.stock_status} />
                            </div>
                          </div>

                          <div className="p-5 pb-3">
                            <div className="flex items-center justify-between gap-2 mb-1">
                              <span className="text-[11px] font-medium text-[#6B7280]">{p.category_name}</span>
                              <span className="font-mono text-[10px] text-[#9CA3AF]">{p.sku_code}</span>
                            </div>

                            <h3 className="font-semibold text-[#111827] text-sm leading-snug">
                              {p.product_name}
                            </h3>

                            <div className="mt-3 flex items-baseline justify-between">
                              <span className="text-lg font-bold tabular-nums text-[#111827]">
                                {fmtCur(p.unit_price)}
                              </span>
                              <span className={`text-xs tabular-nums font-medium ${
                                outOfStock
                                  ? 'text-[#C2410C]'
                                  : avail <= Number(p.reorder_level)
                                  ? 'text-[#92400E]'
                                  : 'text-[#065F46]'
                              }`}>
                                {outOfStock ? 'Out of stock' : `${avail} in stock`}
                              </span>
                            </div>
                          </div>
                        </div>

                        <div className="px-5 pb-5 pt-2 flex items-center justify-between gap-2">
                          {inCart > 0 ? (
                            <div className="flex items-center justify-between w-full gap-2">
                              <div className="inline-flex items-center rounded-lg border border-[#E2DDD6] bg-[#F8F7F4]">
                                <button
                                  type="button"
                                  onClick={() => setQty(p, inCart - 1)}
                                  className="p-2 hover:bg-[#E8E5DE] rounded-l-lg text-[#374151] transition-colors"
                                >
                                  <Minus size={13} />
                                </button>
                                <span className="px-3 text-sm font-semibold tabular-nums text-[#111827]">
                                  {inCart}
                                </span>
                                <button
                                  type="button"
                                  onClick={() => setQty(p, inCart + 1)}
                                  disabled={inCart >= avail}
                                  className="p-2 hover:bg-[#E8E5DE] rounded-r-lg text-[#374151] disabled:opacity-40 transition-colors"
                                >
                                  <Plus size={13} />
                                </button>
                              </div>
                              <span className="text-xs font-semibold tabular-nums text-[#0F5132]">
                                {fmtCur(inCart * Number(p.unit_price))}
                              </span>
                            </div>
                          ) : (
                            <button
                              type="button"
                              disabled={outOfStock}
                              onClick={() => quickOrderNow(p)}
                              className="btn-primary w-full justify-center disabled:opacity-40 disabled:cursor-not-allowed"
                            >
                              <ShoppingBag size={14} />
                              {outOfStock ? 'Out of Stock' : 'Order Now'}
                            </button>
                          )}
                        </div>
                      </motion.div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Consumer Checkout Panel */}
            <div className="card p-5 sticky top-24">
              <div className="flex items-center justify-between pb-3.5 border-b border-[#E8E5DE]">
                <div className="flex items-center gap-2">
                  <ShoppingBag size={16} className="text-[#0F5132]" />
                  <h2 className="text-sm font-semibold text-[#111827]">Your Order Bag</h2>
                </div>
                <span className="text-xs font-mono px-2 py-0.5 rounded-full bg-[#F1EFEA] text-[#374151]">
                  {totalItemsCount} items
                </span>
              </div>

              <form onSubmit={handleCheckout} className="mt-4 space-y-4">
                {cartEntries.length === 0 ? (
                  <div className="py-8 text-center text-xs text-[#9CA3AF] border border-dashed border-[#E2DDD6] rounded-xl">
                    Your bag is empty. Select products to place an order.
                  </div>
                ) : (
                  <div className="space-y-2.5 max-h-60 overflow-y-auto pr-1">
                    {cartEntries.map(({ product, quantity }) => (
                      <div key={product.product_id} className="flex items-center gap-2.5 text-xs p-2.5 rounded-lg bg-[#F8F7F4] border border-[#E8E5DE]">
                        {product.image_url && (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={product.image_url}
                            alt={product.product_name}
                            className="w-10 h-8 rounded object-cover border border-[#E2DDD6] shrink-0"
                          />
                        )}
                        <div className="min-w-0 flex-1">
                          <div className="font-medium text-[#111827] truncate">{product.product_name}</div>
                          <div className="text-[11px] text-[#6B7280]">
                            {product.brand_name} · <span className="font-mono">{quantity} × {fmtCur(product.unit_price)}</span>
                          </div>
                        </div>
                        <span className="tabular-nums font-semibold text-[#111827]">
                          {fmtCur(quantity * Number(product.unit_price))}
                        </span>
                        <button
                          type="button"
                          onClick={() => setQty(product, 0)}
                          className="p-1 rounded hover:bg-[#FFEDD5] text-[#9CA3AF] hover:text-[#C2410C]"
                        >
                          <Trash2 size={13} />
                        </button>
                      </div>
                    ))}
                  </div>
                )}

                <div>
                  <label className="label">Full Name *</label>
                  <input
                    type="text"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="e.g. Aarav Patel"
                    className="input"
                  />
                </div>

                <div>
                  <label className="label">Delivery Address & City</label>
                  <input
                    type="text"
                    value={deliveryAddress}
                    onChange={(e) => setDeliveryAddress(e.target.value)}
                    placeholder="e.g. 14 MG Road, Bengaluru"
                    className="input"
                  />
                </div>

                <div>
                  <label className="label">Payment Method</label>
                  <select
                    value={paymentStatus}
                    onChange={(e) => setPaymentStatus(e.target.value as 'PAID' | 'PENDING')}
                    className="input"
                  >
                    <option value="PAID">UPI / Card (Pay Now)</option>
                    <option value="PENDING">Cash on Delivery</option>
                  </select>
                </div>

                <div className="p-3.5 rounded-xl bg-[#F8F7F4] border border-[#E8E5DE] flex items-center justify-between">
                  <span className="text-sm font-medium text-[#6B7280]">Order Total</span>
                  <span className="text-lg font-bold tabular-nums text-[#0F5132]">{fmtCur(cartTotal)}</span>
                </div>

                <div className="flex items-start gap-2 text-[11px] text-[#065F46] bg-[#ECFDF5]/70 border border-[#A7F3D0]/80 px-3 py-2 rounded-lg">
                  <ShieldCheck size={14} className="text-[#0F5132] shrink-0 mt-0.5" />
                  <span>Instant order confirmation with live warehouse stock reservation and dispatch.</span>
                </div>

                <button
                  type="submit"
                  disabled={submitting || cartEntries.length === 0}
                  className="btn-primary w-full justify-center py-2.5 disabled:opacity-45 disabled:cursor-not-allowed"
                >
                  <CheckCircle2 size={15} />
                  {submitting ? 'Placing Order…' : 'Place Order'}
                </button>
              </form>
            </div>
          </div>
        )}

        {/* Exclusive Storefront Order Confirmed Popup */}
        <OrderSuccessModal order={placedOrder} onClose={() => setPlacedOrder(null)} />
      </div>
    </PageTransition>
  );
}
