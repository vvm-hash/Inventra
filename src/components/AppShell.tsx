'use client';
import { useEffect, useState } from 'react';
import { AnimatePresence, motion, MotionConfig } from 'framer-motion';
import { Menu, Package, Search } from 'lucide-react';
import Sidebar from './Sidebar';
import CommandPalette from './CommandPalette';
import { ToastContainer } from './Toast';

export default function AppShell({ children }: { children: React.ReactNode }) {
  const [cmdOpen, setCmdOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCmdOpen((o) => !o);
      }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, []);

  return (
    <MotionConfig reducedMotion="user">
      <div className="flex h-screen overflow-hidden bg-[#F8F7F4]">
        {/* Desktop Sidebar */}
        <div className="hidden lg:block h-full">
          <Sidebar onOpenSearch={() => setCmdOpen(true)} />
        </div>

        {/* Mobile Slide-Over Sidebar */}
        <AnimatePresence>
          {mobileMenuOpen && (
            <div className="fixed inset-0 z-50 lg:hidden flex">
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                onClick={() => setMobileMenuOpen(false)}
                className="absolute inset-0 bg-black/45 backdrop-blur-[2px]"
              />
              <motion.div
                initial={{ x: '-100%' }}
                animate={{ x: 0 }}
                exit={{ x: '-100%' }}
                transition={{ type: 'spring', stiffness: 380, damping: 34 }}
                className="relative z-10 h-full"
              >
                <Sidebar
                  mobile
                  onNavigate={() => setMobileMenuOpen(false)}
                  onOpenSearch={() => {
                    setMobileMenuOpen(false);
                    setCmdOpen(true);
                  }}
                />
              </motion.div>
            </div>
          )}
        </AnimatePresence>

        {/* Main Content */}
        <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
          {/* Mobile Top Bar */}
          <div className="lg:hidden flex items-center justify-between px-4 py-3 bg-[#0F1419] text-white border-b border-[#1E2A35] shrink-0">
            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={() => setMobileMenuOpen(true)}
                aria-label="Open menu"
                className="p-1.5 rounded-lg hover:bg-white/10"
              >
                <Menu size={18} />
              </button>
              <div className="flex items-center gap-2">
                <div className="w-6 h-6 rounded-md bg-[#10B981] flex items-center justify-center">
                  <Package size={13} className="text-[#0F1419]" strokeWidth={2.5} />
                </div>
                <span className="font-semibold text-sm">Inventra</span>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setCmdOpen(true)}
              className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#161D24] border border-[#24303C] text-xs text-[#9CA3AF]"
            >
              <Search size={12} />
              <span>Search</span>
            </button>
          </div>

          <main className="flex-1 overflow-y-auto">{children}</main>
        </div>
      </div>

      <CommandPalette open={cmdOpen} onClose={() => setCmdOpen(false)} />
      <ToastContainer />
    </MotionConfig>
  );
}
