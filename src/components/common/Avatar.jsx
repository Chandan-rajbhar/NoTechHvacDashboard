import React from 'react';

const AVATAR_SIZE_CLASSES = {
  sm: 'w-8 h-8 text-[10.5px]',
  md: 'w-12 h-12 text-sm',
  lg: 'w-16 h-16 text-xl',
  xl: 'w-20 h-20 text-2xl',
  '2xl': 'w-24 h-24 sm:w-28 sm:h-28 text-2xl sm:text-3xl',
};

const AVATAR_RADIUS_CLASSES = {
  full: 'rounded-full',
  xl: 'rounded-xl',
  '2xl': 'rounded-2xl',
};

/**
 * Avatar
 * Photo or initials circle/squircle for table rows and detail headers.
 */
export const Avatar = ({
  src,
  name = 'User',
  size = 'sm', // 'sm' (w-8 h-8) | 'md' (w-12 h-12) | 'lg' (w-16 h-16)
  rounded = 'full', // 'full' | 'xl' | '2xl'
  className = '',
}) => {
  const initials = (name || 'U')
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0].toUpperCase())
    .join('');

  const sizeCls = AVATAR_SIZE_CLASSES[size] || AVATAR_SIZE_CLASSES.sm;
  const radiusCls = AVATAR_RADIUS_CLASSES[rounded] || AVATAR_RADIUS_CLASSES.full;

  if (src) {
    return (
      <img
        src={src}
        alt={name}
        className={`${sizeCls} ${radiusCls} object-cover border border-[#A4A77E]/60 shadow-2xs flex-shrink-0 ${className}`}
      />
    );
  }

  return (
    <div
      className={`${sizeCls} ${radiusCls} bg-[#A4A77E]/20 border border-[#A4A77E]/50 flex items-center justify-center font-sans font-bold text-[#4E5637] dark:text-[#C5CAB0] flex-shrink-0 ${className}`}
    >
      {initials}
    </div>
  );
};
