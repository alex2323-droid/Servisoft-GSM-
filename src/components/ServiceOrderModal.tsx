import React, { useEffect, useState } from 'react';
import {
  X,
  MessageCircle,
  Mail,
  CheckCircle2,
  AlertCircle,
  ShieldCheck,
  Smartphone,
  ClipboardList,
  Clock,
  Copy,
  Check,
  Star,
} from 'lucide-react';
import { User } from 'firebase/auth';
import { doc, serverTimestamp, setDoc } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import {
  CatalogItemRecord,
  SiteConfigRecord,
  buildWhatsAppLink,
  resolveEstimatedDeliveryTime,
} from '../utils/catalogLogic';
import { getDeterministicUserId } from '../utils/authLogic';
import {
  validateServiceOrderInput,
  buildFirestoreServiceOrderPayload,
  generateOrderReference,
  sanitizeFirestoreId,
} from '../utils/orderLogic';

export interface PostPurchaseReviewSubmission {
  orderReference: string;
  itemTitle: string;
  authorName: string;
  rating: number;
  comment: string;
}

interface ServiceOrderModalProps {
  item: CatalogItemRecord | null;
  onClose: () => void;
  siteConfig: SiteConfigRecord;
  authToken: string | null;
  user: User | null;
  defaultAuthorName?: string;
  onSignInWithGoogle?: () => Promise<void>;
  onOpenMyOrders?: () => void;
  onSubmitReview?: (submission: PostPurchaseReviewSubmission) => Promise<void>;
}

interface CreatedOrderReceipt {
  id: string;
  reference: string;
  itemTitle: string;
  priceLabel: string;
  customerWhatsApp: string;
  customerEmail: string;
  createdAt: string;
  savedToCloud: boolean;
}

export const ServiceOrderModal: React.FC<ServiceOrderModalProps> = ({
  item,
  onClose,
  siteConfig,
  authToken,
  user,
  defaultAuthorName = '',
  onSignInWithGoogle,
  onOpenMyOrders,
  onSubmitReview,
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
  const [copiedRef, setCopiedRef] = useState(false);

  // Post-purchase review form state
  const [reviewAuthorName, setReviewAuthorName] = useState('');
  const [reviewRating, setReviewRating] = useState<number>(5);
  const [reviewComment, setReviewComment] = useState('');
  const [reviewError, setReviewError] = useState<string | null>(null);
  const [reviewSubmitting, setReviewSubmitting] = useState(false);
  const [reviewSubmitted, setReviewSubmitted] = useState(false);

  useEffect(() => {
    if (!item) return;
    setErrors({});
    setServerError(null);
    setReceipt(null);
    setCopiedRef(false);
    setReviewSubmitted(false);
    setReviewError(null);
    setReviewRating(5);
    setReviewComment('');
    if (user?.email && !customerEmail) {
      setCustomerEmail(user.email);
    }
    const candidateName =
      defaultAuthorName ||
      user?.displayName ||
      (user?.email ? user.email.split('@')[0] : '') ||
      '';
    setReviewAuthorName(candidateName);
  }, [item, user?.email, user?.displayName, defaultAuthorName]);

  if (!item) return null;

  const isLicenseLike = item.itemType === 'license' || item.ctaMode === 'license';
  const estimatedDeliveryTime = resolveEstimatedDeliveryTime(
    siteConfig,
    item.itemType,
    item.title,
    item.durationLabel
  );

  const handleCopyReference = async (refCode: string) => {
    try {
      await navigator.clipboard.writeText(refCode);
      setCopiedRef(true);
      setTimeout(() => setCopiedRef(false), 2500);
    } catch {
      setCopiedRef(false);
    }
  };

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

    const sanitized = validation.sanitized;
    const nowIso = new Date().toISOString();
    const generatedRef = generateOrderReference();
    const generatedId = sanitizeFirestoreId(
      `ord_${Date.now().toString(36)}_${generatedRef.slice(-6).toLowerCase()}`
    );

    const persistLocalCache = (orderReceipt: CreatedOrderReceipt) => {
      const localRecord = {
        id: orderReceipt.id,
        reference: orderReceipt.reference,
        itemId: sanitized.itemId,
        itemTitle: sanitized.itemTitle,
        itemType: sanitized.itemType,
        priceLabel: sanitized.priceLabel,
        customerWhatsApp: sanitized.customerWhatsApp,
        customerEmail: sanitized.customerEmail,
        deviceOrSerial: sanitized.deviceOrSerial || '',
        notes: sanitized.notes || '',
        accountUsername:
          defaultAuthorName || user?.displayName || user?.email || 'Cliente',
        ownershipConfirmed: true,
        status: 'pending' as const,
        createdAt: orderReceipt.createdAt,
        updatedAt: orderReceipt.createdAt,
      };
      try {
        const existingRaw = localStorage.getItem('servisoft_local_orders_v1');
        const list = existingRaw ? (JSON.parse(existingRaw) as unknown[]) : [];
        const updatedList = Array.isArray(list) ? [localRecord, ...list] : [localRecord];
        localStorage.setItem('servisoft_local_orders_v1', JSON.stringify(updatedList.slice(0, 200)));
      } catch {
        // ignore storage errors
      }
    };

    let finalReceipt: CreatedOrderReceipt = {
      id: generatedId,
      reference: generatedRef,
      itemTitle: sanitized.itemTitle,
      priceLabel: sanitized.priceLabel,
      customerWhatsApp: sanitized.customerWhatsApp,
      customerEmail: sanitized.customerEmail,
      createdAt: nowIso,
      savedToCloud: false,
    };

    try {
      // 1. Sync with server orders endpoint if reachable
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
          body: JSON.stringify(sanitized),
        });
        const data = await res.json().catch(() => ({}));
        if (res.ok && data.order) {
          finalReceipt = {
            ...(data.order as Omit<CreatedOrderReceipt, 'savedToCloud'>),
            id: sanitizeFirestoreId(String(data.order.id || generatedId)),
            savedToCloud: false,
          };
        } else if (res.status === 400 && typeof data.error === 'string' && data.error.trim()) {
          setServerError(data.error.trim());
          return;
        }
      } catch {
        // continue with generated receipt
      }

      // 2. Persist order to Firestore /service_orders/{orderId} across Web, APK, and PC
      const resolvedOwnerId =
        user && user.emailVerified
          ? user.uid
          : getDeterministicUserId(
              defaultAuthorName || sanitized.customerEmail || 'customer'
            );
      const firestoreDocId = sanitizeFirestoreId(finalReceipt.id || generatedId);
      const path = `service_orders/${firestoreDocId}`;
      const firestorePayload = buildFirestoreServiceOrderPayload(
        resolvedOwnerId,
        finalReceipt.reference,
        sanitized
      );
      try {
        await setDoc(doc(db, 'service_orders', firestoreDocId), {
          ...firestorePayload,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        finalReceipt = {
          ...finalReceipt,
          id: firestoreDocId,
          reference: firestorePayload.reference,
          savedToCloud: true,
        };
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, path);
      }

      if (!reviewAuthorName.trim() && sanitized.customerEmail) {
        setReviewAuthorName(sanitized.customerEmail.split('@')[0]);
      }

      persistLocalCache(finalReceipt);
      setReceipt(finalReceipt);
    } finally {
      setSubmitting(false);
    }
  };

  const handleReviewFormSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!receipt || !onSubmitReview) return;
    setReviewError(null);

    const cleanName = reviewAuthorName.trim();
    const cleanComment = reviewComment.trim();
    if (cleanName.length < 2) {
      setReviewError('Indica tu nombre o el nombre de tu taller (mínimo 2 caracteres).');
      return;
    }
    if (cleanComment.length < 5) {
      setReviewError('Escribe un comentario breve sobre tu compra (mínimo 5 caracteres).');
      return;
    }

    setReviewSubmitting(true);
    try {
      await onSubmitReview({
        orderReference: receipt.reference,
        itemTitle: receipt.itemTitle,
        authorName: cleanName,
        rating: reviewRating,
        comment: cleanComment,
      });
      setReviewSubmitted(true);
    } catch (err) {
      setReviewError(
        err instanceof Error && err.message
          ? err.message
          : 'No se pudo publicar tu comentario. Inténtalo nuevamente.'
      );
    } finally {
      setReviewSubmitting(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="service-order-modal-title"
      className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto"
    >
      <div className="bg-[#0E1028] border border-white/15 rounded-2xl max-w-lg w-full p-6 sm:p-7 space-y-5 shadow-2xl my-auto max-h-[92vh] overflow-y-auto">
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

        {/* Selected item summary + editable estimated delivery time */}
        <div className="pb-4 border-b border-white/10 space-y-2">
          <div className="text-sm text-[#E5E7EB]/65">{item.category}</div>
          <div className="text-base font-bold text-white">{item.title}</div>
          <div className="flex items-center justify-between text-sm text-[#E5E7EB]/80 pt-1 tabular-nums">
            <span>{item.durationLabel}</span>
            <strong className="text-white font-semibold">{item.priceLabel}</strong>
          </div>
          <div className="flex items-center gap-2 text-xs text-[#9BA7FF] pt-1">
            <Clock className="w-3.5 h-3.5 shrink-0" />
            <span>
              Tiempo estimado de entrega: <strong className="text-white">{estimatedDeliveryTime}</strong>
            </span>
          </div>
        </div>

        {!user && !authToken && !receipt && onSignInWithGoogle && (
          <div className="p-3.5 rounded-xl bg-[#080914] border border-white/12 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <p className="text-xs text-[#E5E7EB]/80 leading-relaxed">
              Conecta tu cuenta de Google para guardar este pedido en tu historial en la nube de{' '}
              <strong className="text-white">Mis Pedidos</strong>.
            </p>
            <button
              type="button"
              onClick={async () => {
                setServerError(null);
                try {
                  await onSignInWithGoogle();
                } catch (err) {
                  setServerError(
                    err instanceof Error && err.message
                      ? err.message
                      : 'No se pudo completar el acceso con Google.'
                  );
                }
              }}
              className="px-3.5 py-2 text-xs font-semibold text-white bg-[#3535D9] hover:bg-[#2929B8] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Conectar Google
            </button>
          </div>
        )}

        {receipt ? (
          <div className="space-y-5">
            <div className="p-4 rounded-xl bg-emerald-950/50 border border-emerald-500/35 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 font-semibold text-white">
                  <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
                  <span>Solicitud registrada correctamente</span>
                </div>
                <button
                  type="button"
                  onClick={() => void handleCopyReference(receipt.reference)}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold text-white bg-[#080914] hover:bg-white/10 border border-white/15 rounded-lg transition-colors cursor-pointer shrink-0"
                >
                  {copiedRef ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-emerald-400" />
                      <span>Copiado</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5 text-[#9BA7FF]" />
                      <span>Copiar código</span>
                    </>
                  )}
                </button>
              </div>
              <p className="text-sm text-emerald-100/90 leading-relaxed">
                Referencia <strong className="text-white font-mono tabular-nums">{receipt.reference}</strong>.
                Enviaremos tu licencia o instrucciones del servicio al WhatsApp{' '}
                <strong className="text-white tabular-nums">{receipt.customerWhatsApp}</strong> y al
                correo <strong className="text-white">{receipt.customerEmail}</strong>.
              </p>
              <div className="flex items-center gap-2 text-xs text-emerald-200/90 pt-1">
                <Clock className="w-3.5 h-3.5 text-emerald-300 shrink-0" />
                <span>
                  Tiempo estimado de entrega:{' '}
                  <strong className="text-white">{estimatedDeliveryTime}</strong>
                </span>
              </div>
              {receipt.savedToCloud && (
                <p className="text-xs text-emerald-300/90">
                  Pedido guardado en tu cuenta y visible al instante en Mis Pedidos.
                </p>
              )}
            </div>

            {/* Post-Purchase Customer Review & Star Rating Form */}
            {onSubmitReview && (
              <div className="p-4 rounded-xl bg-[#080914] border border-white/12 space-y-3.5">
                <div className="space-y-1">
                  <h3 className="text-sm font-bold text-white">
                    Califica tu experiencia de compra
                  </h3>
                  <p className="text-xs text-[#E5E7EB]/70">
                    Deja una puntuación de 1 a 5 estrellas y un comentario sobre tu solicitud{' '}
                    <span className="font-mono text-white">{receipt.reference}</span>.
                  </p>
                </div>

                {reviewSubmitted ? (
                  <div className="p-3 rounded-lg bg-emerald-950/50 border border-emerald-500/35 flex items-center gap-2 text-xs text-emerald-200">
                    <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                    <span>
                      ¡Gracias! Tu comentario y puntuación de {reviewRating} estrellas ya aparecen en
                      el carrusel de opiniones de la página.
                    </span>
                  </div>
                ) : (
                  <form onSubmit={handleReviewFormSubmit} className="space-y-3">
                    {reviewError && (
                      <div className="p-2.5 rounded-lg bg-red-950/60 border border-red-500/40 text-xs text-red-200">
                        {reviewError}
                      </div>
                    )}

                    {/* 1-5 Star Selector */}
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-medium text-[#E5E7EB]">Tu puntuación:</span>
                      <div
                        role="radiogroup"
                        aria-label="Seleccionar puntuación de 1 a 5 estrellas"
                        className="inline-flex items-center gap-1"
                      >
                        {[1, 2, 3, 4, 5].map((starValue) => {
                          const active = starValue <= reviewRating;
                          return (
                            <button
                              key={starValue}
                              type="button"
                              role="radio"
                              aria-checked={reviewRating === starValue}
                              aria-label={`${starValue} ${starValue === 1 ? 'estrella' : 'estrellas'}`}
                              onClick={() => setReviewRating(starValue)}
                              className="p-1 rounded-md hover:bg-white/10 transition-colors cursor-pointer"
                            >
                              <Star
                                className={`w-5 h-5 ${
                                  active
                                    ? 'text-amber-400 fill-amber-400'
                                    : 'text-white/25'
                                }`}
                              />
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <div>
                      <label
                        htmlFor="post-order-review-author"
                        className="block text-xs font-medium text-[#E5E7EB]/85 mb-1"
                      >
                        Tu nombre o nombre del taller
                      </label>
                      <input
                        id="post-order-review-author"
                        type="text"
                        required
                        maxLength={80}
                        value={reviewAuthorName}
                        onChange={(e) => setReviewAuthorName(e.target.value)}
                        placeholder="Ej. Taller GSM Express"
                        className="w-full px-3 py-2 text-xs bg-[#0E1028] border border-white/15 focus:border-[#3535D9] rounded-lg text-white outline-none"
                      />
                    </div>

                    <div>
                      <label
                        htmlFor="post-order-review-comment"
                        className="block text-xs font-medium text-[#E5E7EB]/85 mb-1"
                      >
                        Tu comentario
                      </label>
                      <textarea
                        id="post-order-review-comment"
                        rows={2}
                        required
                        maxLength={500}
                        value={reviewComment}
                        onChange={(e) => setReviewComment(e.target.value)}
                        placeholder="Comparte qué te pareció la atención, rapidez o plataforma..."
                        className="w-full px-3 py-2 text-xs bg-[#0E1028] border border-white/15 focus:border-[#3535D9] rounded-lg text-white outline-none"
                      />
                    </div>

                    <div className="flex justify-end">
                      <button
                        type="submit"
                        disabled={reviewSubmitting}
                        className="px-4 py-2 text-xs font-semibold text-white bg-[#3535D9] hover:bg-[#2929B8] disabled:opacity-60 rounded-lg transition-colors cursor-pointer"
                      >
                        {reviewSubmitting ? 'Publicando...' : 'Publicar comentario y puntuación'}
                      </button>
                    </div>
                  </form>
                )}
              </div>
            )}

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2.5 text-sm font-medium text-[#E5E7EB] hover:text-white rounded-xl transition-colors cursor-pointer"
              >
                Cerrar
              </button>
              {onOpenMyOrders && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenMyOrders();
                  }}
                  className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-[#080914] hover:bg-white/10 border border-white/15 rounded-xl transition-colors cursor-pointer"
                >
                  <ClipboardList className="w-4 h-4" />
                  <span>Ver en Mis Pedidos</span>
                </button>
              )}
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
