import React from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { AlertTriangle, X } from 'lucide-react';

interface ConfirmDialogProps {
  open: boolean;
  title: string;
  description: string;
  confirmLabel?: string;
  cancelLabel?: string;
  danger?: boolean;
  busy?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

export const ConfirmDialog: React.FC<ConfirmDialogProps> = ({
  open,
  title,
  description,
  confirmLabel = 'تأیید و ادامه',
  cancelLabel = 'انصراف',
  danger = true,
  busy = false,
  onConfirm,
  onCancel,
}) => {
  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onCancel}
            className="absolute inset-0 bg-black/70 backdrop-blur-sm"
          />
          <motion.div
            role="dialog"
            aria-modal="true"
            initial={{ opacity: 0, scale: 0.96, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 8 }}
            transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
            className="relative z-10 w-full max-w-md rounded-2xl bg-[#141824] border border-white/10 p-6 shadow-2xl"
          >
            <div className="flex items-start justify-between gap-4">
              <div className="flex items-start gap-3">
                <div
                  className={`mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
                    danger ? 'bg-[#FF6B7A]/15 text-[#FF6B7A]' : 'bg-[#536DFF]/15 text-[#536DFF]'
                  }`}
                >
                  <AlertTriangle className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="text-base font-semibold text-[#F5F7FF]">{title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-[#9299AD]">{description}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={onCancel}
                aria-label="بستن"
                className="rounded-lg p-1.5 text-[#9299AD] hover:bg-white/5 hover:text-[#F5F7FF] transition-colors"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-6 flex items-center justify-end gap-3">
              <button
                type="button"
                disabled={busy}
                onClick={onCancel}
                className="rounded-xl px-4 py-2 text-sm font-medium text-[#9299AD] hover:bg-white/5 hover:text-[#F5F7FF] transition-colors whitespace-nowrap"
              >
                {cancelLabel}
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={onConfirm}
                className={`rounded-xl px-4 py-2 text-sm font-semibold text-white transition-all whitespace-nowrap disabled:opacity-60 ${
                  danger
                    ? 'bg-[#D93D4E] hover:bg-[#E54859]'
                    : 'bg-[#536DFF] hover:bg-[#647BFF]'
                }`}
              >
                {busy ? 'در حال انجام...' : confirmLabel}
              </button>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};
