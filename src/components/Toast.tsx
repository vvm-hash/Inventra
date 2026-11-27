'use client';
import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { CheckCircle2, XCircle, AlertTriangle, Info, X } from 'lucide-react';
import { clsx } from 'clsx';

export type ToastType = 'success' | 'error' | 'warning' | 'info';

interface ToastItem {
  id: number;
  message: string;
  type: ToastType;
}

type Listener = (items: ToastItem[]) => void;

let counter = 0;
let toastQueue: ToastItem[] = [];
const listeners = new Set<Listener>();

function emit() {
  listeners.forEach((l) => l([...toastQueue]));
}

export function showToast(message: string, type: ToastType = 'success') {
  const id = ++counter;
  toastQueue = [...toastQueue, { id, message, type }];
  emit();
  setTimeout(() => {
    dismissToast(id);
  }, 4200);
}

export function dismissToast(id: number) {
  toastQueue = toastQueue.filter((t) => t.id !== id);
  emit();
}

const icons = {
  success: CheckCircle2,
  error: XCircle,
  warning: AlertTriangle,
  info: Info,
};

const styles = {
  success: 'bg-[#ECFDF5] border-[#A7F3D0] text-[#065F46]',
  error: 'bg-[#FFF7ED] border-[#FED7AA] text-[#9A3412]',
  warning: 'bg-[#FFFBEB] border-[#FDE68A] text-[#92400E]',
  info: 'bg-[#F0F9FF] border-[#BAE6FD] text-[#0C4A6E]',
};

export function ToastContainer() {
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  useEffect(() => {
    listeners.add(setToasts);
    return () => {
      listeners.delete(setToasts);
    };
  }, []);

  return (
    <div className="fixed bottom-5 right-5 z-[100] flex flex-col gap-2 pointer-events-none">
      <AnimatePresence mode="popLayout">
        {toasts.map((t) => {
          const Icon = icons[t.type];
          return (
            <motion.div
              key={t.id}
              layout
              initial={{ opacity: 0, y: 18, scale: 0.94 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, x: 36, scale: 0.94 }}
              transition={{ type: 'spring', stiffness: 420, damping: 28 }}
              className={clsx(
                'pointer-events-auto relative overflow-hidden flex items-start gap-3 px-4 py-3 rounded-xl border shadow-card text-sm font-medium max-w-sm',
                styles[t.type]
              )}
            >
              <Icon size={16} className="mt-0.5 shrink-0" />
              <span className="flex-1">{t.message}</span>
              <button
                type="button"
                onClick={() => dismissToast(t.id)}
                className="shrink-0 opacity-60 hover:opacity-100 transition-opacity"
              >
                <X size={14} />
              </button>
              <motion.div
                initial={{ scaleX: 1 }}
                animate={{ scaleX: 0 }}
                transition={{ duration: 4.2, ease: 'linear' }}
                className="absolute bottom-0 left-0 right-0 h-[2px] bg-current opacity-25 origin-left"
              />
            </motion.div>
          );
        })}
      </AnimatePresence>
    </div>
  );
}
