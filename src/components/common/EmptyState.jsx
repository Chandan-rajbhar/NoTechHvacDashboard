import React from 'react';

/**
 * EmptyState
 * Centered icon + title + helper text for empty tables and empty detail tabs.
 */
export const EmptyState = ({
  icon: Icon,
  title = 'No records found',
  message,
  action,
  dashed = false,
  className = '',
}) => {
  return (
    <div
      className={`flex flex-col items-center justify-center text-center max-w-sm mx-auto ${
        dashed
          ? 'max-w-none p-10 rounded-xl border border-dashed border-slate-200 dark:border-[#383E47]'
          : ''
      } ${className}`}
    >
      {Icon && (
        <div className="w-12 h-12 rounded-2xl bg-slate-100 dark:bg-slate-800 text-slate-400 flex items-center justify-center mb-3">
          <Icon className="w-6 h-6" />
        </div>
      )}
      {title && (
        <h3 className="text-sm font-bold text-slate-800 dark:text-white mb-1">
          {title}
        </h3>
      )}
      {message && (
        <p className="text-xs text-slate-500 dark:text-slate-400">
          {message}
        </p>
      )}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
};
