import React, { useEffect, useState } from 'react';
import {
  X,
  MessageCircle,
  Mail,
  CheckCircle2,
  AlertCircle,
  ShieldCheck,
  Smartphone,
} from 'lucide-react';
import {
  CatalogItemRecord,
  SiteConfigRecord,
  buildWhatsAppLink,
} from '../utils/catalogLogic';
import { validateServiceOrderInput } from '../utils/orderLogic';

interface ServiceOrderModalProps {
  item: CatalogItemRecord | null;
  onClose: () => void;
  siteConfig: SiteConfigRecord;
  authToken: string | null;
}

interface CreatedOrderReceipt {
  id: string;
  reference: string;
  itemTitle: string;
  priceLabel: string;
  customerWhatsApp: string;
  customerEmail: string;
  createdAt: string;
}

export const ServiceOrderModal: React.FC<ServiceOrderModalProps> = ({
  item,
  onClose,
  siteConfig,
  authToken,
}) => {
  const [customerWhatsApp, setCustomerWhatsApp] = useState('');
  const [customerEmail, setCustomerEmail] = useState('');
  const [deviceOrSerial, setDeviceOrSerial] = useState('');
  const [notes, setNotes] = useState('');
  const [ownershipConfirmed, setOwnershipConfirmed] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [serverError, setServerError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [receipt, setReceipt] = useState<CreatedOrderReceipt | null>(null);

  useEffect(() => {
    if (!item) return;
    setErrors({});
    setServerError(null);
    setReceipt(null);
  }, [item]);

  if (!item) return null;

  const isLicenseLike = item.itemType === 'license' || item.ctaMode === 'license';

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setServerError(null);

    const validation = validateServiceOrderInput({
      itemId: item.id,
      itemTitle: item.title,
      itemType: item.itemType,
      priceLabel: item.priceLabel,
      customerWhatsApp,
      customerEmail,
      deviceOrSerial,
      notes,
      ownershipConfirmed,
    });

    if (!validation.valid || !validation.sanitized) {
      setErrors(validation.errors);
      return;
    }

    setErrors({});
    setSubmitting(true);

    try {
      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
      };
      if (authToken) {
        headers.Authorization = `Bearer ${authToken}`;
      }

      const res = await fetch('/api/orders', {
        method: 'POST',
        headers,
        body: JSON.stringify(validation.sanitized),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setServerError(
          typeof data.error === 'string'
            ? data.error
            : 'No se pudo registrar tu solicitud. Intenta de nuevo.'
        );
        return;
      }

      if (data.order) {
        setReceipt(data.order as CreatedOrderReceipt);
      }
    } catch {
      setServerError('Error de conexión al registrar tu solicitud.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="service-order-modal-title"
      className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto"
    >
      <div className="bg-[#0E1028] border border-white/15 rounded-2xl max-w-lg w-full p-6 sm:p-7 space-y-5 shadow-2xl my-auto">
        <div className="flex items-start justify-between gap-4 border-b border-white/10 pb-4">
          <div className="space-y-1">
            <h2 id="service-order-modal-title" className="text-xl font-bold text-white tracking-tight">
              {isLicenseLike ? 'Adquirir licencia digital' : 'Adquirir servicio técnico'}
            </h2>
            <p className="text-sm text-[#E5E7EB]/75">
              Deja tu WhatsApp y correo electrónico para entregarte la licencia, activación o
              seguimiento del servicio.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar ventana de adquisición"
            className="p-2 text-[#E5E7EB]/70 hover:text-white rounded-lg transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Selected item summary */}
        <div className="pb-4 border-b border-white/10 space-y-1">
          <div className="text-sm text-[#E5E7EB]/65">{item.category}</div>
          <div className="text-base font-bold text-white">{item.title}</div>
          <div className="flex items-center justify-between text-sm text-[#E5E7EB]/80 pt-1.5 tabular-nums">
            <span>{item.durationLabel}</span>
            <strong className="text-white font-semibold">{item.priceLabel}</strong>
          </div>
        </div>

        {receipt ? (
          <div className="space-y-5">
            <div className="p-4 rounded-xl bg-emerald-950/50 border border-emerald-500/35 space-y-3">
              <div className="flex items-center gap-2 font-semibold text-white">
                <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
                <span>Solicitud registrada correctamente</span>
              </div>
              <p className="text-sm text-emerald-100/90 leading-relaxed">
                Referencia <strong className="text-white tabular-nums">{receipt.reference}</strong>.
                Enviaremos tu licencia o instrucciones del servicio al WhatsApp{' '}
                <strong className="text-white tabular-nums">{receipt.customerWhatsApp}</strong> y al
                correo <strong className="text-white">{receipt.customerEmail}</strong>.
              </p>
            </div>

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-end gap-3">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2.5 text-sm font-medium text-[#E5E7EB] hover:text-white rounded-xl transition-colors cursor-pointer"
              >
                Cerrar
              </button>
              <a
                href={buildWhatsAppLink(
                  siteConfig.whatsappNumber,
                  `Hola Servisoft GSM, registré la solicitud ${receipt.reference} para: ${receipt.itemTitle} (${receipt.priceLabel}). Mi WhatsApp: ${receipt.customerWhatsApp} | Correo de entrega: ${receipt.customerEmail}${deviceOrSerial ? ` | Equipo/S/N: ${deviceOrSerial}` : ''}.`
                )}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-[#3535D9] hover:bg-[#2929B8] rounded-xl transition-colors"
              >
                <MessageCircle className="w-4 h-4" />
                <span>Confirmar por WhatsApp</span>
              </a>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4" noValidate>
            {serverError && (
              <div
                role="alert"
                className="p-3.5 rounded-xl bg-red-950/60 border border-red-500/40 flex items-start gap-2.5 text-sm text-red-200"
              >
                <AlertCircle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
                <span>{serverError}</span>
              </div>
            )}

            <div className="space-y-1.5">
              <label htmlFor="order-whatsapp" className="block text-sm font-medium text-[#E5E7EB]">
                Número de WhatsApp (con código de país) *
              </label>
              <div className="relative">
                <MessageCircle className="w-4 h-4 text-[#9BA7FF]/80 pointer-events-none z-10 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  id="order-whatsapp"
                  name="customerWhatsApp"
                  type="tel"
                  required
                  value={customerWhatsApp}
                  onChange={(e) => setCustomerWhatsApp(e.target.value)}
                  placeholder="Ej. +52 55 1234 5678"
                  className="w-full pl-10 pr-4 py-2.5 text-sm bg-[#080914] border border-white/15 focus:border-[#3535D9] rounded-xl text-white placeholder:text-[#E5E7EB]/40 outline-none transition-colors tabular-nums"
                />
              </div>
              {errors.customerWhatsApp && (
                <p className="text-sm text-red-300">{errors.customerWhatsApp}</p>
              )}
            </div>

            <div className="space-y-1.5">
              <label htmlFor="order-email" className="block text-sm font-medium text-[#E5E7EB]">
                Correo electrónico de entrega *
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-[#9BA7FF]/80 pointer-events-none z-10 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  id="order-email"
                  name="customerEmail"
                  type="email"
                  required
                  value={customerEmail}
                  onChange={(e) => setCustomerEmail(e.target.value)}
                  placeholder="tu-correo@taller.com"
                  className="w-full pl-10 pr-4 py-2.5 text-sm bg-[#080914] border border-white/15 focus:border-[#3535D9] rounded-xl text-white placeholder:text-[#E5E7EB]/40 outline-none transition-colors"
                />
              </div>
              {errors.customerEmail && (
                <p className="text-sm text-red-300">{errors.customerEmail}</p>
              )}
            </div>

            <div className="space-y-1.5">
              <label htmlFor="order-device" className="block text-sm font-medium text-[#E5E7EB]">
                {isLicenseLike
                  ? 'Usuario de la herramienta o S/N (opcional)'
                  : 'Modelo de equipo o detalle técnico (opcional)'}
              </label>
              <div className="relative">
                <Smartphone className="w-4 h-4 text-[#9BA7FF]/80 pointer-events-none z-10 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  id="order-device"
                  name="deviceOrSerial"
                  type="text"
                  value={deviceOrSerial}
                  onChange={(e) => setDeviceOrSerial(e.target.value)}
                  placeholder={
                    isLicenseLike
                      ? 'Ej. SN-4829104 o usuario de activación'
                      : 'Ej. Samsung Galaxy S24 / operador original'
                  }
                  className="w-full pl-10 pr-4 py-2.5 text-sm bg-[#080914] border border-white/15 focus:border-[#3535D9] rounded-xl text-white placeholder:text-[#E5E7EB]/40 outline-none transition-colors"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="order-notes" className="block text-sm font-medium text-[#E5E7EB]">
                Notas adicionales (opcional)
              </label>
              <textarea
                id="order-notes"
                name="notes"
                rows={2}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Horario preferido de entrega o consulta técnica breve"
                className="w-full px-3.5 py-2.5 text-sm bg-[#080914] border border-white/15 focus:border-[#3535D9] rounded-xl text-white placeholder:text-[#E5E7EB]/40 outline-none transition-colors"
              />
            </div>

            <div className="space-y-1.5 pt-1">
              <label className="flex items-start gap-2.5 text-sm text-[#E5E7EB]/85 cursor-pointer">
                <input
                  id="order-ownership"
                  type="checkbox"
                  checked={ownershipConfirmed}
                  onChange={(e) => setOwnershipConfirmed(e.target.checked)}
                  className="mt-1 h-4 w-4 accent-[#3535D9] shrink-0"
                />
                <span>
                  Confirmo contar con propiedad o autorización verificable del dispositivo o cuenta
                  para recibir este servicio o licencia.
                </span>
              </label>
              {errors.ownershipConfirmed && (
                <p className="text-sm text-red-300">{errors.ownershipConfirmed}</p>
              )}
            </div>

            <div className="flex items-center gap-2 text-sm text-[#E5E7EB]/65 pt-1">
              <ShieldCheck className="w-4 h-4 text-[#7C8CFF] shrink-0" />
              <span>Tus datos se usan únicamente para entregarte la licencia o servicio.</span>
            </div>

            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2.5 text-sm font-medium text-[#E5E7EB] hover:text-white cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="px-5 py-2.5 text-sm font-semibold text-white bg-[#3535D9] hover:bg-[#2929B8] disabled:opacity-60 rounded-xl transition-colors cursor-pointer"
              >
                {submitting ? 'Registrando...' : 'Confirmar adquisición'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};
