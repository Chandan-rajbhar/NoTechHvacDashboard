import React from 'react';

/**
 * SectionCard
 * Reusable card container:
 * - 'section' (default): inner form/detail section card with optional uppercase mono title
 * - 'elevated': 3D raised card matching KpiCard elevation
 */
export const SectionCard = ({
  title,
  action,
  variant = 'section', // 'section' | 'elevated'
  children,
  className = '',
}) => {
  const baseClass =
    variant === 'elevated'
      ? 'water-card rounded-2xl p-5 border border-slate-200 border-b-[4px] border-b-slate-300/90 dark:border-white/15 dark:border-b-black/80 ring-1 ring-inset ring-white dark:ring-white/15 shadow-[0_14px_28px_-6px_rgba(15,23,42,0.14),0_6px_12px_-3px_rgba(15,23,42,0.08)] dark:shadow-[0_18px_36px_-8px_rgba(0,0,0,0.75),0_6px_14px_-3px_rgba(0,0,0,0.55)]'
      : 'p-4 rounded-2xl border border-slate-200 dark:border-[#383E47] bg-slate-50/70 dark:bg-[#1E2228] space-y-4';

  return (
    <div className={`${baseClass} ${className}`}>
      {(title || action) && (
        <div className="flex items-center justify-between gap-2">
          {title && (
            <p className="font-mono text-[10.5px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              {title}
            </p>
          )}
          {action}
        </div>
      )}
      {children}
    </div>
  );
};
