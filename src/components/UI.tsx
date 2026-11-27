'use client';
import { motion } from 'framer-motion';
import { Loader2, AlertCircle } from 'lucide-react';
import { AnimatedNumber } from './MotionPrimitives';

export function LoadingSpinner({ text = 'Loading…' }: { text?: string }) {
  return (
    <div className="flex flex-col items-center justify-center py-20 gap-3">
      <Loader2 size={28} className="animate-spin text-[#0F5132]" />
      <p className="text-sm text-[#6B7280]">{text}</p>
    </div>
  );
}

export function PageHeader({
  title,
  subtitle,
  actions,
}: {
  title: string;
  subtitle?: string;
  actions?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-6 lg:px-8 py-5 border-b border-[#E8E5DE] bg-white/95 backdrop-blur-sm sticky top-0 z-10">
      <div>
        <h1 className="text-xl font-semibold text-[#111827] tracking-tight">{title}</h1>
        {subtitle && <p className="text-sm text-[#6B7280] mt-0.5">{subtitle}</p>}
      </div>
      {actions && <div className="flex items-center gap-2 flex-wrap">{actions}</div>}
    </div>
  );
}

export function EmptyState({
  title,
  subtitle,
  icon,
  action,
}: {
  title: string;
  subtitle?: string;
  icon?: React.ReactNode;
  action?: React.ReactNode;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className="flex flex-col items-center justify-center py-20 gap-3 text-center card bg-white/70"
    >
      {icon && <div className="text-[#D4D0C8] mb-1">{icon}</div>}
      <p className="text-base font-medium text-[#374151]">{title}</p>
      {subtitle && <p className="text-sm text-[#9CA3AF] max-w-sm">{subtitle}</p>}
      {action && <div className="mt-2">{action}</div>}
    </motion.div>
  );
}

export function ErrorBanner({ message }: { message: string }) {
  const isDbHint =
    message.includes('MySQL') ||
    message.includes('inventory_db') ||
    message.includes('.env.local');
  return (
    <motion.div
      initial={{ opacity: 0, y: -6 }}
      animate={{ opacity: 1, y: 0 }}
      className="mx-6 lg:mx-8 mt-4 px-4 py-3.5 rounded-xl bg-[#FFF7ED] border border-[#FED7AA] text-[#9A3412] text-sm flex items-start gap-3"
    >
      <AlertCircle size={17} className="shrink-0 mt-0.5 text-[#C2410C]" />
      <div className="space-y-1">
        <div className="font-medium">{message}</div>
        {isDbHint && (
          <div className="text-xs text-[#7C2D12] font-mono bg-[#FFEDD5]/70 px-2.5 py-1.5 rounded-lg mt-1">
            Check <span className="font-semibold">.env.local</span> (DB_USER / DB_PASSWORD) and load{' '}
            <span className="font-semibold">sql/01_schema.sql → 02_views.sql → 03_seed.sql</span>
          </div>
        )}
      </div>
    </motion.div>
  );
}

export function KPICard({
  label,
  value,
  numericValue,
  format,
  sub,
  color = 'emerald',
  icon,
  index = 0,
}: {
  label: string;
  value?: string | number;
  numericValue?: number;
  format?: (n: number) => string;
  sub?: string;
  color?: 'emerald' | 'amber' | 'red' | 'blue';
  icon?: React.ReactNode;
  index?: number;
}) {
  const colorMap = {
    emerald: 'bg-[#D1FAE5] text-[#065F46]',
    amber:   'bg-[#FEF3C7] text-[#92400E]',
    red:     'bg-[#FFEDD5] text-[#9A3412]',
    blue:    'bg-[#EFF6FF] text-[#1E40AF]',
  };
  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25, delay: index * 0.04, ease: [0.22, 1, 0.36, 1] }}
      whileHover={{ y: -2, transition: { duration: 0.15 } }}
      className="card p-5 flex flex-col gap-3 hover:shadow-card-hover transition-shadow duration-200"
    >
      <div className="flex items-center justify-between gap-2">
        <span className="text-[11px] font-semibold uppercase tracking-wider text-[#6B7280]">
          {label}
        </span>
        {icon && <div className={`p-2 rounded-lg shrink-0 ${colorMap[color]}`}>{icon}</div>}
      </div>
      <div>
        <div className="text-2xl font-bold tabular-nums text-[#111827] tracking-tight">
          {numericValue !== undefined ? (
            <AnimatedNumber value={numericValue} format={format} />
          ) : (
            value
          )}
        </div>
        {sub && <div className="text-xs text-[#9CA3AF] mt-1">{sub}</div>}
      </div>
    </motion.div>
  );
}
