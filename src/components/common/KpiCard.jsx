import React from 'react';

/**
 * KpiCard
 * Executive summary card for top dashboard stats
 * - Liquid water shine effect (sheen sweeps across on hover)
 * - Subtle gradient and translucent glass border
 * - Tabular numbers with clear hierarchy
 * - Flexible responsive subtext and trend badge
 */
export const KpiCard = ({
  title,
  value,
  subtext,
  icon: Icon,
  trend,
  trendType = 'neutral', // 'positive' | 'negative' | 'neutral' | 'alert'
  progress,
  tag,
  accent,
  compact = false,
  className = '',
  onClick,
}) => {
  const accentStyles = {
    olive: {
      card: 'border-t-2 border-t-[#A4A77E]',
      icon: 'bg-[#F3F5EC] text-[#4E5637] border border-[#A4A77E]/50 dark:bg-[#A4A77E]/15 dark:text-[#C5CAB0] dark:border-[#A4A77E]/40',
    },
    blue: {
      card: 'border-t-2 border-t-blue-500/80',
      icon: 'bg-blue-50 text-blue-600 border border-blue-200/80 dark:bg-blue-950/40 dark:text-blue-400 dark:border-blue-900/50',
    },
    amber: {
      card: 'border-t-2 border-t-amber-500/80',
      icon: 'bg-amber-50 text-amber-600 border border-amber-200/80 dark:bg-amber-950/40 dark:text-amber-400 dark:border-amber-900/50',
    },
    purple: {
      card: 'border-t-2 border-t-purple-500/80',
      icon: 'bg-purple-50 text-purple-600 border border-purple-200/80 dark:bg-purple-950/40 dark:text-purple-400 dark:border-purple-900/50',
    },
    emerald: {
      card: 'border-t-2 border-t-emerald-500/80',
      icon: 'bg-emerald-50 text-emerald-600 border border-emerald-200/80 dark:bg-emerald-950/40 dark:text-emerald-400 dark:border-emerald-900/50',
    },
  };
  const activeAccent = accent ? accentStyles[accent] : null;

  return (
    <div
      onClick={onClick}
      className={`water-card rounded-2xl ${compact ? 'p-4' : 'p-5'
        } border border-slate-200 border-b-[4px] border-b-slate-300/90 dark:border-white/15 dark:border-b-black/80 ring-1 ring-inset ring-white dark:ring-white/15 shadow-[0_14px_28px_-6px_rgba(15,23,42,0.14),0_6px_12px_-3px_rgba(15,23,42,0.08)] dark:shadow-[0_18px_36px_-8px_rgba(0,0,0,0.75),0_6px_14px_-3px_rgba(0,0,0,0.55)] ${activeAccent?.card || ''
        } ${onClick ? 'cursor-pointer' : ''
        } ${className}`}
    >
      {/* Top row: Label, tag & Icon with water pill */}
      <div className="flex items-start justify-between gap-2.5">
        <div className="min-w-0">
          <div className="flex items-center gap-1.5 flex-wrap">
            <span className="text-[11px] font-bold uppercase tracking-wider font-mono text-[#6D6E71] dark:text-[#8D8E92] truncate">
              {title}
            </span>
            {tag && (
              <span className="text-[9.5px] font-mono px-1.5 py-0.2 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 font-semibold flex-shrink-0">
                {tag}
              </span>
            )}
          </div>
          <div
            className={`${compact ? 'text-xl xl:text-2xl mt-0.5' : 'text-2xl xl:text-3xl mt-1'
              } font-extrabold text-[#121417] dark:text-white tracking-tight tabular-nums`}
          >
            {value}
          </div>
        </div>

        {Icon && (
          <div
            className={`${compact ? 'w-8 h-8' : 'w-10 h-10'
              } rounded-xl ${activeAccent?.icon || 'water-pill text-[#555D50] dark:text-[#BFC399]'
              } flex items-center justify-center flex-shrink-0 shadow-xs`}
          >
            <Icon className={compact ? 'w-4 h-4' : 'w-5 h-5'} />
          </div>
        )}
      </div>

      {/* Bottom row: Subtext or Trend */}
      {(subtext || trend || progress !== undefined) && (
        <div
          className={`${compact ? 'mt-3 pt-2.5' : 'mt-4 pt-3'
            } border-t border-slate-100/90 dark:border-white/5 flex items-center justify-between gap-2 text-xs`}
        >
          {subtext && (
            <span className="text-[#6D6E71] dark:text-[#8D8E92] text-[11px] truncate flex-1 font-medium">
              {subtext}
            </span>
          )}

          {trend && (
            <span
              className={`font-mono font-bold px-2 py-0.5 rounded-full text-[10px] whitespace-nowrap flex-shrink-0 shadow-2xs ${trendType === 'positive'
                ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-400 border border-emerald-200/50'
                : trendType === 'alert'
                  ? 'bg-red-50 text-red-700 dark:bg-red-950/40 dark:text-red-400 border border-red-200/50'
                  : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300 border border-slate-200/50'
                }`}
            >
              {trend}
            </span>
          )}
        </div>
      )}

      {/* Progress Bar */}
      {progress !== undefined && (
        <div className="mt-3">
          <div className="w-full bg-slate-100 dark:bg-slate-800 rounded-full h-1.5 overflow-hidden">
            <div
              className="bg-gradient-to-r from-[#868962] to-[#A4A77E] h-1.5 rounded-full transition-all duration-500 shadow-glow-green"
              style={{ width: `${Math.min(100, Math.max(0, progress))}%` }}
            />
          </div>
        </div>
      )}
    </div>
  );
};
