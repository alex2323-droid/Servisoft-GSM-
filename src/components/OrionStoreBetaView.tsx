import React, { useState } from 'react';
import {
  Download,
  ExternalLink,
  Smartphone,
  Monitor,
  Laptop,
  Copy,
  Check,
  ChevronDown,
  ChevronUp,
  CheckCircle2,
} from 'lucide-react';
import {
  BETA_RELEASE_PACKAGES,
  BetaReleasePackage,
  GITHUB_RELEASES_URL,
  ORION_STORE_SUBMISSION_APPS,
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

const ORION_REQUIREMENTS_CHECKLIST = [
  'Licencia abierta Apache-2.0 (LICENSE) en la raíz del repositorio',
  'Metadatos estándar Fastlane Android (en-US / es-ES, icono 512px y 3 capturas)',
  'Documentación bilingüe en README.md, CHANGELOG.md, SECURITY.md y CONTRIBUTING.md',
  'Palabra clave exacta exigida por Orión Store: releaseKeyword "apk" (Android) y "exe" (PC)',
  'Descripción clara en inglés de utilidad técnica (sin rastreadores ni anuncios)',
  'Compilaciones públicas firmadas en GitHub Releases con verificación SHA256SUMS.txt',
];

export const OrionStoreBetaView: React.FC<OrionStoreBetaViewProps> = () => {
  const [selectedPlatform, setSelectedPlatform] = useState<BetaReleasePackage['id']>(() =>
    detectDefaultPlatform()
  );
  const [showOrionKit, setShowOrionKit] = useState(false);
  const [orionTarget, setOrionTarget] = useState<'Android' | 'PC'>('Android');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const activePackage =
    BETA_RELEASE_PACKAGES.find((p) => p.id === selectedPlatform) || BETA_RELEASE_PACKAGES[0];

  const activeSubmission =
    ORION_STORE_SUBMISSION_APPS.find((entry) => entry.platform === orionTarget) ||
    ORION_STORE_SUBMISSION_APPS[0];

  const getPlatformIcon = (id: BetaReleasePackage['id']) => {
    if (id === 'windows') return Monitor;
    if (id === 'mac') return Laptop;
    return Smartphone;
  };

  const copyText = async (key: string, value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedKey(key);
      setTimeout(() => {
        setCopiedKey((curr) => (curr === key ? null : curr));
      }, 2000);
    } catch {
      // ignore clipboard errors
    }
  };

  const fullSubmissionJson = JSON.stringify([activeSubmission], null, 2);

  return (
    <section id="orion-beta" className="hero-atmosphere pt-24 pb-20 lg:pt-28 lg:pb-28">
      <div className="max-w-2xl mx-auto px-4 sm:px-6 space-y-6">
        <div className="bg-[#0E1028] border border-white/12 rounded-2xl p-7 sm:p-10 space-y-7 shadow-2xl text-center">
          <div className="flex flex-col items-center space-y-3">
            <ServisoftLogoMark size={68} />
            <h1 className="text-3xl sm:text-4xl font-extrabold text-white tracking-[-0.03em]">
              Servisoft GSM App
            </h1>
            <p className="text-sm text-[#E5E7EB]/75 tabular-nums">Versión 1.0.0 (v1.0.0)</p>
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

        {/* Collapsible Orion Store Submission & Compliance Kit */}
        <div className="bg-[#0E1028] border border-white/12 rounded-2xl overflow-hidden">
          <button
            type="button"
            onClick={() => setShowOrionKit(!showOrionKit)}
            aria-expanded={showOrionKit}
            className="w-full px-6 py-4 flex items-center justify-between gap-4 text-left hover:bg-white/[0.03] transition-colors cursor-pointer"
          >
            <div className="space-y-0.5">
              <div className="text-sm font-bold text-white">
                Ficha de verificación para Orión Store (Android y PC)
              </div>
              <div className="text-xs text-[#E5E7EB]/65">
                Requisitos completados y datos exactos listos para copiar en el formulario de envío
              </div>
            </div>
            {showOrionKit ? (
              <ChevronUp className="w-5 h-5 text-[#9BA7FF] shrink-0" />
            ) : (
              <ChevronDown className="w-5 h-5 text-[#9BA7FF] shrink-0" />
            )}
          </button>

          {showOrionKit && (
            <div className="px-6 pb-6 pt-2 border-t border-white/10 space-y-5">
              <ul className="space-y-2 text-xs text-[#E5E7EB]/85">
                {ORION_REQUIREMENTS_CHECKLIST.map((req) => (
                  <li key={req} className="flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                    <span>{req}</span>
                  </li>
                ))}
              </ul>

              <div className="flex items-center justify-between gap-3 pt-2 border-t border-white/10">
                <div
                  role="tablist"
                  aria-label="Plataforma de envío a Orión Store"
                  className="inline-flex items-center gap-1 p-1 bg-[#080914] border border-white/10 rounded-xl"
                >
                  {(['Android', 'PC'] as const).map((plat) => (
                    <button
                      key={plat}
                      type="button"
                      role="tab"
                      aria-selected={orionTarget === plat}
                      onClick={() => setOrionTarget(plat)}
                      className={`px-3.5 py-1.5 text-xs font-semibold rounded-lg transition-colors cursor-pointer ${
                        orionTarget === plat
                          ? 'bg-[#3535D9] text-white'
                          : 'text-[#E5E7EB]/75 hover:text-white'
                      }`}
                    >
                      {plat === 'Android' ? 'Android (.apk)' : 'Windows PC (.exe)'}
                    </button>
                  ))}
                </div>

                <button
                  type="button"
                  onClick={() => void copyText('json', fullSubmissionJson)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[#3535D9] hover:bg-[#2929B8] rounded-xl transition-colors whitespace-nowrap cursor-pointer"
                >
                  {copiedKey === 'json' ? (
                    <>
                      <Check className="w-3.5 h-3.5" />
                      <span>JSON copiado</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      <span>Copiar JSON ({orionTarget})</span>
                    </>
                  )}
                </button>
              </div>

              <div className="divide-y divide-white/8 border border-white/10 rounded-xl bg-[#080914] text-xs">
                {[
                  {
                    key: 'repo',
                    label: orionTarget === 'PC' ? 'Download URL (.exe)' : 'Repo URL *',
                    value:
                      orionTarget === 'PC'
                        ? activeSubmission.downloadUrl
                        : activeSubmission.repoUrl,
                  },
                  { key: 'name', label: 'Name *', value: activeSubmission.name },
                  { key: 'cat', label: 'Category *', value: activeSubmission.category },
                  { key: 'author', label: 'Author *', value: activeSubmission.author },
                  {
                    key: 'pkg',
                    label: 'App ID (packageName)',
                    value: activeSubmission.packageName || '(no aplica para PC)',
                  },
                  { key: 'desc', label: 'Description (EN)', value: activeSubmission.description },
                  { key: 'kw', label: 'Release Keyword', value: activeSubmission.releaseKeyword },
                  { key: 'icon', label: 'Icon URL (PNG)', value: activeSubmission.icon },
                  ...activeSubmission.screenshots.map((shotUrl, idx) => ({
                    key: `shot-${idx + 1}`,
                    label: `Screenshot ${idx + 1}`,
                    value: shotUrl,
                  })),
                ].map((row) => (
                  <div
                    key={row.key}
                    className="px-4 py-2.5 flex items-start justify-between gap-3"
                  >
                    <div className="min-w-0 space-y-0.5">
                      <div className="text-[#9BA7FF] font-medium">{row.label}</div>
                      <div className="text-[#E5E7EB]/90 break-all font-mono">{row.value}</div>
                    </div>
                    {row.value !== '(no aplica para PC)' && (
                      <button
                        type="button"
                        onClick={() => void copyText(row.key, row.value)}
                        aria-label={`Copiar ${row.label}`}
                        className="p-1.5 text-[#E5E7EB]/70 hover:text-white rounded-lg shrink-0 cursor-pointer"
                      >
                        {copiedKey === row.key ? (
                          <Check className="w-3.5 h-3.5 text-emerald-400" />
                        ) : (
                          <Copy className="w-3.5 h-3.5" />
                        )}
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </section>
  );
};
