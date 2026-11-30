import React from 'react';

const BADGE_VARIANTS = {
  olive: {
    pill: 'bg-[#F3F5EC] text-[#4E5637] border-[#A4A77E]/60 dark:bg-[#A4A77E]/15 dark:text-[#C5CAB0] dark:border-[#A4A77E]/40',
    dot: 'bg-[#73784F] dark:bg-[#A4A77E]',
  },
  blue: {
    pill: 'bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-950/40 dark:text-blue-300 dark:border-blue-900/50',
    dot: 'bg-blue-500',
  },
  amber: {
    pill: 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-900/50',
    dot: 'bg-amber-500',
  },
  purple: {
    pill: 'bg-purple-50 text-purple-700 border-purple-200 dark:bg-purple-950/40 dark:text-purple-300 dark:border-purple-900/50',
    dot: 'bg-purple-500',
  },
  emerald: {
    pill: 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-400 dark:border-emerald-900/50',
    dot: 'bg-emerald-500',
  },
  red: {
    pill: 'bg-red-50 text-red-700 border-red-200 dark:bg-red-950/40 dark:text-red-400 dark:border-red-900/50',
    dot: 'bg-red-500',
  },
  slate: {
    pill: 'bg-slate-100 text-slate-600 border-slate-200 dark:bg-slate-800/60 dark:text-slate-400 dark:border-slate-700',
    dot: 'bg-slate-400',
  },
};

/**
 * BadgePill
 * Compact pill with optional colored dot and theme-aligned color variants.
 */
export const BadgePill = ({
  children,
  variant = 'slate', // 'olive' | 'blue' | 'amber' | 'purple' | 'emerald' | 'red' | 'slate'
  dot = true,
  className = '',
}) => {
  const style = BADGE_VARIANTS[variant] || BADGE_VARIANTS.slate;

  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[10.5px] font-medium font-sans border whitespace-nowrap ${style.pill} ${className}`}
    >
      {dot && <span className={`w-1.5 h-1.5 rounded-full flex-shrink-0 ${style.dot}`} />}
      <span>{children}</span>
    </span>
  );
};
