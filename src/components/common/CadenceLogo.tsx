import React from 'react';

export const CadenceLogo: React.FC<{ size?: number }> = ({ size = 32 }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 36 36"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    aria-hidden="true"
    style={{ flexShrink: 0 }}
  >
    <rect width="36" height="36" rx="11" fill="var(--accent-light)" />
    <circle cx="18" cy="18" r="10.5" stroke="var(--accent)" strokeWidth="2.5" strokeDasharray="48 14" strokeLinecap="round" />
    <path d="M12.5 23.5L23.5 12.5" stroke="var(--accent)" strokeWidth="2.5" strokeLinecap="round" />
    <circle cx="18" cy="18" r="3" fill="var(--accent)" />
  </svg>
);
