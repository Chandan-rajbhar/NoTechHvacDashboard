import React from 'react';
import { createPortal } from 'react-dom';
import { AlertTriangle } from 'lucide-react';
import { Button } from './Button';

/**
 * Reusable global confirmation modal rendered via portal.
 */
export const ConfirmModal = ({
  isOpen,
  onClose,
  onConfirm,
  title = 'Confirm Action',
  message = 'Are you sure you want to proceed?',
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  loadingLabel = 'Processing...',
  isLoading = false,
  variant = 'danger', // 'danger' | 'primary'
  icon: Icon = AlertTriangle,
}) => {
  if (!isOpen) return null;

  const isDanger = variant === 'danger';

  return createPortal(
    <div className="fixed inset-0 z-[90] flex items-center justify-center p-4">
      <div
        className="fixed inset-0 bg-black/45 backdrop-blur-[2px]"
        onClick={() => !isLoading && onClose?.()}
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="confirm-modal-title"
        className="relative z-10 w-full max-w-md rounded-2xl bg-white dark:bg-[#1E2228] border border-slate-200 dark:border-[#383E47] shadow-2xl p-6 sm:p-7 text-center animate-fade-in"
      >
        <div className="flex flex-col items-center">
          <div
            className={`w-12 h-12 rounded-2xl flex items-center justify-center mb-4 border ${
              isDanger
                ? 'bg-[#B4443C]/10 text-[#B4443C] dark:text-[#E89994] border-[#B4443C]/20'
                : 'bg-[#A4A77E]/20 text-[#5E633C] dark:text-[#C5CAB0] border-[#A4A77E]/30'
            }`}
          >
            <Icon className="w-6 h-6" />
          </div>

          <h3
            id="confirm-modal-title"
            className="font-bold text-base sm:text-lg text-slate-900 dark:text-white"
          >
            {title}
          </h3>
          <p className="text-xs sm:text-sm text-[#6D6E71] dark:text-[#8D8E92] mt-2 leading-relaxed max-w-sm">
            {message}
          </p>
        </div>

        <div className="grid grid-cols-2 gap-3 mt-6">
          <Button
            variant="secondary"
            size="md"
            disabled={isLoading}
            onClick={onClose}
            className="w-full"
          >
            {cancelLabel}
          </Button>
          <Button
            variant={isDanger ? 'danger' : 'primary'}
            size="md"
            loading={isLoading}
            onClick={onConfirm}
            className="w-full"
          >
            {isLoading ? loadingLabel : confirmLabel}
          </Button>
        </div>
      </div>
    </div>,
    document.body
  );
};
