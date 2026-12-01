import * as React from 'react';
import { ChevronLeft, ChevronRight, MoreHorizontal } from 'lucide-react';

import { cn } from '@/lib/utils';
import { buttonVariants } from '@/components/ui/button';

function Pagination({ className, ...props }) {
  return (
    <nav
      role="navigation"
      aria-label="pagination"
      data-slot="pagination"
      className={cn('mx-auto flex w-full justify-center', className)}
      {...props}
    />
  );
}

function PaginationContent({ className, ...props }) {
  return (
    <ul
      data-slot="pagination-content"
      className={cn('flex flex-row items-center gap-1.5', className)}
      {...props}
    />
  );
}

function PaginationItem({ className, ...props }) {
  return <li data-slot="pagination-item" className={cn('', className)} {...props} />;
}

function PaginationLink({
  className,
  isActive,
  size = 'icon',
  disabled,
  ...props
}) {
  return (
    <button
      type="button"
      aria-current={isActive ? 'page' : undefined}
      data-slot="pagination-link"
      data-active={isActive}
      disabled={disabled}
      className={cn(
        buttonVariants({
          variant: 'outline',
          size,
        }),
        'h-8 min-w-8 px-2.5 text-xs rounded-lg border transition-colors cursor-pointer',
        isActive
          ? 'border-[#5A633C] dark:border-[#A4A77E] bg-[#5A633C] dark:bg-[#A4A77E] text-white dark:text-[#121417] font-semibold shadow-sm hover:bg-[#4B5331] dark:hover:bg-[#93966F] hover:text-white dark:hover:text-[#121417]'
          : 'border-slate-300/90 dark:border-[#383E47] bg-white dark:bg-[#1E2228] text-slate-700 dark:text-slate-200 font-medium shadow-2xs hover:bg-slate-50 dark:hover:bg-[#282D35] hover:border-slate-400/80',
        disabled && 'opacity-45 cursor-not-allowed pointer-events-none',
        className
      )}
      {...props}
    />
  );
}

function PaginationPrevious({
  className,
  ...props
}) {
  return (
    <PaginationLink
      aria-label="Go to previous page"
      size="sm"
      className={cn('gap-1 pl-2 pr-2.5 text-xs font-medium', className)}
      {...props}
    >
      <ChevronLeft className="h-3.5 w-3.5" />
      <span>Previous</span>
    </PaginationLink>
  );
}

function PaginationNext({
  className,
  ...props
}) {
  return (
    <PaginationLink
      aria-label="Go to next page"
      size="sm"
      className={cn('gap-1 pl-2.5 pr-2 text-xs font-medium', className)}
      {...props}
    >
      <span>Next</span>
      <ChevronRight className="h-3.5 w-3.5" />
    </PaginationLink>
  );
}

function PaginationEllipsis({
  className,
  ...props
}) {
  return (
    <span
      aria-hidden="true"
      data-slot="pagination-ellipsis"
      className={cn('flex h-7 w-7 items-center justify-center text-slate-400 dark:text-slate-500', className)}
      {...props}
    >
      <MoreHorizontal className="h-3.5 w-3.5" />
      <span className="sr-only">More pages</span>
    </span>
  );
}

export {
  Pagination,
  PaginationContent,
  PaginationEllipsis,
  PaginationItem,
  PaginationLink,
  PaginationNext,
  PaginationPrevious,
};
