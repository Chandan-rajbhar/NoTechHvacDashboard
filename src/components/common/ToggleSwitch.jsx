import React from 'react';
import { cn } from '@/lib/utils';

const TRACK_SIZES = {
  sm: 'w-9 h-5',
  md: 'w-11 h-6',
};

const THUMB_SIZES = {
  sm: 'w-4 h-4',
  md: 'w-5 h-5',
};

const THUMB_TRANSLATE = {
  sm: 'translate-x-4',
  md: 'translate-x-5',
};

/**
 * Reusable accessible ToggleSwitch component.
 */
export const ToggleSwitch = ({
  checked = false,
  onChange,
  disabled = false,
  size = 'md', // 'sm' | 'md'
  label,
  ariaLabel,
  className = '',
}) => {
  const handleToggle = () => {
    if (disabled) return;
    onChange?.(!checked);
  };

  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={ariaLabel || label || 'Toggle'}
      disabled={disabled}
      onClick={handleToggle}
      className={cn(
        'inline-flex items-center gap-2 focus:outline-none disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer font-sans',
        className
      )}
    >
      <span
        className={cn(
          'relative inline-flex flex-shrink-0 items-center rounded-full p-0.5 transition-colors duration-200 border',
          TRACK_SIZES[size] || TRACK_SIZES.md,
          checked
            ? 'bg-[#5A633C] border-[#5A633C] dark:bg-[#A4A77E] dark:border-[#A4A77E]'
            : 'bg-slate-200 border-slate-300/80 dark:bg-[#2B3037] dark:border-[#383E47]'
        )}
      >
        <span
          className={cn(
            'inline-block rounded-full bg-white dark:bg-[#121417] shadow-xs transform transition-transform duration-200',
            THUMB_SIZES[size] || THUMB_SIZES.md,
            checked ? THUMB_TRANSLATE[size] || THUMB_TRANSLATE.md : 'translate-x-0'
          )}
        />
      </span>
      {label && (
        <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
          {label}
        </span>
      )}
    </button>
  );
};
