import React from 'react';
import { Search, X } from 'lucide-react';
import { cn } from '../../lib/utils';

/**
 * Reusable global input field component supporting both standard form inputs
 * (with label, trailing action slot, and inline error) and search inputs
 * (with leading Search icon and trailing clear button).
 */
export const InputField = React.forwardRef(
  (
    {
      label,
      required,
      error,
      leftElement,
      rightElement,
      isSearch = false,
      onClear,
      multiline = false,
      rows = 3,
      size = 'md', // 'sm' (h-9) | 'md' (py-2) | 'lg' (h-11)
      containerClassName,
      className,
      value,
      ...props
    },
    ref
  ) => {
    const isSmall = size === 'sm';
    const isMedium = size === 'md';
    const showClear = isSearch && Boolean(value) && typeof onClear === 'function';
    const hasLeadingIcon = isSearch || Boolean(leftElement);
    const hasTrailing = Boolean(rightElement) || showClear;

    return (
      <div className={containerClassName}>
        {label && (
          <label className="block font-sans text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
            {label}
            {required && <span className="text-red-500 ml-0.5">*</span>}
          </label>
        )}
        <div className={hasLeadingIcon || hasTrailing ? 'relative' : undefined}>
          {isSearch ? (
            <Search
              className={cn(
                isSmall ? 'w-3.5 h-3.5 left-3' : 'w-4 h-4 left-3.5',
                'text-slate-400 absolute top-1/2 -translate-y-1/2 pointer-events-none'
              )}
            />
          ) : (
            leftElement
          )}
          {multiline ? (
            <textarea
              ref={ref}
              rows={rows}
              required={required}
              value={value}
              aria-invalid={!!error}
              className={cn(
                'w-full rounded-xl border bg-white dark:bg-[#22262C] text-slate-900 dark:text-white font-normal placeholder:font-sans placeholder:text-slate-400 dark:placeholder:text-slate-500 placeholder:font-normal shadow-2xs transition-all focus:outline-none focus:ring-2 px-3.5 py-2.5 text-sm',
                error
                  ? 'border-red-500 dark:border-red-500 hover:border-red-500 focus:border-red-500 focus:ring-red-500/20'
                  : 'border-slate-200 dark:border-white/10 focus:ring-[#A4A77E] focus:border-transparent',
                className
              )}
              {...props}
            />
          ) : (
            <input
              ref={ref}
              required={required}
              value={value}
              aria-invalid={!!error}
              className={cn(
                'w-full rounded-xl border bg-white dark:bg-[#22262C] text-slate-900 dark:text-white font-normal placeholder:font-sans placeholder:text-slate-400 dark:placeholder:text-slate-500 placeholder:font-normal shadow-2xs transition-all focus:outline-none focus:ring-2',
                isSmall
                  ? 'h-9 px-3 py-1.5 text-sm'
                  : isMedium
                  ? 'px-3.5 py-2 text-sm'
                  : 'h-11 px-3.5 py-2.5 text-sm',
                hasLeadingIcon && (isSmall ? 'pl-8' : 'pl-9'),
                hasTrailing && (isSmall ? 'pr-8' : 'pr-10'),
                error
                  ? 'border-red-500 dark:border-red-500 hover:border-red-500 focus:border-red-500 focus:ring-red-500/20'
                  : 'border-slate-200 dark:border-white/10 focus:ring-[#A4A77E] focus:border-transparent',
                className
              )}
              {...props}
            />
          )}
          {showClear && (
            <button
              type="button"
              onClick={onClear}
              title="Clear search"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 dark:hover:text-slate-200 dark:hover:bg-slate-700/60 transition-colors"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
          {rightElement}
        </div>
        {error && (
          <p className="mt-1 text-[11px] font-medium text-red-600 dark:text-red-400">
            {error}
          </p>
        )}
      </div>
    );
  }
);

InputField.displayName = 'InputField';
