import React from 'react';
import { Search, X } from 'lucide-react';

/**
 * SearchInput
 * Reusable search input matching the User Management DataTable search bar:
 * - Leading Search icon
 * - Crisp neutral border & focus ring (#A4A77E)
 * - Trailing cross (X) clear button when value is non-empty
 */
export const SearchInput = ({
  value = '',
  onChange,
  onClear,
  placeholder = 'Search...',
  size = 'sm', // 'sm' (h-9) | 'md' (py-2)
  className = '',
  inputClassName = '',
  ...props
}) => {
  const isSmall = size === 'sm';

  return (
    <div className={`relative flex-1 ${className}`}>
      <Search
        className={`${
          isSmall ? 'w-3.5 h-3.5 left-3' : 'w-4 h-4 left-3.5'
        } text-slate-400 absolute top-1/2 -translate-y-1/2 pointer-events-none`}
      />
      <input
        type="text"
        value={value}
        onChange={onChange}
        placeholder={placeholder}
        className={`w-full ${
          isSmall ? 'h-9 pl-8 pr-8 py-1.5 text-xs' : 'pl-9 pr-9 py-2 text-xs md:text-sm'
        } bg-white dark:bg-[#22262C] border border-slate-200 dark:border-white/10 rounded-xl text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-[#A4A77E] focus:border-transparent transition-all shadow-2xs ${inputClassName}`}
        {...props}
      />
      {value && (
        <button
          type="button"
          onClick={onClear}
          title="Clear search"
          className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 dark:hover:text-slate-200 dark:hover:bg-slate-700/60 transition-colors"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      )}
    </div>
  );
};
