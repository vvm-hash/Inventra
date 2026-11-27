'use client';
import { useEffect } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { AlertTriangle, CheckCircle2, X } from 'lucide-react';
import { clsx } from 'clsx';

interface ConfirmModalProps {
  open: boolean;
  onClose: () => void;
  onConfirm: () => void;
  title: string;
  description: string;
  confirmLabel?: string;
  variant?: 'danger' | 'primary';
  loading?: boolean;
}

export default function ConfirmModal({
  open,
  onClose,
  onConfirm,
  title,
  description,
  confirmLabel = 'Confirm',
  variant = 'danger',
  loading = false,
}: ConfirmModalProps) {
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !loading) onClose();
    };
    if (open) window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [open, loading, onClose]);

  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center p-4">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.15 }}
            onClick={() => !loading && onClose()}
            className="absolute inset-0 bg-[#0F1419]/40 backdrop-blur-[2px]"
          />
          <motion.div
            initial={{ opacity: 0, scale: 0.94, y: 8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 6 }}
            transition={{ type: 'spring', stiffness: 420, damping: 30 }}
            className="relative z-10 w-full max-w-md bg-white rounded-2xl border border-[#E2DDD6] shadow-modal p-6"
          >
            <div className="flex items-start gap-4">
              <div
                className={clsx(
                  'w-10 h-10 rounded-xl flex items-center justify-center shrink-0',
                  variant === 'danger'
                    ? 'bg-[#FFEDD5] text-[#C2410C]'
                    : 'bg-[#D1FAE5] text-[#0F5132]'
                )}
              >
                {variant === 'danger' ? <AlertTriangle size={18} /> : <CheckCircle2 size={18} />}
              </div>
              <div className="flex-1">
                <h3 className="text-base font-semibold text-[#111827]">{title}</h3>
                <p className="text-sm text-[#6B7280] mt-1 leading-relaxed">{description}</p>
              </div>
              <button
                type="button"
                onClick={onClose}
                disabled={loading}
                className="p-1 rounded-lg text-[#9CA3AF] hover:text-[#111827] hover:bg-[#F1EFEA] transition-colors"
              >
                <X size={16} />
              </button>
            </div>
            <div className="mt-6 flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={onClose}
                disabled={loading}
                className="btn-secondary"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={onConfirm}
                disabled={loading}
                className={clsx(
                  'inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-all duration-150 active:scale-[0.98]',
                  variant === 'danger'
                    ? 'bg-[#C2410C] text-white hover:bg-[#9A3412]'
                    : 'bg-[#0F5132] text-white hover:bg-[#065F46]'
                )}
              >
                {loading ? 'Processing…' : confirmLabel}
              </button>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
