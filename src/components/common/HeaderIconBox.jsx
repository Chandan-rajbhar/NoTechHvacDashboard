import React from 'react';

/**
 * HeaderIconBox
 * Standardized olive-tinted w-12 h-12 icon container for PageHeader.
 */
export const HeaderIconBox = ({
  icon: Icon,
  size = 'md', // 'md' (w-11 h-11) | 'lg' (w-12 h-12)
  className = '',
  iconClassName = 'w-5 h-5',
}) => {
  if (!Icon) return null;
  const sizeClass = size === 'lg' ? 'w-12 h-12' : 'w-11 h-11';

  return (
    <div
      className={`${sizeClass} rounded-xl bg-[#A4A77E]/20 text-[#555D50] dark:text-[#BFC399] border border-[#A4A77E]/30 flex items-center justify-center flex-shrink-0 ${className}`}
    >
      <Icon className={iconClassName} />
    </div>
  );
};
