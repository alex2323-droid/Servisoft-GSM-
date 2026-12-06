import React, { useState, useEffect } from 'react';

export type LogoSeasonMode = 'principal' | 'navidad';

export const OFFICIAL_LOGO_PRINCIPAL = '/assets/aistudio/IMG-20261204-WA0049_35faeed8.jpg';
export const OFFICIAL_LOGO_NAVIDAD = '/assets/aistudio/IMG-20261204-WA0050_85ca8531.jpg';

/**
 * Automatically determines whether the current date falls within the Christmas season
 * (December 1 through January 6). During Christmas season, returns 'navidad';
 * otherwise returns 'principal'.
 */
export function getAutomaticSeasonalLogoMode(date: Date = new Date()): LogoSeasonMode {
  const month = date.getMonth(); // 0 = Jan, 11 = Dec
  const day = date.getDate();
  if (month === 11 || (month === 0 && day <= 6)) {
    return 'navidad';
  }
  return 'principal';
}

export function getAutomaticSeasonalLogoUrl(date: Date = new Date()): string {
  return getAutomaticSeasonalLogoMode(date) === 'navidad'
    ? OFFICIAL_LOGO_NAVIDAD
    : OFFICIAL_LOGO_PRINCIPAL;
}

interface ServisoftLogoProps {
  className?: string;
  size?: number;
}

/**
 * Official Servisoft GSM Page Logo Icon.
 * Automatically displays the Christmas logo during the holiday season (Dec 1 – Jan 6)
 * and the Principal logo the rest of the year, with no manual selector UI.
 */
export const ServisoftLogoMark: React.FC<ServisoftLogoProps> = ({
  className = '',
  size = 40,
}) => {
  const [imgFailed, setImgFailed] = useState(false);
  const seasonMode = getAutomaticSeasonalLogoMode();
  const logoSrc =
    seasonMode === 'navidad' ? OFFICIAL_LOGO_NAVIDAD : OFFICIAL_LOGO_PRINCIPAL;

  useEffect(() => {
    if (typeof document === 'undefined') return;
    let iconLink = document.querySelector<HTMLLinkElement>("link[rel='icon']");
    if (!iconLink) {
      iconLink = document.createElement('link');
      iconLink.rel = 'icon';
      document.head.appendChild(iconLink);
    }
    iconLink.href = logoSrc;
  }, [logoSrc]);

  if (!imgFailed) {
    return (
      <span
        style={{ width: size, height: size }}
        className={`relative inline-flex items-center justify-center rounded-xl overflow-hidden border border-[#3535D9]/60 bg-[#080914] shadow-md shrink-0 ${className}`}
      >
        <img
          src={logoSrc}
          alt="Logotipo Oficial Servisoft GSM"
          onError={() => setImgFailed(true)}
          className="w-full h-full object-cover"
        />
      </span>
    );
  }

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
        <linearGradient
          id="servisoftHexGrad"
          x1="8"
          y1="6"
          x2="56"
          y2="58"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0%" stopColor="#3535D9" />
          <stop offset="55%" stopColor="#2929B8" />
          <stop offset="100%" stopColor="#10102D" />
        </linearGradient>
      </defs>
      <rect
        x="4"
        y="4"
        width="56"
        height="56"
        rx="12"
        fill="url(#servisoftHexGrad)"
        stroke="#FFFFFF"
        strokeWidth="1.5"
      />
      <rect
        x="21"
        y="13"
        width="22"
        height="38"
        rx="3.5"
        fill="#080914"
        stroke="#FFFFFF"
        strokeWidth="2"
      />
      <path
        d="M36 25H28.5C27.1 25 26 26.1 26 27.5C26 28.9 27.1 30 28.5 30H35.5C36.9 30 38 31.1 38 32.5C38 33.9 36.9 35 35.5 35H28"
        stroke="#FFFFFF"
        strokeWidth="2.5"
        strokeLinecap="round"
      />
    </svg>
  );
};
