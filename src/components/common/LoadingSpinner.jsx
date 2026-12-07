import React from 'react';
import { Loader2 } from 'lucide-react';
import { cn } from '@/lib/utils';

const SIZE_CLASSES = {
  sm: 'w-4 h-4',
  md: 'w-8 h-8',
  lg: 'w-10 h-10',
};

/**
 * Reusable loading spinner component with optional label and centered container mode.
 */
export const LoadingSpinner = ({
  size = 'md',
  label,
  centered = false,
  className = '',
}) => {
  if (!centered) {
    return (
      <span
        className={cn(
          'inline-flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400 font-sans',
          className
        )}
      >
        <Loader2
          className={cn(
            'animate-spin text-[#5A633C] dark:text-[#A4A77E] flex-shrink-0',
            SIZE_CLASSES[size] || SIZE_CLASSES.md
          )}
        />
        {label && <span>{label}</span>}
      </span>
    );
  }

  return (
    <div
      className={cn(
        'flex flex-col items-center justify-center w-full h-full min-h-[120px] gap-2.5 text-xs font-medium text-slate-500 dark:text-slate-400 font-sans',
        className
      )}
    >
      <Loader2
        className={cn(
          'animate-spin text-[#5A633C] dark:text-[#A4A77E] flex-shrink-0',
          SIZE_CLASSES[size] || SIZE_CLASSES.md
        )}
      />
      {label && <span>{label}</span>}
    </div>
  );
};
