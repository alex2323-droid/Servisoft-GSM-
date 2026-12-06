import React, { useState } from 'react';
import { ShieldCheck, Sliders, X } from 'lucide-react';
import { CookiePreferences } from '../utils/catalogLogic';

interface CookieConsentSystemProps {
  preferences: CookiePreferences | null;
  isSettingsModalOpen: boolean;
  onOpenSettings: () => void;
  onCloseSettings: () => void;
  onSavePreferences: (prefs: CookiePreferences) => void;
  onOpenLegalPage: (pageId: string) => void;
}

export const CookieConsentSystem: React.FC<CookieConsentSystemProps> = ({
  preferences,
  isSettingsModalOpen,
  onOpenSettings,
  onCloseSettings,
  onSavePreferences,
  onOpenLegalPage,
}) => {
  const [statsEnabled, setStatsEnabled] = useState<boolean>(preferences?.statistics ?? false);
  const [marketingEnabled, setMarketingEnabled] = useState<boolean>(preferences?.marketing ?? false);

  const showFirstVisitBanner = (!preferences || !preferences.decided) && !isSettingsModalOpen;

  const handleAcceptAll = () => {
    onSavePreferences({
      decided: true,
      necessary: true,
      statistics: true,
      marketing: true,
      updatedAt: new Date().toISOString(),
    });
  };

  const handleRejectNonNecessary = () => {
    setStatsEnabled(false);
    setMarketingEnabled(false);
    onSavePreferences({
      decided: true,
      necessary: true,
      statistics: false,
      marketing: false,
      updatedAt: new Date().toISOString(),
    });
  };

  const handleSaveCustom = (e: React.FormEvent) => {
    e.preventDefault();
    onSavePreferences({
      decided: true,
      necessary: true,
      statistics: statsEnabled,
      marketing: marketingEnabled,
      updatedAt: new Date().toISOString(),
    });
    onCloseSettings();
  };

  return (
    <>
      {/* First-Visit Cookie Consent Banner (Strictly respects <= 15% mobile sticky cap or compact bar) */}
      {showFirstVisitBanner && (
        <aside
          aria-label="Consentimiento de cookies"
          className="fixed bottom-0 inset-x-0 z-40 bg-[#10102D]/95 backdrop-blur-md border-t border-[#3535D9]/50 px-4 py-3 shadow-2xl"
        >
          <div className="max-w-7xl mx-auto flex flex-col lg:flex-row items-start lg:items-center justify-between gap-3">
            <div className="text-xs sm:text-sm text-[#E5E7EB] leading-snug max-w-3xl">
              <strong className="text-white font-semibold">Privacidad y gestión de cookies:</strong>{' '}
              Utilizamos cookies técnicas necesarias para el funcionamiento seguro de la plataforma.
              Las cookies estadísticas y de marketing permanecen desactivadas hasta que otorgues tu
              consentimiento explícito. Consulta nuestra{' '}
              <button
                type="button"
                onClick={() => onOpenLegalPage('cookies')}
                className="underline text-white hover:text-[#E5E7EB] cursor-pointer"
              >
                Política de cookies
              </button>
              .
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={handleAcceptAll}
                className="px-3.5 py-1.5 text-xs font-semibold bg-[#3535D9] hover:bg-[#2929B8] text-white rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Aceptar todas
              </button>
              <button
                type="button"
                onClick={handleRejectNonNecessary}
                className="px-3.5 py-1.5 text-xs font-semibold bg-[#080914] hover:bg-white/10 text-[#E5E7EB] border border-white/20 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Rechazar las no necesarias
              </button>
              <button
                type="button"
                onClick={() => {
                  setStatsEnabled(preferences?.statistics ?? false);
                  setMarketingEnabled(preferences?.marketing ?? false);
                  onOpenSettings();
                }}
                className="px-3.5 py-1.5 text-xs font-semibold bg-transparent hover:bg-white/10 text-white border border-[#3535D9]/60 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Configurar preferencias
              </button>
            </div>
          </div>
        </aside>
      )}

      {/* Granular Cookie Preferences Modal */}
      {isSettingsModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="cookie-modal-title"
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <div className="bg-[#10102D] border border-[#3535D9]/50 rounded-xl max-w-xl w-full p-6 space-y-5 shadow-2xl">
            <div className="flex items-center justify-between border-b border-white/10 pb-4">
              <div className="flex items-center gap-2.5">
                <Sliders className="w-5 h-5 text-[#3535D9]" />
                <h2 id="cookie-modal-title" className="text-lg font-bold text-white">
                  Configuración de Preferencias de Cookies
                </h2>
              </div>
              <button
                type="button"
                onClick={onCloseSettings}
                aria-label="Cerrar configuración de cookies"
                className="p-1.5 text-[#E5E7EB]/70 hover:text-white rounded-lg cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <p className="text-sm text-[#E5E7EB]/85 leading-relaxed">
              Personaliza qué categorías de cookies autorizas en Servisoft GSM. Ningún script
              analítico ni publicitario se ejecuta sin tu consentimiento previo.
            </p>

            <form onSubmit={handleSaveCustom} className="space-y-4">
              {/* 1. Necesarias */}
              <div className="p-4 rounded-lg bg-[#080914] border border-white/10 flex items-start justify-between gap-4">
                <div>
                  <h3 className="text-sm font-semibold text-white">1. Cookies Técnicas y Necesarias</h3>
                  <p className="text-xs text-[#E5E7EB]/75 mt-1">
                    Imprescindibles para la navegación, seguridad de sesión, autenticación y guardado
                    de tus preferencias de privacidad.
                  </p>
                </div>
                <span className="text-xs font-mono-tabular text-[#E5E7EB] shrink-0">
                  Siempre activas
                </span>
              </div>

              {/* 2. Estadísticas */}
              <label className="p-4 rounded-lg bg-[#080914] border border-white/10 flex items-start justify-between gap-4 cursor-pointer">
                <div>
                  <span className="text-sm font-semibold text-white block">
                    2. Cookies Estadísticas y Analíticas
                  </span>
                  <span className="text-xs text-[#E5E7EB]/75 mt-1 block">
                    Permiten medir de forma agregada qué herramientas y tutoriales técnicos son más
                    consultados para mejorar el catálogo.
                  </span>
                </div>
                <input
                  type="checkbox"
                  checked={statsEnabled}
                  onChange={(e) => setStatsEnabled(e.target.checked)}
                  className="mt-1 h-4 w-4 accent-[#3535D9]"
                />
              </label>

              {/* 3. Marketing */}
              <label className="p-4 rounded-lg bg-[#080914] border border-white/10 flex items-start justify-between gap-4 cursor-pointer">
                <div>
                  <span className="text-sm font-semibold text-white block">
                    3. Cookies de Marketing y Comunicaciones
                  </span>
                  <span className="text-xs text-[#E5E7EB]/75 mt-1 block">
                    Utilizadas para mostrar novedades relevantes sobre licencias o promociones en
                    canales externos.
                  </span>
                </div>
                <input
                  type="checkbox"
                  checked={marketingEnabled}
                  onChange={(e) => setMarketingEnabled(e.target.checked)}
                  className="mt-1 h-4 w-4 accent-[#3535D9]"
                />
              </label>

              <div className="flex flex-wrap items-center justify-end gap-3 pt-3 border-t border-white/10">
                <button
                  type="button"
                  onClick={() => {
                    handleRejectNonNecessary();
                    onCloseSettings();
                  }}
                  className="px-4 py-2 text-xs font-semibold text-[#E5E7EB] bg-[#080914] hover:bg-white/10 border border-white/20 rounded-lg transition-colors cursor-pointer"
                >
                  Rechazar no necesarias
                </button>
                <button
                  type="button"
                  onClick={() => {
                    handleAcceptAll();
                    onCloseSettings();
                  }}
                  className="px-4 py-2 text-xs font-semibold text-white bg-[#2929B8] hover:bg-[#3535D9] rounded-lg transition-colors cursor-pointer"
                >
                  Aceptar todas
                </button>
                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#3535D9] hover:bg-[#2929B8] rounded-lg transition-colors cursor-pointer"
                >
                  <ShieldCheck className="w-4 h-4" />
                  Guardar preferencias
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
};
