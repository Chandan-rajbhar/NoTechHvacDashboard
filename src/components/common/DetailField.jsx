import React from 'react';

/**
 * DetailField
 * Label + value tile (p-3 rounded-xl) used in customer/user detail & profile pages.
 */
export const DetailField = ({
  label,
  value,
  children,
  mono = false,
  breakAll = false,
  className = '',
}) => {
  return (
    <div
      className={`p-3 rounded-xl bg-slate-50/70 dark:bg-[#1E2228]/70 border border-slate-200/60 dark:border-[#2E343D] ${className}`}
    >
      <span className="text-[#6D6E71] dark:text-[#8D8E92] block text-[10.5px] font-mono uppercase mb-1">
        {label}
      </span>
      {children ? (
        children
      ) : (
        <span
          className={`font-semibold text-slate-900 dark:text-white ${
            mono ? 'font-mono' : ''
          } ${breakAll ? 'break-all' : ''}`}
        >
          {value ?? '—'}
        </span>
      )}
    </div>
  );
};
