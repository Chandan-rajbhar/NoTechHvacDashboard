import React from 'react';
import { Loader2 } from 'lucide-react';

const VARIANT_CLASSES = {
  primary: 'clean-pill-active shadow-sm',
  secondary:
    'border border-slate-300 dark:border-[#383E47] bg-white dark:bg-[#1A1D21] text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-[#252A30] shadow-2xs',
  danger:
    'bg-[#B4443C] hover:bg-[#9E3932] text-white border border-[#B4443C] shadow-sm',
  ghost:
    'bg-transparent text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/10',
};

const SIZE_CLASSES = {
  sm: 'px-3 py-1.5 text-xs rounded-xl gap-1.5',
  md: 'px-4 py-2 text-xs rounded-xl gap-2',
  lg: 'px-5 py-2.5 text-xs sm:text-sm rounded-xl gap-2',
};

/**
 * Button
 * Standardized action button with theme-aligned variants, sizes, icon, and loading state.
 */
export const Button = React.forwardRef(
  (
    {
      children,
      variant = 'primary',
      size = 'md',
      icon: Icon,
      loading = false,
      disabled = false,
      type = 'button',
      className = '',
      ...props
    },
    ref
  ) => {
    const isDisabled = disabled || loading;

    return (
      <button
        ref={ref}
        type={type}
        disabled={isDisabled}
        className={`inline-flex items-center justify-center font-semibold transition-all cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${
          VARIANT_CLASSES[variant] || VARIANT_CLASSES.primary
        } ${SIZE_CLASSES[size] || SIZE_CLASSES.md} ${className}`}
        {...props}
      >
        {loading ? (
          <Loader2 className="w-3.5 h-3.5 animate-spin flex-shrink-0" />
        ) : Icon ? (
          <Icon className="w-3.5 h-3.5 flex-shrink-0" />
        ) : null}
        {children}
      </button>
    );
  }
);

Button.displayName = 'Button';
