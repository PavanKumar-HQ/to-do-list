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
      <linearGradient id="cadenceGrad" x1="2" y1="2" x2="38" y2="38" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#0f766e" />
        <stop offset="55%" stopColor="#0d9488" />
        <stop offset="100%" stopColor="#2dd4bf" />
      </linearGradient>
    </defs>
    <rect width="40" height="40" rx="12" fill="url(#cadenceGrad)" />
    {/* Minimalist 3-beat Cadence rhythm bars */}
    <rect x="10.5" y="16" width="4.2" height="12" rx="2.1" fill="#ffffff" opacity="0.72" />
    <rect x="17.9" y="10.5" width="4.2" height="19" rx="2.1" fill="#ffffff" />
    <rect x="25.3" y="14" width="4.2" height="14" rx="2.1" fill="#ffffff" opacity="0.88" />
  </svg>
);
