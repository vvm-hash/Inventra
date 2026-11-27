'use client';
import { useEffect } from 'react';
import Link from 'next/link';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowRight, X, ReceiptText } from 'lucide-react';

export interface PlacedOrderReceipt {
  sale_id: number;
  customer_name: string;
  sale_date: string;
  payment_status: string;
  total_amount: number;
  items: Array<{
    sku_code: string;
    product_name: string;
    quantity: number;
    selling_price: number;
  }>;
}

function fmtCur(n: number) {
  return new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(Number(n) || 0);
}

/**
 * Isolated Order-Confirmed Popup Modal exclusively for /storefront-demo.
 */
export default function OrderSuccessModal({
  order,
  onClose,
}: {
  order: PlacedOrderReceipt | null;
  onClose: () => void;
}) {
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    if (order) window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [order, onClose]);

  return (
    <AnimatePresence>
      {order && (
        <div className="fixed inset-0 z-[90] flex items-center justify-center p-4">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            onClick={onClose}
            className="absolute inset-0 bg-[#0F1419]/55 backdrop-blur-xs"
          />

          <motion.div
            initial={{ opacity: 0, scale: 0.9, y: 18 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.94, y: 10 }}
            transition={{ type: 'spring', stiffness: 380, damping: 28 }}
            className="relative z-10 w-full max-w-md bg-white rounded-2xl border border-[#E2DDD6] shadow-modal overflow-hidden"
          >
            {/* Emerald Top Accent */}
            <div className="bg-[#0F1419] px-6 py-7 text-center relative">
              <button
                type="button"
                onClick={onClose}
                aria-label="Close confirmation"
                className="absolute top-4 right-4 p-1.5 rounded-lg text-[#9CA3AF] hover:text-white hover:bg-white/10 transition-colors"
              >
                <X size={16} />
              </button>

              {/* Animated Checkmark with Pulse Ring */}
              <div className="relative w-16 h-16 mx-auto mb-4 flex items-center justify-center">
                <motion.div
                  initial={{ scale: 0.6, opacity: 0.7 }}
                  animate={{ scale: 1.45, opacity: 0 }}
                  transition={{ duration: 0.9, ease: 'easeOut' }}
                  className="absolute inset-0 rounded-full bg-[#10B981]"
                />
                <motion.div
                  initial={{ scale: 0.5, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  transition={{ type: 'spring', stiffness: 420, damping: 22 }}
                  className="w-16 h-16 rounded-full bg-[#10B981] flex items-center justify-center shadow-lg"
                >
                  <svg viewBox="0 0 28 28" className="w-8 h-8 fill-none stroke-[#0F1419]" strokeWidth={3} strokeLinecap="round" strokeLinejoin="round">
                    <motion.path
                      d="M6.5 14.5 L11.5 19.5 L21.5 9"
                      strokeDasharray={32}
                      initial={{ strokeDashoffset: 32 }}
                      animate={{ strokeDashoffset: 0 }}
                      transition={{ duration: 0.42, delay: 0.16, ease: [0.22, 1, 0.36, 1] }}
                    />
                  </svg>
                </motion.div>
              </div>

              <motion.h3
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.15 }}
                className="text-lg font-semibold text-white"
              >
                Order Confirmed!
              </motion.h3>
              <motion.p
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ delay: 0.22 }}
                className="text-xs text-[#9CA3AF] mt-1"
              >
                Order <span className="font-mono text-[#34D399] font-semibold">S-{order.sale_id}</span> synced to warehouse stock
              </motion.p>
            </div>

            {/* Receipt Summary */}
            <div className="p-6 space-y-4">
              <div className="flex items-center justify-between text-xs text-[#6B7280] pb-3 border-b border-[#E8E5DE]">
                <div className="flex items-center gap-1.5 font-medium text-[#111827]">
                  <ReceiptText size={14} className="text-[#0F5132]" />
                  <span>{order.customer_name}</span>
                </div>
                <span className="tabular-nums font-mono">{order.sale_date} · {order.payment_status}</span>
              </div>

              <div className="space-y-2 max-h-44 overflow-y-auto pr-1">
                {order.items.map((item) => (
                  <div key={item.sku_code} className="flex items-center justify-between text-sm">
                    <div className="min-w-0 pr-3">
                      <div className="font-medium text-[#111827] truncate">{item.product_name}</div>
                      <div className="text-xs font-mono text-[#9CA3AF]">
                        {item.sku_code} · {item.quantity} × {fmtCur(item.selling_price)}
                      </div>
                    </div>
                    <span className="tabular-nums font-semibold text-[#111827] shrink-0">
                      {fmtCur(item.quantity * item.selling_price)}
                    </span>
                  </div>
                ))}
              </div>

              <div className="pt-3 border-t border-[#E8E5DE] flex items-center justify-between">
                <span className="text-sm font-medium text-[#6B7280]">Total Charged</span>
                <span className="text-xl font-bold tabular-nums text-[#0F5132]">
                  {fmtCur(order.total_amount)}
                </span>
              </div>

              <div className="pt-2 flex flex-col sm:flex-row gap-2.5">
                <Link
                  href="/stock"
                  onClick={onClose}
                  className="btn-primary flex-1 justify-center"
                >
                  View Updated Stock in Inventory <ArrowRight size={14} />
                </Link>
                <button
                  type="button"
                  onClick={onClose}
                  className="btn-secondary justify-center"
                >
                  Continue Shopping
                </button>
              </div>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
