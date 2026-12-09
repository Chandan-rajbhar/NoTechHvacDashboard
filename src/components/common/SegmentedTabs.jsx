import React from 'react';

/**
 * SegmentedTabs
 * Reusable pill-style segmented sub-tabs bar matching Customer Details navigation UI.
 */
export const SegmentedTabs = ({
  tabs = [],
  activeTab,
  onChange,
  className = '',
}) => {
  return (
    <div
      role="tablist"
      className={`p-1 bg-white dark:bg-[#1A1D21] border border-slate-200/90 dark:border-white/10 rounded-xl inline-flex items-center gap-1 overflow-x-auto scrollbar-none max-w-full shadow-2xs ${className}`}
    >
      {tabs.map((tab) => {
        const Icon = tab.icon;
        const isActive = activeTab === tab.id;
        const label = tab.title || tab.label;

        return (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={isActive}
            onClick={() => onChange?.(tab.id)}
            className={`group relative flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold tracking-tight whitespace-nowrap border transition-colors duration-150 cursor-pointer ${
              isActive
                ? 'bg-[#5A633C] dark:bg-[#A4A77E] text-white dark:text-[#121417] border-[#5A633C] dark:border-[#A4A77E] shadow-xs'
                : 'bg-transparent text-slate-600 dark:text-slate-400 border-transparent hover:text-slate-900 dark:hover:text-white hover:bg-[#F3F5F0] dark:hover:bg-[#232721]'
            }`}
          >
            {Icon && (
              <Icon
                className={`w-3.5 h-3.5 flex-shrink-0 transition-colors ${
                  isActive
                    ? 'text-white dark:text-[#121417]'
                    : 'text-slate-400 dark:text-slate-500 group-hover:text-[#5A633C] dark:group-hover:text-[#A4A77E]'
                }`}
              />
            )}
            <span className="font-sans">{label}</span>
            {tab.badge !== undefined && tab.badge !== null && tab.badge !== '' && (
              <span
                className={`text-[10px] font-semibold px-1.5 py-0.5 rounded-full border border-transparent leading-none transition-colors ${
                  isActive
                    ? 'bg-white/20 text-white dark:bg-black/15 dark:text-[#121417]'
                    : 'bg-slate-200/70 text-slate-600 dark:bg-white/10 dark:text-slate-300'
                }`}
              >
                {tab.badge}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
};
