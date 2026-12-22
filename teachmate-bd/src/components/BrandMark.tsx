import React from 'react';

interface BrandMarkProps {
  size?: number;
  className?: string;
}

export const BrandMark: React.FC<BrandMarkProps> = ({ size = 32, className = '' }) => (
  <svg
    xmlns="http://www.w3.org/2000/svg"
    viewBox="0 0 100 100"
    width={size}
    height={size}
    className={`shrink-0 ${className}`}
    aria-hidden="true"
  >
    <rect width="100" height="100" rx="22" fill="#312E81" />
    <path d="M22 32 C22 29 25 27 28 27 H48 V70 H28 C25 70 22 68 22 65 Z" fill="#FFFFFF" />
    <path d="M78 32 C78 29 75 27 72 27 H52 V70 H72 C75 70 78 68 78 65 Z" fill="#E0E7FF" />
    <circle cx="72" cy="28" r="14" fill="#F59E0B" />
    <path
      d="M66 28 L70 32 L78 24"
      stroke="#FFFFFF"
      strokeWidth="3.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      fill="none"
    />
  </svg>
);
