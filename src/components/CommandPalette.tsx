'use client';
import { useEffect, useState, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Search, LayoutDashboard, Package, Truck, ShoppingCart,
  TrendingUp, ArrowLeftRight, BarChart3, ArrowRight, Command, Store,
  type LucideIcon,
} from 'lucide-react';
import type { ProductInventorySummary } from '@/types';

interface CommandItem {
  id: string;
  label: string;
  hint: string;
  href: string;
  group: 'Pages' | 'Quick Actions' | 'Products';
  icon: LucideIcon;
}

const staticCommands: CommandItem[] = [
  { id: 'nav-dash',       label: 'Dashboard',         hint: 'KPIs & operational pulse',  href: '/',                group: 'Pages',         icon: LayoutDashboard },
  { id: 'nav-products',   label: 'Products Catalog',  hint: 'Manage SKUs & pricing',     href: '/products',        group: 'Pages',         icon: Package },
  { id: 'nav-suppliers',  label: 'Suppliers',         hint: 'Vendor directory & dates',  href: '/suppliers',       group: 'Pages',         icon: Truck },
  { id: 'nav-purchases',  label: 'Purchase Orders',   hint: 'Restock & receive POs',     href: '/purchases',       group: 'Pages',         icon: ShoppingCart },
  { id: 'nav-sales',      label: 'Sales Orders',      hint: 'Customer orders & stock',   href: '/sales',           group: 'Pages',         icon: TrendingUp },
  { id: 'nav-stock',      label: 'Stock & Movements', hint: 'Adjustments & audit log',   href: '/stock',           group: 'Pages',         icon: ArrowLeftRight },
  { id: 'nav-reports',    label: 'Reports & Export',  hint: 'Charts & PDF generation',   href: '/reports',         group: 'Pages',         icon: BarChart3 },
  { id: 'nav-storefront', label: 'Storefront Demo',   hint: 'External checkout portal',  href: '/storefront-demo', group: 'Pages',         icon: Store },
  { id: 'act-product',    label: 'New Product',       hint: 'Create SKU in catalog',     href: '/products?new=1',  group: 'Quick Actions', icon: Package },
  { id: 'act-supplier',   label: 'New Supplier',      hint: 'Register new vendor',       href: '/suppliers?new=1', group: 'Quick Actions', icon: Truck },
  { id: 'act-po',         label: 'New Purchase Order',hint: 'Order stock from vendor',   href: '/purchases?new=1', group: 'Quick Actions', icon: ShoppingCart },
  { id: 'act-sale',       label: 'New Sale Order',    hint: 'Record customer sale',      href: '/sales?new=1',     group: 'Quick Actions', icon: TrendingUp },
  { id: 'act-adj',        label: 'Stock Adjustment',  hint: 'Audit / Return / Writeoff', href: '/stock?adjust=1',  group: 'Quick Actions', icon: ArrowLeftRight },
];

export default function CommandPalette({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const router = useRouter();
  const [query, setQuery] = useState('');
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [products, setProducts] = useState<ProductInventorySummary[]>([]);

  useEffect(() => {
    if (open && products.length === 0) {
      fetch('/api/products')
        .then((r) => r.json())
        .then((d) => {
          if (Array.isArray(d.data)) setProducts(d.data);
        })
        .catch(() => {});
    }
    if (open) {
      setQuery('');
      setSelectedIndex(0);
    }
  }, [open, products.length]);

  const items = useMemo(() => {
    const q = query.trim().toLowerCase();
    const productCommands: CommandItem[] = q
      ? products
          .filter(
            (p) =>
              p.product_name.toLowerCase().includes(q) ||
              p.sku_code.toLowerCase().includes(q) ||
              p.category_name.toLowerCase().includes(q)
          )
          .slice(0, 6)
          .map((p) => ({
            id: `prod-${p.product_id}`,
            label: `${p.sku_code} — ${p.product_name}`,
            hint: `${p.quantity_on_hand} on hand · ${p.warehouse_zone}`,
            href: `/products?search=${encodeURIComponent(p.sku_code)}`,
            group: 'Products',
            icon: Package,
          }))
      : [];

    const filteredStatic = staticCommands.filter(
      (c) =>
        !q ||
        c.label.toLowerCase().includes(q) ||
        c.hint.toLowerCase().includes(q)
    );

    return [...productCommands, ...filteredStatic];
  }, [query, products]);

  useEffect(() => {
    setSelectedIndex(0);
  }, [query]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        setSelectedIndex((i) => (items.length ? (i + 1) % items.length : 0));
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setSelectedIndex((i) => (items.length ? (i - 1 + items.length) % items.length : 0));
      } else if (e.key === 'Enter' && items[selectedIndex]) {
        e.preventDefault();
        router.push(items[selectedIndex].href);
        onClose();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, items, selectedIndex, router, onClose]);

  const navigate = (href: string) => {
    router.push(href);
    onClose();
  };

  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-[80] flex items-start justify-center pt-[12vh] px-4">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.14 }}
            onClick={onClose}
            className="absolute inset-0 bg-[#0F1419]/45 backdrop-blur-[2px]"
          />
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: -12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.97, y: -8 }}
            transition={{ type: 'spring', stiffness: 450, damping: 32 }}
            className="relative z-10 w-full max-w-xl bg-white rounded-2xl border border-[#E2DDD6] shadow-modal overflow-hidden"
          >
            <div className="flex items-center gap-3 px-4 py-3.5 border-b border-[#E8E5DE]">
              <Search size={16} className="text-[#6B7280] shrink-0" />
              <input
                autoFocus
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Jump to page, action, or search SKU / product…"
                className="flex-1 text-sm text-[#111827] placeholder:text-[#9CA3AF] focus:outline-none bg-transparent"
              />
              <kbd className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-[#F1EFEA] text-[#6B7280] border border-[#E2DDD6]">
                ESC
              </kbd>
            </div>

            <div className="max-h-80 overflow-y-auto py-2">
              {items.length === 0 ? (
                <div className="px-4 py-8 text-center text-sm text-[#9CA3AF]">
                  No matching commands or products found.
                </div>
              ) : (
                items.map((item, idx) => {
                  const Icon = item.icon;
                  const active = idx === selectedIndex;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onMouseEnter={() => setSelectedIndex(idx)}
                      onClick={() => navigate(item.href)}
                      className={`w-full px-4 py-2.5 flex items-center gap-3 text-left transition-colors ${
                        active ? 'bg-[#ECFDF5] text-[#0F5132]' : 'text-[#374151] hover:bg-[#F8F7F4]'
                      }`}
                    >
                      <div
                        className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${
                          active ? 'bg-[#0F5132] text-white' : 'bg-[#F1EFEA] text-[#6B7280]'
                        }`}
                      >
                        <Icon size={14} />
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="text-sm font-medium truncate">{item.label}</div>
                        <div className="text-xs text-[#9CA3AF] truncate">{item.hint}</div>
                      </div>
                      <span className="text-[10px] font-medium uppercase tracking-wider text-[#9CA3AF] px-1.5 py-0.5 rounded bg-[#F8F7F4] border border-[#E8E5DE]">
                        {item.group}
                      </span>
                      {active && <ArrowRight size={14} className="text-[#0F5132] shrink-0" />}
                    </button>
                  );
                })
              )}
            </div>

            <div className="px-4 py-2.5 border-t border-[#E8E5DE] bg-[#F8F7F4] flex items-center justify-between text-[11px] text-[#6B7280]">
              <span className="flex items-center gap-1.5">
                <Command size={12} /> Use <kbd className="font-mono px-1 rounded bg-white border border-[#E2DDD6]">↑↓</kbd> to navigate,{' '}
                <kbd className="font-mono px-1 rounded bg-white border border-[#E2DDD6]">↵</kbd> to open
              </span>
              <span className="font-mono text-[#9CA3AF]">Inventra</span>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
