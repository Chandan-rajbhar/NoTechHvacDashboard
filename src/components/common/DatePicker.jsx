import React, { useState, useRef, useEffect, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { Calendar as CalendarIcon, ChevronLeft, ChevronRight } from 'lucide-react';
import { Calendar } from '../ui/calendar';
import { IconButton } from './IconButton';

const toIsoDate = (dt) =>
  `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;

const getLocalTodayIso = () => toIsoDate(new Date());

const shiftIsoDate = (isoDate, deltaDays) => {
  const [y, m, d] = String(isoDate || getLocalTodayIso())
    .split('-')
    .map(Number);
  return toIsoDate(new Date(y, (m || 1) - 1, (d || 1) + deltaDays));
};

const formatDateLabel = (isoDate, relativeLabels = true) => {
  const todayIso = getLocalTodayIso();
  if (relativeLabels) {
    if (isoDate === todayIso) return 'Today';
    if (isoDate === shiftIsoDate(todayIso, 1)) return 'Tomorrow';
    if (isoDate === shiftIsoDate(todayIso, -1)) return 'Yesterday';
  }
  const [y, m, d] = String(isoDate || todayIso).split('-').map(Number);
  const dt = new Date(y, (m || 1) - 1, d || 1);
  return dt.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
};

/**
 * Reusable DatePicker with shadcn Calendar popover (and optional day arrows).
 * Never shows a Clear button; keeps a valid date selected.
 */
export const DatePicker = ({
  value,
  onChange,
  showArrows = false,
  relativeLabels = true,
  align = 'right', // 'left' | 'right'
  className = '',
}) => {
  const [open, setOpen] = useState(false);
  const [coords, setCoords] = useState({ top: 0, left: 0 });
  const triggerRef = useRef(null);
  const popoverRef = useRef(null);

  const currentIso = value || getLocalTodayIso();

  const updatePosition = useCallback(() => {
    if (!triggerRef.current) return;
    const rect = triggerRef.current.getBoundingClientRect();
    const popoverWidth = 272;
    const popoverHeight = 330;
    const spaceBelow = window.innerHeight - rect.bottom;
    const openAbove = spaceBelow < popoverHeight && rect.top > spaceBelow;

    const top = openAbove
      ? Math.max(8, rect.top - popoverHeight - 6)
      : Math.min(window.innerHeight - popoverHeight - 8, rect.bottom + 6);

    let left = align === 'right' ? rect.right - popoverWidth : rect.left;
    left = Math.max(8, Math.min(left, window.innerWidth - popoverWidth - 8));

    setCoords({ top, left });
  }, [align]);

  useEffect(() => {
    if (!open) return;
    updatePosition();

    const handleOutside = (e) => {
      if (
        triggerRef.current?.contains(e.target) ||
        popoverRef.current?.contains(e.target)
      ) {
        return;
      }
      setOpen(false);
    };

    const handleKey = (e) => {
      if (e.key === 'Escape') setOpen(false);
    };

    window.addEventListener('mousedown', handleOutside);
    window.addEventListener('keydown', handleKey);
    window.addEventListener('resize', updatePosition);
    window.addEventListener('scroll', updatePosition, true);

    return () => {
      window.removeEventListener('mousedown', handleOutside);
      window.removeEventListener('keydown', handleKey);
      window.removeEventListener('resize', updatePosition);
      window.removeEventListener('scroll', updatePosition, true);
    };
  }, [open, updatePosition]);

  const handleSelectDate = (dt) => {
    if (!dt) return;
    onChange?.(toIsoDate(dt));
    setOpen(false);
  };

  return (
    <div className={`inline-flex items-center gap-1.5 ${className}`}>
      {showArrows && (
        <IconButton
          icon={ChevronLeft}
          size="md"
          onClick={() => onChange?.(shiftIsoDate(currentIso, -1))}
          title="Previous day"
          aria-label="Previous day"
        />
      )}

      <button
        ref={triggerRef}
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        className="inline-flex items-center justify-center h-9 px-3 rounded-xl border border-slate-300 dark:border-[#383E47] bg-white dark:bg-[#1A1D21] text-xs font-semibold text-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-[#252A30] shadow-2xs transition-colors min-w-[110px] cursor-pointer"
        title="Select date"
        aria-expanded={open}
      >
        <CalendarIcon className="w-3.5 h-3.5 text-[#5A633C] dark:text-[#A4A77E] mr-2 flex-shrink-0" />
        <span className="font-sans tabular-nums whitespace-nowrap">
          {formatDateLabel(currentIso, relativeLabels)}
        </span>
      </button>

      {showArrows && (
        <IconButton
          icon={ChevronRight}
          size="md"
          onClick={() => onChange?.(shiftIsoDate(currentIso, 1))}
          title="Next day"
          aria-label="Next day"
        />
      )}

      {open &&
        createPortal(
          <div
            ref={popoverRef}
            style={{ top: coords.top, left: coords.left }}
            className="fixed z-[120] rounded-2xl border border-slate-200 dark:border-[#383E47] bg-white dark:bg-[#1A1D21] shadow-xl animate-fade-in"
          >
            <Calendar
              selected={currentIso}
              onSelect={handleSelectDate}
              showTodayFooter
            />
          </div>,
          document.body
        )}
    </div>
  );
};
