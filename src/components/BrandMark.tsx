import React from 'react';

interface BrandMarkProps {
  variant?: 'dark' | 'light';
}

export const BrandMark: React.FC<BrandMarkProps> = ({ variant = 'dark' }) => {
  const textColor = variant === 'light' ? 'text-[#FFF9EF]' : 'text-[#174C3C]';
  const strokeColor = variant === 'light' ? '#FFF9EF' : '#174C3C';

  return (
    <span className="inline-flex items-center gap-2.5 whitespace-nowrap shrink-0">
      <svg
        width="32"
        height="32"
        viewBox="0 0 36 36"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className="shrink-0"
      >
        {/* Outer archway frame */}
        <path
          d="M6 30V16C6 9.37258 11.3726 4 18 4C24.6274 4 30 9.37258 30 16V30"
          stroke={strokeColor}
          strokeWidth="2.2"
          strokeLinecap="round"
        />
        {/* Rising saffron sun */}
        <circle cx="18" cy="14.5" r="4" fill="#E98B32" />
        {/* Layered ridge & winding path */}
        <path
          d="M8.5 25.5C12.2 21.5 14.8 20.5 18 22.5C21.2 24.5 24.2 22.2 27.5 19"
          stroke="#C96F48"
          strokeWidth="2"
          strokeLinecap="round"
        />
        <path
          d="M11 29.5C14.5 26.2 19.5 26.2 25 29.5"
          stroke={strokeColor}
          strokeWidth="2"
          strokeLinecap="round"
        />
      </svg>
      <span className={`font-display text-xl font-bold tracking-tight ${textColor}`}>
        YatraNest
      </span>
    </span>
  );
};
