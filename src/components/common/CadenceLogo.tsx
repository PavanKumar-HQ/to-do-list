import React from 'react';

export const CadenceLogo: React.FC<{ size?: number }> = ({ size = 34 }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 40 40"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    aria-hidden="true"
    style={{ flexShrink: 0 }}
  >
    <defs>
      <linearGradient id="cadenceGrad" x1="4" y1="4" x2="36" y2="36" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#14b8a6" />
        <stop offset="100%" stopColor="#0f766e" />
      </linearGradient>
    </defs>
    <rect width="40" height="40" rx="12" fill="url(#cadenceGrad)" />
    {/* Outer rhythm arc */}
    <path
      d="M27.5 13.5C25.6 11.4 22.9 10 20 10C14.5 10 10 14.5 10 20C10 25.5 14.5 30 20 30C23.4 30 26.4 28.3 28.2 25.7"
      stroke="#ffffff"
      strokeWidth="2.8"
      strokeLinecap="round"
    />
    {/* Inner cadence pulse wave */}
    <path
      d="M14.5 20.5H18L20 15.5L22.5 24.5L24.5 20.5H29"
      stroke="#ffffff"
      strokeWidth="2.4"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);
