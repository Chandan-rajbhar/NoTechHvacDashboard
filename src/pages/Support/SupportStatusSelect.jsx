import React, { useState } from 'react';
import { ChevronDown, Check } from 'lucide-react';
import { STATUS_OPTIONS } from './supportUtils';

export const InlineStatusSelect = ({ value, onChange }) => {
  const [open, setOpen] = useState(false);

  return (
    <div
      className="relative w-full"
      onMouseDown={(e) => e.stopPropagation()}
      onClick={(e) => e.stopPropagation()}
    >
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="w-full flex items-center justify-between px-3 py-1.5 rounded-xl border border-[#A4A77E] bg-white dark:bg-[#22262C] text-xs font-semibold text-slate-800 dark:text-slate-100 shadow-xs hover:bg-slate-50 dark:hover:bg-[#282D34] transition-colors cursor-pointer"
      >
        <span>{value}</span>
        <ChevronDown className={`w-3.5 h-3.5 text-[#A4A77E] transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>
      {open && (
        <div className="mt-1 w-full rounded-xl border border-slate-200/90 dark:border-white/10 bg-white dark:bg-[#1E2227] shadow-lg p-1 space-y-0.5">
          {STATUS_OPTIONS.map((opt) => {
            const active = opt === value;
            return (
              <button
                key={opt}
                type="button"
                onClick={() => {
                  setOpen(false);
                  onChange(opt);
                }}
                className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-xs transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#A4A77E]/20 text-[#4E5434] dark:text-[#D7DBB0] font-semibold'
                    : 'text-slate-700 dark:text-slate-300 hover:bg-[#A4A77E]/10 dark:hover:bg-white/5'
                }`}
              >
                <span>{opt}</span>
                {active && <Check className="w-3.5 h-3.5 text-[#A4A77E]" />}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
};
