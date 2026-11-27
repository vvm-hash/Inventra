'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { motion } from 'framer-motion';
import {
  LayoutDashboard, Package, Truck, ShoppingCart,
  TrendingUp, BarChart3, ArrowLeftRight, Search, X, Store, ArrowUpRight,
} from 'lucide-react';
import { clsx } from 'clsx';

const navItems = [
  { href: '/',          label: 'Dashboard',    icon: LayoutDashboard },
  { href: '/products',  label: 'Products',     icon: Package },
  { href: '/suppliers', label: 'Suppliers',    icon: Truck },
  { href: '/purchases', label: 'Purchases',    icon: ShoppingCart },
  { href: '/sales',     label: 'Sales',        icon: TrendingUp },
  { href: '/stock',     label: 'Stock',        icon: ArrowLeftRight },
  { href: '/reports',   label: 'Reports',      icon: BarChart3 },
];

export default function Sidebar({
  onOpenSearch,
  onNavigate,
  mobile = false,
}: {
  onOpenSearch?: () => void;
  onNavigate?: () => void;
  mobile?: boolean;
}) {
  const pathname = usePathname();
  const isStorefront = pathname.startsWith('/storefront-demo');

  return (
    <aside className="w-60 bg-[#0F1419] flex flex-col h-full border-r border-[#1E2A35] shrink-0 select-none">
      {/* Brand Header */}
      <div className="px-5 py-5 border-b border-[#1E2A35] flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-[#10B981] flex items-center justify-center shrink-0 shadow-sm">
            <Package size={16} className="text-[#0F1419]" strokeWidth={2.5} />
          </div>
          <div>
            <div className="text-white font-semibold text-sm leading-none tracking-tight">Inventra</div>
            <div className="text-[#6B7280] text-[10px] mt-1 leading-none font-mono">ENTERPRISE · ERP</div>
          </div>
        </div>
        {mobile && onNavigate && (
          <button
            type="button"
            onClick={onNavigate}
            className="p-1.5 rounded-lg text-[#9CA3AF] hover:text-white hover:bg-white/10"
          >
            <X size={16} />
          </button>
        )}
      </div>

      {/* Quick Command Search Button */}
      {onOpenSearch && (
        <div className="px-3 pt-3">
          <button
            type="button"
            onClick={onOpenSearch}
            className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg bg-[#161D24] border border-[#24303C] text-xs text-[#9CA3AF] hover:text-white hover:border-[#334155] transition-colors"
          >
            <Search size={13} />
            <span className="flex-1 text-left">Quick jump…</span>
            <kbd className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-[#0F1419] border border-[#24303C] text-[#6B7280]">
              ⌘K
            </kbd>
          </button>
        </div>
      )}

      {/* Operations Navigation */}
      <nav className="flex-1 py-3 px-2.5 overflow-y-auto">
        <div className="text-[#4B5563] text-[10px] font-semibold uppercase tracking-widest px-2.5 py-2">
          Operations
        </div>
        <div className="space-y-0.5">
          {navItems.map(({ href, label, icon: Icon }) => {
            const active = pathname === href || (href !== '/' && pathname.startsWith(href));
            return (
              <Link
                key={href}
                href={href}
                onClick={onNavigate}
                className={clsx(
                  'relative flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors duration-150',
                  active ? 'text-[#10B981]' : 'text-[#9CA3AF] hover:text-white hover:bg-white/5'
                )}
              >
                {active && (
                  <motion.span
                    layoutId={mobile ? 'sidebar-pill-mobile' : 'sidebar-pill-desktop'}
                    transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                    className="absolute inset-0 rounded-lg bg-[#10B981]/12 border border-[#10B981]/25 -z-0"
                  />
                )}
                <Icon size={16} strokeWidth={active ? 2.4 : 1.9} className="relative z-10" />
                <span className="flex-1 relative z-10">{label}</span>
                {active && (
                  <span className="relative z-10 w-1.5 h-1.5 rounded-full bg-[#10B981]" />
                )}
              </Link>
            );
          })}
        </div>
      </nav>

      {/* External Simulation Footer */}
      <div className="px-3 py-4 border-t border-[#1E2A35] bg-[#0B0F13]">
        <div className="flex items-center justify-between px-2 mb-2">
          <span className="text-[#6B7280] text-[10px] uppercase tracking-widest font-semibold">
            External Simulation
          </span>
          <span className="w-1.5 h-1.5 rounded-full bg-[#10B981] animate-pulse" />
        </div>
        <Link
          href="/storefront-demo"
          onClick={onNavigate}
          className={clsx(
            'relative flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-sm font-medium border transition-all duration-150',
            isStorefront
              ? 'bg-[#10B981]/15 border-[#10B981]/40 text-[#10B981]'
              : 'bg-[#161D24] border-[#24303C] text-[#D1D5DB] hover:text-white hover:border-[#10B981]/40'
          )}
        >
          <Store size={15} className="shrink-0" />
          <div className="flex-1 min-w-0">
            <div className="text-xs font-semibold leading-tight">Storefront Demo</div>
            <div className="text-[10px] text-[#6B7280] leading-tight mt-0.5">Live customer checkout</div>
          </div>
          <ArrowUpRight size={13} className="opacity-60 shrink-0" />
        </Link>
      </div>
    </aside>
  );
}
