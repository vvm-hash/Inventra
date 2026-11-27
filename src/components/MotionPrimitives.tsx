'use client';
import { useEffect, useState } from 'react';
import { animate, AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { SlidersHorizontal, ChevronDown } from 'lucide-react';
import { clsx } from 'clsx';

/**
 * Smoothly animates a numeric value from 0 (or previous value) to target.
 */
export function AnimatedNumber({
  value,
  format = (n: number) => new Intl.NumberFormat('en-IN').format(Math.round(n)),
  duration = 0.65,
}: {
  value: number;
  format?: (n: number) => string;
  duration?: number;
}) {
  const shouldReduce = useReducedMotion();
  const [display, setDisplay] = useState(() => (shouldReduce ? value : 0));

  useEffect(() => {
    if (shouldReduce) {
      setDisplay(value);
      return;
    }
    const controls = animate(display, value, {
      duration,
      ease: [0.22, 1, 0.36, 1],
      onUpdate: (latest) => setDisplay(latest),
    });
    return () => controls.stop();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value, shouldReduce, duration]);

  return <>{format(display)}</>;
}

/**
 * Animated horizontal progress/chart bar.
 */
export function AnimatedBar({
  percent,
  colorClass = 'bg-[#10B981]',
  heightClass = 'h-1.5',
  trackClass = 'bg-[#E8E5DE]',
  delay = 0,
}: {
  percent: number;
  colorClass?: string;
  heightClass?: string;
  trackClass?: string;
  delay?: number;
}) {
  const clamped = Math.max(0, Math.min(100, percent));
  return (
    <div className={clsx('w-full rounded-full overflow-hidden', heightClass, trackClass)}>
      <motion.div
        initial={{ width: 0 }}
        animate={{ width: `${clamped}%` }}
        transition={{ duration: 0.65, delay, ease: [0.22, 1, 0.36, 1] }}
        className={clsx('h-full rounded-full', colorClass)}
      />
    </div>
  );
}

/**
 * Shared layoutId animated tabs for crisp segmented switching.
 */
export function AnimatedTabs<T extends string>({
  tabs,
  active,
  onChange,
  layoutId = 'active-tab-pill',
}: {
  tabs: Array<{ id: T; label: string; count?: number }>;
  active: T;
  onChange: (id: T) => void;
  layoutId?: string;
}) {
  return (
    <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-[#F1EFEA] border border-[#E2DDD6] flex-wrap">
      {tabs.map((tab) => {
        const isActive = tab.id === active;
        return (
          <button
            key={tab.id}
            type="button"
            onClick={() => onChange(tab.id)}
            className={clsx(
              'relative px-3.5 py-1.5 rounded-lg text-sm font-medium transition-colors duration-150 z-10 flex items-center gap-1.5',
              isActive ? 'text-white' : 'text-[#6B7280] hover:text-[#111827]'
            )}
          >
            {isActive && (
              <motion.span
                layoutId={layoutId}
                transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                className="absolute inset-0 rounded-lg bg-[#111827] shadow-sm -z-10"
              />
            )}
            <span>{tab.label}</span>
            {tab.count !== undefined && (
              <span
                className={clsx(
                  'text-[11px] tabular-nums px-1.5 py-0.2 rounded-full',
                  isActive ? 'bg-white/15 text-white' : 'bg-[#E2DDD6] text-[#374151]'
                )}
              >
                {tab.count}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}

/**
 * Page transition wrapper with subtle vertical settle.
 */
export function PageTransition({ children }: { children: React.ReactNode }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
      className="min-h-full"
    >
      {children}
    </motion.div>
  );
}

/**
 * Executive downward cascade table row animation.
 * Enters from slight upward offset (-10px) with tight capped stagger (<= 320ms).
 */
export function CascadeRow({
  index,
  children,
  className = 'table-row',
}: {
  index: number;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <motion.tr
      initial={{ opacity: 0, y: -10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{
        duration: 0.22,
        delay: Math.min(index * 0.028, 0.32),
        ease: [0.22, 1, 0.36, 1],
      }}
      className={className}
    >
      {children}
    </motion.tr>
  );
}

/**
 * Inline stock health bar comparing quantity_on_hand vs reorder_level.
 */
export function StockHealthMeter({
  onHand,
  reorderLevel,
}: {
  onHand: number;
  reorderLevel: number;
}) {
  const target = Math.max(reorderLevel * 2.5, 10);
  const pct = Math.min(100, Math.round((onHand / target) * 100));
  const color =
    onHand === 0
      ? 'bg-[#C2410C]'
      : onHand <= reorderLevel
      ? 'bg-[#D97706]'
      : 'bg-[#10B981]';

  return (
    <div className="w-20 mt-1 ml-auto">
      <AnimatedBar percent={onHand === 0 ? 6 : pct} colorClass={color} heightClass="h-1" />
    </div>
  );
}

/**
 * Filter toggle button with active filter badge and rotating chevron.
 */
export function FilterToggleButton({
  open,
  onClick,
  activeCount = 0,
}: {
  open: boolean;
  onClick: () => void;
  activeCount?: number;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-expanded={open}
      className={clsx(
        'inline-flex items-center gap-2 h-9 px-3.5 rounded-lg border text-sm font-medium transition-all duration-150 select-none',
        open || activeCount > 0
          ? 'bg-[#ECFDF5] border-[#A7F3D0] text-[#0F5132]'
          : 'bg-white border-[#E2DDD6] text-[#374151] hover:bg-[#F8F7F4]'
      )}
    >
      <SlidersHorizontal size={14} />
      <span>Filters</span>
      {activeCount > 0 && (
        <span className="inline-flex items-center justify-center min-w-[18px] h-[18px] px-1 rounded-full bg-[#0F5132] text-white text-[10px] font-mono font-semibold">
          {activeCount}
        </span>
      )}
      <motion.span
        animate={{ rotate: open ? 180 : 0 }}
        transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
        className="inline-flex items-center"
      >
        <ChevronDown size={14} />
      </motion.span>
    </button>
  );
}

/**
 * Animated collapsible filter bar that slides down below the search bar when opened
 * and slides smoothly back up when toggled off.
 */
export function CollapsibleFilterPanel({
  open,
  children,
}: {
  open: boolean;
  children: React.ReactNode;
}) {
  return (
    <AnimatePresence initial={false}>
      {open && (
        <motion.div
          initial={{ height: 0, opacity: 0, y: -6 }}
          animate={{ height: 'auto', opacity: 1, y: 0 }}
          exit={{ height: 0, opacity: 0, y: -6 }}
          transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
          className="overflow-hidden"
        >
          <div className="pt-3 mt-3 border-t border-[#F1EFEA] flex items-center gap-2.5 flex-wrap">
            {children}
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
