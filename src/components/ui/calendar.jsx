import * as React from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { cn } from '@/lib/utils';
import { buttonVariants } from '@/components/ui/button';

const WEEKDAYS = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];

const toDate = (val) => {
  if (!val) return null;
  if (val instanceof Date) return Number.isNaN(val.getTime()) ? null : val;
  if (typeof val === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(val)) {
    const [y, m, d] = val.split('-').map(Number);
    return new Date(y, m - 1, d);
  }
  const parsed = new Date(val);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
};

const isSameDay = (a, b) =>
  Boolean(a && b) &&
  a.getFullYear() === b.getFullYear() &&
  a.getMonth() === b.getMonth() &&
  a.getDate() === b.getDate();

/**
 * Shadcn-style Calendar component (no Clear button).
 */
export function Calendar({
  className,
  selected,
  onSelect,
  showOutsideDays = true,
  showTodayFooter = true,
  disabled,
}) {
  const selectedDate = React.useMemo(() => toDate(selected), [selected]);
  const today = React.useMemo(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), now.getDate());
  }, []);

  const [viewMonth, setViewMonth] = React.useState(() => {
    const base = selectedDate || today;
    return new Date(base.getFullYear(), base.getMonth(), 1);
  });

  React.useEffect(() => {
    if (selectedDate) {
      setViewMonth(new Date(selectedDate.getFullYear(), selectedDate.getMonth(), 1));
    }
  }, [selectedDate?.getFullYear(), selectedDate?.getMonth()]);

  const year = viewMonth.getFullYear();
  const month = viewMonth.getMonth();
  const firstDayOfMonth = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const daysInPrevMonth = new Date(year, month, 0).getDate();

  const cells = [];
  for (let i = firstDayOfMonth - 1; i >= 0; i -= 1) {
    cells.push({
      date: new Date(year, month - 1, daysInPrevMonth - i),
      outside: true,
    });
  }
  for (let d = 1; d <= daysInMonth; d += 1) {
    cells.push({
      date: new Date(year, month, d),
      outside: false,
    });
  }
  const trailing = 42 - cells.length;
  for (let d = 1; d <= trailing; d += 1) {
    cells.push({
      date: new Date(year, month + 1, d),
      outside: true,
    });
  }

  const monthLabel = viewMonth.toLocaleDateString('en-US', {
    month: 'long',
    year: 'numeric',
  });

  return (
    <div className={cn('p-2.5 w-[264px] select-none font-sans', className)}>
      {/* Month Header */}
      <div className="flex items-center justify-between mb-2">
        <button
          type="button"
          onClick={() => setViewMonth(new Date(year, month - 1, 1))}
          className={cn(
            buttonVariants({ variant: 'outline', size: 'icon' }),
            'h-7 w-7 rounded-lg p-0 opacity-80 hover:opacity-100'
          )}
          aria-label="Previous month"
        >
          <ChevronLeft className="h-4 w-4" />
        </button>
        <div className="text-xs font-bold text-slate-900 dark:text-white tracking-tight">
          {monthLabel}
        </div>
        <button
          type="button"
          onClick={() => setViewMonth(new Date(year, month + 1, 1))}
          className={cn(
            buttonVariants({ variant: 'outline', size: 'icon' }),
            'h-7 w-7 rounded-lg p-0 opacity-80 hover:opacity-100'
          )}
          aria-label="Next month"
        >
          <ChevronRight className="h-4 w-4" />
        </button>
      </div>

      {/* Weekday Labels */}
      <div className="grid grid-cols-7 mb-0.5">
        {WEEKDAYS.map((day) => (
          <div
            key={day}
            className="h-6 flex items-center justify-center text-[11px] font-semibold text-slate-400 dark:text-slate-500"
          >
            {day}
          </div>
        ))}
      </div>

      {/* Day Grid */}
      <div className="grid grid-cols-7 gap-y-0.5">
        {cells.map(({ date, outside }) => {
          const isSelected = isSameDay(date, selectedDate);
          const isToday = isSameDay(date, today);
          const isDisabled = typeof disabled === 'function' ? disabled(date) : false;

          if (outside && !showOutsideDays) {
            return <div key={date.toISOString()} className="h-7 w-7" />;
          }

          return (
            <div key={date.toISOString()} className="flex items-center justify-center">
              <button
                type="button"
                disabled={isDisabled}
                onClick={() => onSelect?.(date)}
                className={cn(
                  buttonVariants({ variant: 'ghost', size: 'icon' }),
                  'h-7 w-7 rounded-lg p-0 text-xs font-medium tabular-nums',
                  outside && 'text-slate-400/70 dark:text-slate-600',
                  isToday &&
                  !isSelected &&
                  'bg-slate-100 dark:bg-white/10 text-slate-900 dark:text-white font-bold ring-1 ring-[#A4A77E]/60',
                  isSelected &&
                  'bg-[#5A633C] text-white hover:bg-[#4E5637] hover:text-white dark:bg-[#A4A77E] dark:text-[#121417] dark:hover:bg-[#B4B78E] font-bold shadow-xs',
                  isDisabled && 'opacity-40 pointer-events-none'
                )}
              >
                {date.getDate()}
              </button>
            </div>
          );
        })}
      </div>

      {/* Today Footer (No Clear Button) */}
      {showTodayFooter && (
        <div className="mt-2 pt-2 border-t border-slate-200/80 dark:border-white/10 flex items-center justify-end">
          <button
            type="button"
            onClick={() => {
              setViewMonth(new Date(today.getFullYear(), today.getMonth(), 1));
              onSelect?.(today);
            }}
            className="px-2.5 py-1 rounded-lg text-[11px] font-semibold text-[#5A633C] dark:text-[#A4A77E] hover:bg-[#F3F5EC] dark:hover:bg-[#A4A77E]/15 transition-colors cursor-pointer"
          >
            Today
          </button>
        </div>
      )}
    </div>
  );
}
