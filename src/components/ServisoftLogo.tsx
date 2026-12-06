import React from 'react';

interface ServisoftLogoProps {
  className?: string;
  size?: number;
}

/**
 * Custom SVG Emblem representing the Servisoft GSM brand identity:
 * Hexagonal microchip shield, smartphone precision frame, and GSM signal arcs
 * rendered in Electric Blue (#3535D9), Intense Blue (#2929B8), Deep Navy (#10102D), and White (#FFFFFF).
 */
export const ServisoftLogoMark: React.FC<ServisoftLogoProps> = ({ className = '', size = 40 }) => {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="servisoftHexGrad" x1="8" y1="6" x2="56" y2="58" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#3535D9" />
          <stop offset="55%" stopColor="#2929B8" />
          <stop offset="100%" stopColor="#10102D" />
        </linearGradient>
        <linearGradient id="servisoftRimGrad" x1="12" y1="8" x2="52" y2="56" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.85" />
          <stop offset="50%" stopColor="#3535D9" stopOpacity="0.9" />
          <stop offset="100%" stopColor="#2929B8" stopOpacity="0.4" />
        </linearGradient>
      </defs>

      {/* Outer Hexagonal Tech Shield */}
      <path
        d="M32 4L56 17.8V46.2L32 60L8 46.2V17.8L32 4Z"
        fill="url(#servisoftHexGrad)"
        stroke="url(#servisoftRimGrad)"
        strokeWidth="2"
      />

      {/* Inner Circuit Trace Nodes */}
      <path
        d="M16 24H22M42 24H48M16 40H22M42 40H48"
        stroke="#E5E7EB"
        strokeWidth="1.75"
        strokeLinecap="round"
        strokeOpacity="0.7"
      />
      <circle cx="15" cy="24" r="1.8" fill="#FFFFFF" />
      <circle cx="49" cy="24" r="1.8" fill="#FFFFFF" />
      <circle cx="15" cy="40" r="1.8" fill="#FFFFFF" />
      <circle cx="49" cy="40" r="1.8" fill="#FFFFFF" />

      {/* Central Smartphone Core Frame */}
      <rect
        x="23"
        y="15"
        width="18"
        height="34"
        rx="3.5"
        fill="#080914"
        stroke="#FFFFFF"
        strokeWidth="2"
      />

      {/* GSM Signal Waves & S-Circuit Monogram inside screen */}
      <path
        d="M27.5 24.5C29 23 35 23 36.5 24.5"
        stroke="#3535D9"
        strokeWidth="2"
        strokeLinecap="round"
      />
      <path
        d="M29.5 27.5C30.5 26.5 33.5 26.5 34.5 27.5"
        stroke="#FFFFFF"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
      <path
        d="M35 31.5H29.5C28.4 31.5 27.5 32.4 27.5 33.5C27.5 34.6 28.4 35.5 29.5 35.5H34.5C35.6 35.5 36.5 36.4 36.5 37.5C36.5 38.6 35.6 39.5 34.5 39.5H29"
        stroke="#FFFFFF"
        strokeWidth="2.1"
        strokeLinecap="round"
      />
      <circle cx="32" cy="44.5" r="1.3" fill="#3535D9" />
    </svg>
  );
};
