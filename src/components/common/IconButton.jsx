import React from 'react';

const ICON_VARIANT_CLASSES = {
  outline:
    'border border-slate-200 dark:border-white/10 bg-white dark:bg-[#22262C] text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-white/10 hover:text-slate-700 dark:hover:text-slate-200 shadow-2xs',
  olive:
    'border border-[#A4A77E]/40 dark:border-[#A4A77E]/30 bg-[#A4A77E]/20 text-[#555D50] dark:text-[#BFC399] hover:bg-[#A4A77E]/30 shadow-2xs',
  ghost:
    'bg-transparent text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-white/10 hover:text-slate-700 dark:hover:text-slate-200',
  danger:
    'border border-slate-200 dark:border-white/10 bg-white dark:bg-[#22262C] text-slate-500 hover:text-red-600 hover:border-red-200 hover:bg-red-50/70 dark:text-slate-400 dark:hover:text-red-400 dark:hover:bg-red-950/30 shadow-2xs',
};

const ICON_SIZE_CLASSES = {
  sm: 'w-8 h-8 rounded-xl',
  md: 'w-9 h-9 rounded-xl',
  lg: 'w-11 h-11 rounded-xl',
};

/**
 * IconButton
 * Standardized square/rounded icon-only button (Clear, Back, Copy, Row Actions).
 */
export const IconButton = React.forwardRef(
  (
    {
      icon: Icon,
      children,
      variant = 'outline',
      size = 'md',
      type = 'button',
      className = '',
      iconClassName = 'w-4 h-4',
      ...props
    },
    ref
  ) => {
    return (
      <button
        ref={ref}
        type={type}
        className={`inline-flex items-center justify-center flex-shrink-0 transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${
          ICON_VARIANT_CLASSES[variant] || ICON_VARIANT_CLASSES.outline
        } ${ICON_SIZE_CLASSES[size] || ICON_SIZE_CLASSES.md} ${className}`}
        {...props}
      >
        {Icon ? <Icon className={iconClassName} /> : children}
      </button>
    );
  }
);

IconButton.displayName = 'IconButton';
