'use client';
import { clsx } from 'clsx';
import type { StockStatus, PaymentStatus, PurchaseStatus, ProductStatus } from '@/types';

type BadgeVariant = 'emerald' | 'amber' | 'red' | 'blue' | 'gray' | 'slate';

const variantStyles: Record<BadgeVariant, string> = {
  emerald: 'bg-[#D1FAE5] text-[#065F46] border-[#A7F3D0]',
  amber:   'bg-[#FEF3C7] text-[#92400E] border-[#FDE68A]',
  red:     'bg-[#FFEDD5] text-[#9A3412] border-[#FED7AA]',
  blue:    'bg-[#EFF6FF] text-[#1E40AF] border-[#BFDBFE]',
  gray:    'bg-[#F3F4F6] text-[#374151] border-[#E5E7EB]',
  slate:   'bg-[#F1F5F9] text-[#475569] border-[#CBD5E1]',
};

interface BadgeProps {
  label: string;
  variant: BadgeVariant;
  dot?: boolean;
  className?: string;
}

export function Badge({ label, variant, dot, className }: BadgeProps) {
  return (
    <span className={clsx(
      'inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[11px] font-semibold uppercase tracking-wide border',
      variantStyles[variant],
      className
    )}>
      {dot && <span className="w-1.5 h-1.5 rounded-full bg-current opacity-70" />}
      {label}
    </span>
  );
}

export function StockStatusBadge({ status }: { status: StockStatus }) {
  const map: Record<StockStatus, { label: string; variant: BadgeVariant }> = {
    IN_STOCK:     { label: 'In Stock',     variant: 'emerald' },
    LOW_STOCK:    { label: 'Low Stock',    variant: 'amber' },
    OUT_OF_STOCK: { label: 'Out of Stock', variant: 'red' },
  };
  const { label, variant } = map[status] || { label: status, variant: 'gray' };
  return <Badge label={label} variant={variant} dot />;
}

export function PaymentStatusBadge({ status }: { status: PaymentStatus }) {
  const map: Record<PaymentStatus, { variant: BadgeVariant }> = {
    PAID:     { variant: 'emerald' },
    PENDING:  { variant: 'amber' },
    REFUNDED: { variant: 'blue' },
  };
  const { variant } = map[status] || { variant: 'gray' };
  return <Badge label={status} variant={variant} dot />;
}

export function PurchaseStatusBadge({ status }: { status: PurchaseStatus }) {
  const map: Record<PurchaseStatus, { variant: BadgeVariant }> = {
    RECEIVED:  { variant: 'emerald' },
    PENDING:   { variant: 'amber' },
    CANCELLED: { variant: 'red' },
  };
  const { variant } = map[status] || { variant: 'gray' };
  return <Badge label={status} variant={variant} dot />;
}

export function ProductStatusBadge({ status }: { status: ProductStatus }) {
  return <Badge label={status} variant={status === 'ACTIVE' ? 'emerald' : 'gray'} dot />;
}
