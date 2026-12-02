import React from 'react';

/**
 * PulseFi brand mark — overlapping cards in cascade with negative-space ECG pulse wave.
 */
export function PulseFiLogo({ className = 'w-8 h-8' }) {
  return (
    <svg
      className={className}
      viewBox="0 0 36 36"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      <rect width="36" height="36" rx="9" fill="#141417" />
      <rect
        x="0.5"
        y="0.5"
        width="35"
        height="35"
        rx="8.5"
        stroke="white"
        strokeOpacity="0.1"
      />
      <rect
        x="10"
        y="6.5"
        width="19.5"
        height="13.5"
        rx="3"
        transform="rotate(8 10 6.5)"
        fill="#10b981"
      />
      <rect
        x="6.5"
        y="13"
        width="20.5"
        height="14.5"
        rx="3.2"
        fill="#ffffff"
        stroke="#0b0b0e"
        strokeWidth="1.4"
      />
      <path
        d="M9.5 20.5H12.8L14.6 16.5L17.4 24L19.4 18.8L20.8 20.5H24"
        stroke="#0b0b0e"
        strokeWidth="2.1"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="24" cy="20.5" r="1.35" fill="#10b981" />
    </svg>
  );
}
