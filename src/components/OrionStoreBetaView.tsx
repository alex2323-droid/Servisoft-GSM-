import React, { useState } from 'react';
import { Download, ExternalLink, Smartphone, Monitor, Laptop } from 'lucide-react';
import {
  BETA_RELEASE_PACKAGES,
  BetaReleasePackage,
  GITHUB_RELEASES_URL,
} from '../utils/catalogLogic';
import { ServisoftLogoMark } from './ServisoftLogo';

interface OrionStoreBetaViewProps {
  onOpenLegalPage?: (pageId: string) => void;
}

function detectDefaultPlatform(): BetaReleasePackage['id'] {
  if (typeof navigator === 'undefined') return 'android';
  const ua = navigator.userAgent.toLowerCase();
  if (ua.includes('iphone') || ua.includes('ipad') || ua.includes('ipod')) return 'iphone';
  if (ua.includes('macintosh') || ua.includes('mac os')) return 'mac';
  if (ua.includes('win')) return 'windows';
  return 'android';
}

export const OrionStoreBetaView: React.FC<OrionStoreBetaViewProps> = () => {
  const [selectedPlatform, setSelectedPlatform] = useState<BetaReleasePackage['id']>(() =>
    detectDefaultPlatform()
  );

  const activePackage =
    BETA_RELEASE_PACKAGES.find((p) => p.id === selectedPlatform) || BETA_RELEASE_PACKAGES[0];

  const getPlatformIcon = (id: BetaReleasePackage['id']) => {
    if (id === 'windows') return Monitor;
    if (id === 'mac') return Laptop;
    return Smartphone;
  };

  return (
    <section id="orion-beta" className="hero-atmosphere pt-24 pb-20 lg:pt-28 lg:pb-28">
      <div className="max-w-xl mx-auto px-4 sm:px-6">
        <div className="bg-[#0E1028] border border-white/12 rounded-2xl p-7 sm:p-10 space-y-7 shadow-2xl text-center">
          <div className="flex flex-col items-center space-y-3">
            <ServisoftLogoMark size={68} />
            <h1 className="text-3xl sm:text-4xl font-extrabold text-white tracking-[-0.03em]">
              Servisoft GSM App
            </h1>
            <p className="text-sm text-[#E5E7EB]/75 tabular-nums">
              Versión Beta .1 (v0.1.0-beta.1)
            </p>
            <p className="text-base text-[#E5E7EB]/85 max-w-md">
              Selecciona tu sistema operativo para iniciar la descarga directa o accede al Release
              oficial en GitHub.
            </p>
          </div>

          <div
            role="radiogroup"
            aria-label="Seleccionar sistema operativo"
            className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 p-1.5 bg-[#080914] border border-white/10 rounded-xl"
          >
            {[
              { id: 'android' as const, label: 'Android', ext: '.APK' },
              { id: 'windows' as const, label: 'Windows PC', ext: '.EXE' },
              { id: 'mac' as const, label: 'Mac', ext: '.DMG' },
              { id: 'iphone' as const, label: 'iPhone', ext: '.IPA' },
            ].map((item) => {
              const Icon = getPlatformIcon(item.id);
              const isSelected = selectedPlatform === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  role="radio"
                  aria-checked={isSelected}
                  onClick={() => setSelectedPlatform(item.id)}
                  className={`flex flex-col items-center justify-center gap-1.5 py-2.5 px-2 rounded-lg text-sm font-medium transition-snappy cursor-pointer ${
                    isSelected
                      ? 'bg-[#3535D9] text-white'
                      : 'text-[#E5E7EB]/75 hover:text-white hover:bg-white/5'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  <span className="leading-tight">
                    {item.label} <span className="tabular-nums opacity-85">{item.ext}</span>
                  </span>
                </button>
              );
            })}
          </div>

          <div className="space-y-3 pt-1">
            <a
              href={activePackage.githubReleaseUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="w-full inline-flex items-center justify-center gap-2.5 px-6 py-4 text-base font-semibold text-white bg-[#3535D9] hover:bg-[#2929B8] rounded-xl transition-snappy shadow-lg"
            >
              <Download className="w-5 h-5 shrink-0" />
              <span>Descargar {activePackage.extension.toUpperCase()} directo</span>
            </a>

            <a
              href={GITHUB_RELEASES_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="w-full inline-flex items-center justify-center gap-2.5 px-6 py-4 text-base font-semibold text-white bg-[#080914] hover:bg-white/10 border border-white/15 rounded-xl transition-snappy"
            >
              <ExternalLink className="w-5 h-5 text-[#8F9BFF] shrink-0" />
              <span>Repositorio de GitHub (Releases)</span>
            </a>
          </div>
        </div>
      </div>
    </section>
  );
};
