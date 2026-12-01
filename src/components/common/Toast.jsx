import React from 'react';
import { CheckCircle2, AlertCircle, AlertTriangle, Info, X } from 'lucide-react';
import { useApp } from '../../context/AppContext';

const TOAST_VARIANTS = {
  success: {
    label: 'Success',
    icon: CheckCircle2,
    container: 'bg-[#F8FAF6]/95 dark:bg-[#222720]/95 border-[#A4A77E]/45 dark:border-[#A4A77E]/30',
    iconWrap: 'bg-[#A4A77E]/20 text-[#555E38] dark:text-[#C5CAB0]',
    labelColor: 'text-[#555E38] dark:text-[#C5CAB0]',
  },
  error: {
    label: 'Error',
    icon: AlertCircle,
    container: 'bg-[#FDF4F3]/95 dark:bg-[#2B1F20]/95 border-[#B4443C]/35 dark:border-[#B4443C]/40',
    iconWrap: 'bg-[#B4443C]/12 text-[#B4443C] dark:text-[#E07A73]',
    labelColor: 'text-[#B4443C] dark:text-[#E07A73]',
  },
  warning: {
    label: 'Warning',
    icon: AlertTriangle,
    container: 'bg-[#FFFBEB]/95 dark:bg-[#2B251B]/95 border-amber-400/40 dark:border-amber-500/30',
    iconWrap: 'bg-amber-500/15 text-amber-700 dark:text-amber-400',
    labelColor: 'text-amber-700 dark:text-amber-400',
  },
  info: {
    label: 'Notice',
    icon: Info,
    container: 'bg-[#F6F8FA]/95 dark:bg-[#1E2228]/95 border-slate-300/80 dark:border-[#383E47]',
    iconWrap: 'bg-slate-200/80 dark:bg-[#2A2F37] text-slate-700 dark:text-slate-300',
    labelColor: 'text-slate-600 dark:text-slate-300',
  },
};

/**
 * Global Toast Container and Alert Notification Item (Top-Right)
 */
export const ToastContainer = () => {
  const { toasts, removeToast } = useApp();

  if (!toasts || toasts.length === 0) return null;

  return (
    <div
      aria-live="polite"
      className="fixed top-5 right-5 z-[100] flex flex-col gap-2.5 w-[calc(100vw-2.5rem)] max-w-sm pointer-events-none font-sans"
    >
      {toasts.map((toast) => {
        const variant = TOAST_VARIANTS[toast.type] || TOAST_VARIANTS.success;
        const Icon = variant.icon;

        return (
          <div
            key={toast.id}
            role="status"
            className={`pointer-events-auto flex items-start gap-3 p-3.5 rounded-2xl backdrop-blur-md border shadow-lg text-slate-800 dark:text-slate-100 transition-all animate-fade-in ${variant.container}`}
          >
            <div
              className={`w-8 h-8 rounded-xl flex items-center justify-center flex-shrink-0 ${variant.iconWrap}`}
            >
              <Icon className="w-4 h-4" />
            </div>

            <div className="flex-1 min-w-0 pt-0.5">
              <p className={`font-sans text-xs font-semibold leading-tight ${variant.labelColor}`}>
                {variant.label}
              </p>
              <p className="font-sans text-xs font-medium text-slate-700 dark:text-slate-200 mt-0.5 leading-snug break-words">
                {toast.message}
              </p>
            </div>

            <button
              type="button"
              onClick={() => removeToast(toast.id)}
              aria-label="Dismiss notification"
              className="text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 p-1 rounded-lg hover:bg-black/5 dark:hover:bg-white/10 transition-colors flex-shrink-0"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        );
      })}
    </div>
  );
};
