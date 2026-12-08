import React, { useEffect, useState } from 'react';
import {
  Settings,
  Plus,
  Trash2,
  Save,
  X,
  LogIn,
  LogOut,
  Database,
  CheckCircle2,
  AlertCircle,
  ShieldCheck,
  MessageCircle,
  Mail,
  RefreshCw,
  Upload,
  RotateCcw,
  Cloud,
  CloudOff,
  Image as ImageIcon,
  Star,
  Clock,
} from 'lucide-react';
import { User } from 'firebase/auth';
import {
  collection,
  doc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  updateDoc,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import {
  CatalogItemRecord,
  CatalogItemType,
  AvailabilityStatus,
  SiteConfigRecord,
  CustomerReviewRecord,
  DEFAULT_DELIVERY_ESTIMATES,
  TOOL_CATEGORIES,
  LICENSE_CATEGORIES,
  TUTORIAL_CATEGORIES,
  sanitizeCatalogPayload,
  buildWhatsAppLink,
} from '../utils/catalogLogic';
import { PublicUserAccount } from '../utils/authLogic';
import { ServiceOrderRecord, ServiceOrderStatus } from '../utils/orderLogic';
import {
  SiteMediaMap,
  SiteMediaSlot,
  SITE_MEDIA_SLOT_META,
  compressDeviceImage,
} from '../utils/imageCompression';

interface SyncResult {
  syncedToCloud: boolean;
}

export type AdminPanelTab = 'orders' | 'catalog' | 'company' | 'media' | 'reviews';

export interface AdminReviewDraftInput {
  id?: string;
  authorName: string;
  itemTitle: string;
  orderReference: string;
  rating: number;
  comment: string;
  isSample: boolean;
}

interface AdminPanelModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialTab?: AdminPanelTab;
  account: PublicUserAccount | null;
  authToken: string | null;
  user: User | null;
  isGoogleAdmin: boolean;
  adminGoogleEmails: readonly string[];
  onSignIn: () => Promise<void>;
  onSignOut: () => Promise<void>;
  catalogItems: CatalogItemRecord[];
  onSaveCatalogItem: (item: CatalogItemRecord, isNew: boolean) => Promise<SyncResult>;
  onDeleteCatalogItem: (itemId: string) => Promise<SyncResult>;
  siteConfig: SiteConfigRecord;
  onSaveSiteConfig: (config: SiteConfigRecord) => Promise<SyncResult>;
  siteMedia: SiteMediaMap;
  onSaveSiteMedia: (
    slot: SiteMediaSlot,
    imageData: string,
    altText: string
  ) => Promise<SyncResult>;
  onResetSiteMedia: (slot: SiteMediaSlot) => Promise<SyncResult>;
  reviews: CustomerReviewRecord[];
  onSaveReview: (review: AdminReviewDraftInput) => Promise<SyncResult>;
  onDeleteReview: (reviewId: string) => Promise<SyncResult>;
}

interface MediaDraftState {
  imageData: string;
  altText: string;
  approxKb?: number;
  dirty: boolean;
}

const MEDIA_SLOTS: SiteMediaSlot[] = ['hero', 'diag', 'license'];

export const AdminPanelModal: React.FC<AdminPanelModalProps> = ({
  isOpen,
  onClose,
  initialTab = 'orders',
  account,
  authToken,
  user,
  isGoogleAdmin,
  adminGoogleEmails,
  onSignIn,
  onSignOut,
  catalogItems,
  onSaveCatalogItem,
  onDeleteCatalogItem,
  siteConfig,
  onSaveSiteConfig,
  siteMedia,
  onSaveSiteMedia,
  onResetSiteMedia,
  reviews,
  onSaveReview,
  onDeleteReview,
}) => {
  const [activeTab, setActiveTab] = useState<AdminPanelTab>(initialTab);
  const [filterType, setFilterType] = useState<CatalogItemType>('service');
  const [editingItem, setEditingItem] = useState<CatalogItemRecord | null>(null);
  const [isCreatingNew, setIsCreatingNew] = useState(false);
  const [configDraft, setConfigDraft] = useState<SiteConfigRecord>(siteConfig);
  const [feedbackMsg, setFeedbackMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [saving, setSaving] = useState(false);
  const [connectingGoogle, setConnectingGoogle] = useState(false);
  const [orders, setOrders] = useState<ServiceOrderRecord[]>([]);
  const [loadingOrders, setLoadingOrders] = useState(false);

  // Admin review editor state
  const [editingReview, setEditingReview] = useState<AdminReviewDraftInput | null>(null);
  const [savingReview, setSavingReview] = useState(false);

  const [mediaDrafts, setMediaDrafts] = useState<Record<SiteMediaSlot, MediaDraftState>>({
    hero: { imageData: siteMedia.hero.imageData, altText: siteMedia.hero.altText, dirty: false },
    diag: { imageData: siteMedia.diag.imageData, altText: siteMedia.diag.altText, dirty: false },
    license: {
      imageData: siteMedia.license.imageData,
      altText: siteMedia.license.altText,
      dirty: false,
    },
  });
  const [busyMediaSlot, setBusyMediaSlot] = useState<SiteMediaSlot | null>(null);

  const isAdminAccount = account?.role === 'admin' || isGoogleAdmin;
  const adminEmailsLabel = adminGoogleEmails.join(' o ');

  useEffect(() => {
    if (isOpen) {
      setActiveTab(initialTab);
    }
  }, [isOpen, initialTab]);

  useEffect(() => {
    setConfigDraft({
      ...siteConfig,
      deliveryEstimates: {
        ...DEFAULT_DELIVERY_ESTIMATES,
        ...(siteConfig.deliveryEstimates || {}),
      },
    });
  }, [siteConfig]);

  useEffect(() => {
    setMediaDrafts((prev) => ({
      hero: prev.hero.dirty
        ? prev.hero
        : { imageData: siteMedia.hero.imageData, altText: siteMedia.hero.altText, dirty: false },
      diag: prev.diag.dirty
        ? prev.diag
        : { imageData: siteMedia.diag.imageData, altText: siteMedia.diag.altText, dirty: false },
      license: prev.license.dirty
        ? prev.license
        : {
            imageData: siteMedia.license.imageData,
            altText: siteMedia.license.altText,
            dirty: false,
          },
    }));
  }, [siteMedia]);

  const loadLocalOrders = (): ServiceOrderRecord[] => {
    try {
      const raw = localStorage.getItem('servisoft_local_orders_v1');
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? (parsed as ServiceOrderRecord[]) : [];
    } catch {
      return [];
    }
  };

  const fetchOrders = async () => {
    if (!isAdminAccount || (!authToken && !isGoogleAdmin)) return;
    setLoadingOrders(true);
    const localList = loadLocalOrders();
    const mergedMap = new Map<string, ServiceOrderRecord>();

    try {
      if (isGoogleAdmin) {
        try {
          const qOrders = query(collection(db, 'service_orders'), limit(50));
          const snap = await getDocs(qOrders);
          snap.docs.forEach((docSnap) => {
            const d = docSnap.data();
            const createdIso =
              d.createdAt && typeof d.createdAt.toDate === 'function'
                ? d.createdAt.toDate().toISOString()
                : new Date().toISOString();
            const updatedIso =
              d.updatedAt && typeof d.updatedAt.toDate === 'function'
                ? d.updatedAt.toDate().toISOString()
                : createdIso;
            const rec: ServiceOrderRecord = {
              id: docSnap.id,
              reference: String(d.reference || docSnap.id),
              itemId: String(d.itemId || ''),
              itemTitle: String(d.itemTitle || 'Servicio GSM'),
              itemType: d.itemType || 'service',
              priceLabel: String(d.priceLabel || 'Consultar tarifa'),
              customerWhatsApp: String(d.customerWhatsApp || ''),
              customerEmail: String(d.customerEmail || ''),
              deviceOrSerial: String(d.deviceOrSerial || ''),
              notes: String(d.notes || ''),
              accountUsername: String(d.customerEmail || 'Cliente'),
              ownershipConfirmed: Boolean(d.ownershipConfirmed),
              status: (d.status as ServiceOrderStatus) || 'pending',
              createdAt: createdIso,
              updatedAt: updatedIso,
            };
            mergedMap.set(rec.reference, rec);
          });
        } catch (err) {
          handleFirestoreError(err, OperationType.LIST, 'service_orders');
        }
      }

      if (authToken) {
        try {
          const res = await fetch('/api/orders', {
            headers: { Authorization: `Bearer ${authToken}` },
          });
          if (res.ok) {
            const data = await res.json();
            const serverList = Array.isArray(data.orders) ? (data.orders as ServiceOrderRecord[]) : [];
            for (const ord of serverList) {
              if (ord && ord.reference && !mergedMap.has(ord.reference)) {
                mergedMap.set(ord.reference, ord);
              }
            }
          }
        } catch {
          // continue with cloud + local orders
        }
      }

      for (const ord of localList) {
        if (ord && ord.reference && !mergedMap.has(ord.reference)) {
          mergedMap.set(ord.reference, ord);
        }
      }
      setOrders(Array.from(mergedMap.values()));
    } finally {
      setLoadingOrders(false);
    }
  };

  useEffect(() => {
    if (isOpen && isAdminAccount && (authToken || isGoogleAdmin)) {
      void fetchOrders();
    }
  }, [isOpen, isAdminAccount, authToken, isGoogleAdmin, user?.uid]);

  // Never render admin UI to non-admin users
  if (!isOpen || !isAdminAccount) return null;

  const filteredItems = catalogItems.filter((i) => i.itemType === filterType);

  const handleConnectGoogleAdmin = async () => {
    setConnectingGoogle(true);
    setFeedbackMsg(null);
    try {
      await onSignIn();
      setFeedbackMsg({
        type: 'ok',
        text: 'Cuenta Google conectada. Ya puedes guardar cambios globales para web, APK y PC.',
      });
    } catch (err) {
      setFeedbackMsg({
        type: 'err',
        text:
          err instanceof Error
            ? err.message
            : 'No se pudo conectar la cuenta Google de administrador.',
      });
    } finally {
      setConnectingGoogle(false);
    }
  };

  const handleToggleOrderStatus = async (order: ServiceOrderRecord) => {
    if (!authToken && !isGoogleAdmin) return;
    const nextStatus: ServiceOrderStatus = order.status === 'delivered' ? 'pending' : 'delivered';
    setOrders((prev) => {
      const next = prev.map((o) =>
        o.reference === order.reference ? { ...o, status: nextStatus } : o
      );
      try {
        localStorage.setItem('servisoft_local_orders_v1', JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
    setFeedbackMsg({
      type: 'ok',
      text:
        nextStatus === 'delivered'
          ? `Pedido ${order.reference} marcado como entregado.`
          : `Pedido ${order.reference} devuelto a pendiente.`,
    });

    if (isGoogleAdmin && order.id) {
      const path = `service_orders/${order.id}`;
      try {
        await updateDoc(doc(db, 'service_orders', order.id), {
          status: nextStatus,
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        const msg = err instanceof Error ? err.message.toLowerCase() : '';
        if (msg.includes('permission') || msg.includes('insufficient')) {
          handleFirestoreError(err, OperationType.UPDATE, path);
        }
      }
    }

    if (authToken) {
      try {
        await fetch(`/api/orders/${encodeURIComponent(order.id)}`, {
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${authToken}`,
          },
          body: JSON.stringify({ status: nextStatus }),
        });
      } catch {
        // local state already updated
      }
    }
  };

  const startNewItem = () => {
    const defaultCategory =
      filterType === 'tool'
        ? TOOL_CATEGORIES[1]
        : filterType === 'license'
        ? LICENSE_CATEGORIES[1]
        : filterType === 'tutorial'
        ? TUTORIAL_CATEGORIES[1]
        : 'Servicio GSM';

    setIsCreatingNew(true);
    setEditingItem({
      id: `item-${Date.now()}`,
      itemType: filterType,
      title: '',
      category: defaultCategory,
      description: '',
      features: ['Servicio actualizado por Servisoft GSM', 'Soporte técnico directo'],
      priceLabel: 'Consultar tarifa',
      durationLabel: 'Entrega rápida',
      availability: 'available',
      ctaMode:
        filterType === 'license' ? 'license' : filterType === 'tutorial' ? 'guide' : 'service',
      isDemo: false,
      isPublic: true,
      authorId: account?.id || user?.uid || 'admin_servisoftgsm',
    });
  };

  const handleSaveItemForm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingItem) return;

    const validation = sanitizeCatalogPayload({
      ...editingItem,
      authorId: account?.id || user?.uid || 'admin_servisoftgsm',
    });

    if (!validation.valid) {
      setFeedbackMsg({ type: 'err', text: validation.error || 'Datos inválidos.' });
      return;
    }

    setSaving(true);
    try {
      const result = await onSaveCatalogItem(
        {
          ...editingItem,
          ...validation.sanitized!,
        },
        isCreatingNew
      );
      setFeedbackMsg(
        result.syncedToCloud
          ? {
              type: 'ok',
              text: 'Elemento guardado y sincronizado en la nube. Ya se refleja en la web, el APK y la app de PC.',
            }
          : {
              type: 'err',
              text: `Guardado solo en este dispositivo. Conecta tu Google (${adminEmailsLabel}) arriba para publicarlo en la web y en las demás apps.`,
            }
      );
      setEditingItem(null);
      setIsCreatingNew(false);
    } catch (err) {
      setFeedbackMsg({
        type: 'err',
        text: err instanceof Error ? err.message : 'Error al guardar el elemento.',
      });
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteItemClick = async (itemId: string) => {
    try {
      const result = await onDeleteCatalogItem(itemId);
      setFeedbackMsg(
        result.syncedToCloud
          ? { type: 'ok', text: 'Elemento eliminado en la web, el APK y la app de PC.' }
          : {
              type: 'err',
              text: `Eliminado solo en este dispositivo. Conecta tu Google (${adminEmailsLabel}) para sincronizarlo globalmente.`,
            }
      );
    } catch (err) {
      setFeedbackMsg({
        type: 'err',
        text: err instanceof Error ? err.message : 'No se pudo eliminar el elemento.',
      });
    }
  };

  const handleSaveConfigForm = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const result = await onSaveSiteConfig(configDraft);
      setFeedbackMsg(
        result.syncedToCloud
          ? {
              type: 'ok',
              text: 'Configuración guardada y sincronizada en vivo. Ya aparece en la web, el APK y la app de PC.',
            }
          : {
              type: 'err',
              text: `Guardado solo en este dispositivo. Conecta tu cuenta Google (${adminEmailsLabel}) arriba para que el cambio aparezca en la web y en las demás apps.`,
            }
      );
    } catch (err) {
      setFeedbackMsg({
        type: 'err',
        text: err instanceof Error ? err.message : 'Error al guardar la configuración.',
      });
    } finally {
      setSaving(false);
    }
  };

  const handlePickDeviceImage = async (
    slot: SiteMediaSlot,
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setBusyMediaSlot(slot);
    setFeedbackMsg(null);
    try {
      const compressed = await compressDeviceImage(file, slot);
      setMediaDrafts((prev) => ({
        ...prev,
        [slot]: {
          ...prev[slot],
          imageData: compressed.dataUrl,
          approxKb: compressed.approxKb,
          dirty: true,
        },
      }));
      setFeedbackMsg({
        type: 'ok',
        text: `Imagen preparada (${compressed.width}x${compressed.height} · ~${compressed.approxKb} KB). Pulsa "Guardar y publicar imagen" para aplicarla en toda la plataforma.`,
      });
    } catch (err) {
      setFeedbackMsg({
        type: 'err',
        text: err instanceof Error ? err.message : 'No se pudo procesar la imagen seleccionada.',
      });
    } finally {
      setBusyMediaSlot(null);
    }
  };

  const handleSaveMediaSlot = async (slot: SiteMediaSlot) => {
    const draft = mediaDrafts[slot];
    setBusyMediaSlot(slot);
    setFeedbackMsg(null);
    try {
      const result = await onSaveSiteMedia(slot, draft.imageData, draft.altText);
      setMediaDrafts((prev) => ({
        ...prev,
        [slot]: { ...prev[slot], dirty: false },
      }));
      setFeedbackMsg(
        result.syncedToCloud
          ? {
              type: 'ok',
              text: `Imagen "${SITE_MEDIA_SLOT_META[slot].label}" publicada en la web, el APK y la app de PC.`,
            }
          : {
              type: 'err',
              text: `Imagen guardada solo en este dispositivo. Conecta Google (${adminEmailsLabel}) arriba para publicarla en la web y las demás apps.`,
            }
      );
    } catch (err) {
      setFeedbackMsg({
        type: 'err',
        text: err instanceof Error ? err.message : 'Error al guardar la imagen.',
      });
    } finally {
      setBusyMediaSlot(null);
    }
  };

  const handleResetMediaSlot = async (slot: SiteMediaSlot) => {
    setBusyMediaSlot(slot);
    setFeedbackMsg(null);
    try {
      const result = await onResetSiteMedia(slot);
      setMediaDrafts((prev) => ({
        ...prev,
        [slot]: {
          imageData: siteMedia[slot].imageData,
          altText: SITE_MEDIA_SLOT_META[slot].defaultAlt,
          dirty: false,
        },
      }));
      setFeedbackMsg(
        result.syncedToCloud
          ? {
              type: 'ok',
              text: `Imagen "${SITE_MEDIA_SLOT_META[slot].label}" restaurada a la versión original en toda la plataforma.`,
            }
          : {
              type: 'ok',
              text: `Imagen "${SITE_MEDIA_SLOT_META[slot].label}" restaurada localmente.`,
            }
      );
    } catch (err) {
      setFeedbackMsg({
        type: 'err',
        text: err instanceof Error ? err.message : 'Error al restaurar la imagen original.',
      });
    } finally {
      setBusyMediaSlot(null);
    }
  };

  const pendingOrdersCount = orders.filter((o) => o.status === 'pending').length;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="admin-panel-title"
      className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto"
    >
      <div className="bg-[#0E1028] border border-white/15 rounded-2xl max-w-5xl w-full p-6 space-y-5 shadow-2xl my-auto max-h-[92vh] overflow-y-auto">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 pb-4">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-[#3535D9]/20 text-[#8F9BFF]">
              <Settings className="w-5 h-5" />
            </div>
            <div>
              <h2 id="admin-panel-title" className="text-lg font-bold text-white">
                Panel de Administración de Servisoft GSM
              </h2>
              <p className="text-sm text-[#E5E7EB]/75">
                Gestiona pedidos, catálogo, datos de contacto e imágenes de muestra en web, APK y PC.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="flex items-center gap-2 text-sm text-[#E5E7EB]">
              <ShieldCheck className="w-4 h-4 text-[#7C8CFF]" />
              <span>
                Admin: <strong className="text-white">{account?.username || user?.email}</strong>
              </span>
            </div>

            {user ? (
              <button
                type="button"
                onClick={onSignOut}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-sm font-medium bg-[#080914] hover:bg-white/10 text-[#E5E7EB] border border-white/15 rounded-lg transition-colors cursor-pointer"
              >
                <LogOut className="w-4 h-4" />
                <span>Desconectar Google</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => void handleConnectGoogleAdmin()}
                disabled={connectingGoogle}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-sm font-semibold bg-[#3535D9] hover:bg-[#2929B8] disabled:opacity-60 text-white rounded-lg transition-colors cursor-pointer"
              >
                <LogIn className="w-4 h-4" />
                <span>{connectingGoogle ? 'Conectando...' : 'Conectar Google Admin'}</span>
              </button>
            )}

            <button
              type="button"
              onClick={onClose}
              aria-label="Cerrar panel de administración"
              className="p-2 text-[#E5E7EB]/70 hover:text-white rounded-lg transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Cloud Sync Banner */}
        {isGoogleAdmin || (isAdminAccount && Boolean(authToken)) ? (
          <div className="p-3.5 rounded-xl bg-emerald-950/45 border border-emerald-500/35 flex flex-wrap items-center justify-between gap-3 text-sm text-emerald-100">
            <div className="flex items-center gap-2.5">
              <Cloud className="w-4 h-4 text-emerald-400 shrink-0" />
              <span>
                <strong>Sincronización activa</strong> (
                {user?.email || account?.username || 'Administrador'}). Todos los cambios que
                guardes aquí se publican en el servidor y se actualizan en la plataforma.
              </span>
            </div>
            {!isGoogleAdmin && (
              <button
                type="button"
                onClick={() => void handleConnectGoogleAdmin()}
                disabled={connectingGoogle}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-400/40 text-emerald-100 rounded-lg transition-colors shrink-0 cursor-pointer"
              >
                <LogIn className="w-3.5 h-3.5" />
                <span>{connectingGoogle ? 'Conectando...' : 'Vincular Google (opcional)'}</span>
              </button>
            )}
          </div>
        ) : (
          <div className="p-3.5 rounded-xl bg-amber-950/50 border border-amber-500/45 flex flex-wrap items-center justify-between gap-3 text-sm text-amber-100">
            <div className="flex items-start gap-2.5 max-w-2xl">
              <CloudOff className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
              <span>
                {user
                  ? `Estás conectado con ${user.email}, que no tiene permisos globales. Cambia a ${adminEmailsLabel} para que tus cambios aparezcan en la web, el APK y la app de PC.`
                  : `Inicia sesión con tu cuenta administradora (${adminEmailsLabel}) para sincronizar tus cambios en toda la plataforma.`}
              </span>
            </div>
            <button
              type="button"
              onClick={() => void handleConnectGoogleAdmin()}
              disabled={connectingGoogle}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-sm font-semibold bg-amber-500 hover:bg-amber-400 text-[#080914] rounded-lg transition-colors shrink-0 cursor-pointer"
            >
              <LogIn className="w-4 h-4" />
              <span>{connectingGoogle ? 'Conectando...' : 'Conectar Google Admin'}</span>
            </button>
          </div>
        )}

        {feedbackMsg && (
          <div
            className={`p-3.5 rounded-xl border flex items-center justify-between text-sm ${
              feedbackMsg.type === 'ok'
                ? 'bg-emerald-950/60 border-emerald-500/40 text-emerald-200'
                : 'bg-red-950/60 border-red-500/40 text-red-200'
            }`}
          >
            <div className="flex items-center gap-2">
              {feedbackMsg.type === 'ok' ? (
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
              ) : (
                <AlertCircle className="w-4 h-4 text-red-400 shrink-0" />
              )}
              <span>{feedbackMsg.text}</span>
            </div>
            <button
              type="button"
              onClick={() => setFeedbackMsg(null)}
              className="text-sm underline ml-4 cursor-pointer shrink-0"
            >
              Cerrar
            </button>
          </div>
        )}

        {/* Mode Tabs */}
        <div className="flex flex-wrap items-center gap-2 border-b border-white/10 pb-3">
          <button
            type="button"
            onClick={() => {
              setActiveTab('orders');
              void fetchOrders();
            }}
            className={`px-4 py-2 text-sm font-semibold rounded-xl transition-colors cursor-pointer tabular-nums ${
              activeTab === 'orders'
                ? 'bg-[#3535D9] text-white'
                : 'bg-[#080914] text-[#E5E7EB] hover:bg-white/10'
            }`}
          >
            Pedidos y entregas ({pendingOrdersCount} pendientes)
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('catalog')}
            className={`px-4 py-2 text-sm font-semibold rounded-xl transition-colors cursor-pointer ${
              activeTab === 'catalog'
                ? 'bg-[#3535D9] text-white'
                : 'bg-[#080914] text-[#E5E7EB] hover:bg-white/10'
            }`}
          >
            Catálogo y servicios
          </button>
          <button
            type="button"
            onClick={() => {
              setConfigDraft({
                ...siteConfig,
                deliveryEstimates: {
                  ...DEFAULT_DELIVERY_ESTIMATES,
                  ...(siteConfig.deliveryEstimates || {}),
                },
              });
              setActiveTab('company');
            }}
            className={`px-4 py-2 text-sm font-semibold rounded-xl transition-colors cursor-pointer ${
              activeTab === 'company'
                ? 'bg-[#3535D9] text-white'
                : 'bg-[#080914] text-[#E5E7EB] hover:bg-white/10'
            }`}
          >
            Contacto, tiempos de entrega y legales
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('media')}
            className={`inline-flex items-center gap-1.5 px-4 py-2 text-sm font-semibold rounded-xl transition-colors cursor-pointer ${
              activeTab === 'media'
                ? 'bg-[#3535D9] text-white'
                : 'bg-[#080914] text-[#E5E7EB] hover:bg-white/10'
            }`}
          >
            <ImageIcon className="w-4 h-4" />
            <span>Imágenes de muestra</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('reviews')}
            className={`inline-flex items-center gap-1.5 px-4 py-2 text-sm font-semibold rounded-xl transition-colors cursor-pointer ${
              activeTab === 'reviews'
                ? 'bg-[#3535D9] text-white'
                : 'bg-[#080914] text-[#E5E7EB] hover:bg-white/10'
            }`}
          >
            <Star className="w-4 h-4 text-amber-400" />
            <span>Comentarios ({reviews.length})</span>
          </button>
        </div>

        {activeTab === 'orders' && (
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-3">
              <p className="text-sm text-[#E5E7EB]/75">
                Aquí aparecen el número de WhatsApp y correo electrónico de cada cliente que
                adquiere un servicio o licencia para enviarle sus accesos.
              </p>
              <button
                type="button"
                onClick={() => void fetchOrders()}
                disabled={loadingOrders}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-sm font-medium bg-[#080914] hover:bg-white/10 text-white border border-white/15 rounded-xl transition-colors shrink-0 cursor-pointer"
              >
                <RefreshCw className={`w-4 h-4 ${loadingOrders ? 'animate-spin' : ''}`} />
                <span>Actualizar</span>
              </button>
            </div>

            {orders.length === 0 ? (
              <div className="p-10 text-center rounded-xl bg-[#080914] border border-white/10 space-y-2">
                <p className="text-base font-semibold text-white">Sin solicitudes registradas todavía</p>
                <p className="text-sm text-[#E5E7EB]/65">
                  Cuando un usuario adquiera un servicio, herramienta o licencia, su WhatsApp y
                  correo electrónico aparecerán aquí.
                </p>
              </div>
            ) : (
              <div className="divide-y divide-white/10 border border-white/10 rounded-xl bg-[#080914]">
                {orders.map((ord) => (
                  <div
                    key={ord.id}
                    className="p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
                  >
                    <div className="space-y-1.5 min-w-0">
                      <div className="text-sm text-[#E5E7EB]/65 tabular-nums">
                        <span className="text-white font-semibold">{ord.reference}</span>
                        <span aria-hidden="true"> · </span>
                        <span>{ord.priceLabel}</span>
                        <span aria-hidden="true"> · </span>
                        <span>Usuario: {ord.accountUsername}</span>
                        <span aria-hidden="true"> · </span>
                        <span
                          className={
                            ord.status === 'delivered' ? 'text-emerald-400' : 'text-amber-300'
                          }
                        >
                          {ord.status === 'delivered' ? 'Entregado' : 'Pendiente de entrega'}
                        </span>
                      </div>
                      <h4 className="text-base font-bold text-white">{ord.itemTitle}</h4>
                      <div className="flex flex-wrap items-center gap-x-5 gap-y-1 text-sm text-[#E5E7EB]/85 tabular-nums">
                        <span>
                          WhatsApp: <strong className="text-white">{ord.customerWhatsApp}</strong>
                        </span>
                        <span>
                          Correo: <strong className="text-white">{ord.customerEmail}</strong>
                        </span>
                      </div>
                      {(ord.deviceOrSerial || ord.notes) && (
                        <p className="text-sm text-[#E5E7EB]/65">
                          {ord.deviceOrSerial ? `Equipo / S/N: ${ord.deviceOrSerial}` : ''}
                          {ord.deviceOrSerial && ord.notes ? ' · ' : ''}
                          {ord.notes ? `Notas: ${ord.notes}` : ''}
                        </p>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <a
                        href={buildWhatsAppLink(
                          ord.customerWhatsApp,
                          `Hola, te escribimos de Servisoft GSM respecto a tu solicitud ${ord.reference} (${ord.itemTitle}).`
                        )}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 px-3 py-2 text-sm font-medium bg-[#10102D] hover:bg-[#3535D9] text-white border border-white/15 rounded-lg transition-colors"
                      >
                        <MessageCircle className="w-4 h-4" />
                        <span>WhatsApp</span>
                      </a>
                      <a
                        href={`mailto:${encodeURIComponent(ord.customerEmail)}?subject=${encodeURIComponent(
                          `Entrega Servisoft GSM - ${ord.reference} (${ord.itemTitle})`
                        )}`}
                        className="inline-flex items-center gap-1.5 px-3 py-2 text-sm font-medium bg-[#10102D] hover:bg-[#3535D9] text-white border border-white/15 rounded-lg transition-colors"
                      >
                        <Mail className="w-4 h-4" />
                        <span>Correo</span>
                      </a>
                      <button
                        type="button"
                        onClick={() => void handleToggleOrderStatus(ord)}
                        className={`px-3.5 py-2 text-sm font-semibold rounded-lg transition-colors cursor-pointer ${
                          ord.status === 'delivered'
                            ? 'bg-emerald-950/60 text-emerald-300 border border-emerald-500/40 hover:bg-emerald-900/60'
                            : 'bg-[#3535D9] hover:bg-[#2929B8] text-white'
                        }`}
                      >
                        {ord.status === 'delivered' ? 'Entregado' : 'Marcar entregado'}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {activeTab === 'catalog' && (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-1 bg-[#080914] p-1 rounded-xl border border-white/10">
                {(
                  [
                    { id: 'service', label: 'Servicios' },
                    { id: 'tool', label: 'Herramientas' },
                    { id: 'license', label: 'Licencias' },
                    { id: 'tutorial', label: 'Tutoriales' },
                  ] as const
                ).map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => {
                      setFilterType(t.id);
                      setEditingItem(null);
                    }}
                    className={`px-3.5 py-1.5 text-sm font-medium rounded-lg transition-colors cursor-pointer ${
                      filterType === t.id
                        ? 'bg-[#3535D9] text-white'
                        : 'text-[#E5E7EB] hover:text-white'
                    }`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={startNewItem}
                className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold bg-[#3535D9] hover:bg-[#2929B8] text-white rounded-xl transition-colors cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>Añadir nuevo elemento</span>
              </button>
            </div>

            {editingItem && (
              <form
                onSubmit={handleSaveItemForm}
                className="p-5 rounded-xl bg-[#080914] border border-[#3535D9]/60 space-y-4"
              >
                <div className="flex items-center justify-between">
                  <h3 className="text-base font-bold text-white">
                    {isCreatingNew ? 'Crear nuevo elemento' : `Editando: ${editingItem.title}`}
                  </h3>
                  <button
                    type="button"
                    onClick={() => setEditingItem(null)}
                    className="text-sm text-[#E5E7EB]/70 hover:text-white cursor-pointer"
                  >
                    Cancelar
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div>
                    <label htmlFor="admin-item-title" className="block text-sm text-[#E5E7EB] mb-1">
                      Nombre
                    </label>
                    <input
                      id="admin-item-title"
                      type="text"
                      required
                      value={editingItem.title}
                      onChange={(e) => setEditingItem({ ...editingItem, title: e.target.value })}
                      className="w-full px-3 py-2 text-sm bg-[#10102D] border border-white/15 rounded-lg text-white"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="admin-item-category"
                      className="block text-sm text-[#E5E7EB] mb-1"
                    >
                      Categoría
                    </label>
                    <input
                      id="admin-item-category"
                      type="text"
                      required
                      value={editingItem.category}
                      onChange={(e) =>
                        setEditingItem({ ...editingItem, category: e.target.value })
                      }
                      className="w-full px-3 py-2 text-sm bg-[#10102D] border border-white/15 rounded-lg text-white"
                    />
                  </div>
                  <div>
                    <label htmlFor="admin-item-price" className="block text-sm text-[#E5E7EB] mb-1">
                      Precio o tarifa
                    </label>
                    <input
                      id="admin-item-price"
                      type="text"
                      required
                      value={editingItem.priceLabel}
                      onChange={(e) =>
                        setEditingItem({ ...editingItem, priceLabel: e.target.value })
                      }
                      className="w-full px-3 py-2 text-sm bg-[#10102D] border border-white/15 rounded-lg text-white tabular-nums"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div>
                    <label
                      htmlFor="admin-item-duration"
                      className="block text-sm text-[#E5E7EB] mb-1"
                    >
                      Duración o tiempo estimado
                    </label>
                    <input
                      id="admin-item-duration"
                      type="text"
                      required
                      value={editingItem.durationLabel}
                      onChange={(e) =>
                        setEditingItem({ ...editingItem, durationLabel: e.target.value })
                      }
                      className="w-full px-3 py-2 text-sm bg-[#10102D] border border-white/15 rounded-lg text-white"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="admin-item-availability"
                      className="block text-sm text-[#E5E7EB] mb-1"
                    >
                      Disponibilidad
                    </label>
                    <select
                      id="admin-item-availability"
                      value={editingItem.availability}
                      onChange={(e) =>
                        setEditingItem({
                          ...editingItem,
                          availability: e.target.value as AvailabilityStatus,
                        })
                      }
                      className="w-full px-3 py-2 text-sm bg-[#10102D] border border-white/15 rounded-lg text-white"
                    >
                      <option value="available">Disponible</option>
                      <option value="consultation">Bajo consulta técnica</option>
                      <option value="maintenance">En actualización</option>
                    </select>
                  </div>
                  <div className="flex items-end pb-2">
                    <label className="inline-flex items-center gap-2 text-sm text-[#E5E7EB] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={editingItem.isDemo}
                        onChange={(e) =>
                          setEditingItem({ ...editingItem, isDemo: e.target.checked })
                        }
                        className="h-4 w-4 accent-[#3535D9]"
                      />
                      Marcar como demostración
                    </label>
                  </div>
                </div>

                <div>
                  <label htmlFor="admin-item-desc" className="block text-sm text-[#E5E7EB] mb-1">
                    Descripción técnica
                  </label>
                  <textarea
                    id="admin-item-desc"
                    rows={2}
                    required
                    value={editingItem.description}
                    onChange={(e) =>
                      setEditingItem({ ...editingItem, description: e.target.value })
                    }
                    className="w-full px-3 py-2 text-sm bg-[#10102D] border border-white/15 rounded-lg text-white"
                  />
                </div>

                <div className="flex justify-end">
                  <button
                    type="submit"
                    disabled={saving}
                    className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold bg-[#3535D9] hover:bg-[#2929B8] disabled:opacity-60 text-white rounded-xl transition-colors cursor-pointer"
                  >
                    <Save className="w-4 h-4" />
                    <span>{saving ? 'Guardando...' : 'Guardar cambios'}</span>
                  </button>
                </div>
              </form>
            )}

            <div className="divide-y divide-white/10 border border-white/10 rounded-xl bg-[#080914]">
              {filteredItems.map((item) => (
                <div
                  key={item.id}
                  className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="space-y-1">
                    <div className="text-sm text-[#E5E7EB]/65 tabular-nums">
                      <span>{item.category}</span>
                      <span aria-hidden="true"> · </span>
                      <span>{item.priceLabel}</span>
                      <span aria-hidden="true"> · </span>
                      <span>{item.durationLabel}</span>
                    </div>
                    <h4 className="text-base font-semibold text-white">{item.title}</h4>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        setIsCreatingNew(false);
                        setEditingItem(item);
                      }}
                      className="px-3.5 py-2 text-sm font-medium bg-[#10102D] hover:bg-[#3535D9] text-white border border-white/15 rounded-lg transition-colors cursor-pointer"
                    >
                      Editar
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleDeleteItemClick(item.id)}
                      aria-label={`Eliminar ${item.title}`}
                      className="p-2 text-red-400 hover:bg-red-950/50 rounded-lg transition-colors cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {activeTab === 'company' && (
          <form
            onSubmit={handleSaveConfigForm}
            className="space-y-4 bg-[#080914] p-5 rounded-xl border border-white/10"
          >
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm text-[#E5E7EB] mb-1">
                  Número de WhatsApp (solo dígitos con código de país)
                </label>
                <input
                  type="text"
                  required
                  value={configDraft.whatsappNumber}
                  onChange={(e) =>
                    setConfigDraft({ ...configDraft, whatsappNumber: e.target.value })
                  }
                  placeholder="Ej. 5215512345678"
                  className="w-full px-3 py-2 text-sm bg-[#10102D] border border-white/15 rounded-lg text-white tabular-nums"
                />
              </div>
              <div>
                <label className="block text-sm text-[#E5E7EB] mb-1">
                  Correo electrónico de soporte
                </label>
                <input
                  type="email"
                  required
                  value={configDraft.contactEmail}
                  onChange={(e) =>
                    setConfigDraft({ ...configDraft, contactEmail: e.target.value })
                  }
                  className="w-full px-3 py-2 text-sm bg-[#10102D] border border-white/15 rounded-lg text-white"
                />
              </div>
              <div>
                <label className="block text-sm text-[#E5E7EB] mb-1">Horario de atención</label>
                <input
                  type="text"
                  required
                  value={configDraft.businessHours}
                  onChange={(e) =>
                    setConfigDraft({ ...configDraft, businessHours: e.target.value })
                  }
                  className="w-full px-3 py-2 text-sm bg-[#10102D] border border-white/15 rounded-lg text-white"
                />
              </div>
              <div>
                <label className="block text-sm text-[#E5E7EB] mb-1">Denominación legal</label>
                <input
                  type="text"
                  required
                  value={configDraft.legalEntityName}
                  onChange={(e) =>
                    setConfigDraft({ ...configDraft, legalEntityName: e.target.value })
                  }
                  className="w-full px-3 py-2 text-sm bg-[#10102D] border border-white/15 rounded-lg text-white"
                />
              </div>
              <div>
                <label className="block text-sm text-[#E5E7EB] mb-1">Jurisdicción / País</label>
                <input
                  type="text"
                  required
                  value={configDraft.legalJurisdiction}
                  onChange={(e) =>
                    setConfigDraft({ ...configDraft, legalJurisdiction: e.target.value })
                  }
                  className="w-full px-3 py-2 text-sm bg-[#10102D] border border-white/15 rounded-lg text-white"
                />
              </div>
              <div>
                <label className="block text-sm text-[#E5E7EB] mb-1">ID fiscal / registro</label>
                <input
                  type="text"
                  required
                  value={configDraft.legalTaxId}
                  onChange={(e) =>
                    setConfigDraft({ ...configDraft, legalTaxId: e.target.value })
                  }
                  className="w-full px-3 py-2 text-sm bg-[#10102D] border border-white/15 rounded-lg text-white"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-sm text-[#E5E7EB] mb-1">Dirección legal</label>
                <input
                  type="text"
                  required
                  value={configDraft.legalAddress}
                  onChange={(e) =>
                    setConfigDraft({ ...configDraft, legalAddress: e.target.value })
                  }
                  className="w-full px-3 py-2 text-sm bg-[#10102D] border border-white/15 rounded-lg text-white"
                />
              </div>
            </div>

            {/* Editable Delivery Estimates Section */}
            <div className="pt-4 border-t border-white/10 space-y-3">
              <div className="flex items-center gap-2 text-sm font-bold text-white">
                <Clock className="w-4 h-4 text-[#8F9BFF]" />
                <span>Tiempos estimados de entrega (Editables en toda la página)</span>
              </div>
              <p className="text-xs text-[#E5E7EB]/75">
                Estos tiempos se muestran automáticamente en la portada, en cada pedido de compra, en
                Mis Pedidos y en la consulta rápida por código de referencia.
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm text-[#E5E7EB] mb-1">
                    Licencias digitales y recarga de créditos
                  </label>
                  <input
                    type="text"
                    required
                    value={
                      configDraft.deliveryEstimates?.licenses ??
                      DEFAULT_DELIVERY_ESTIMATES.licenses
                    }
                    onChange={(e) =>
                      setConfigDraft({
                        ...configDraft,
                        deliveryEstimates: {
                          ...DEFAULT_DELIVERY_ESTIMATES,
                          ...(configDraft.deliveryEstimates || {}),
                          licenses: e.target.value,
                        },
                      })
                    }
                    placeholder="Ej. 5 a 15 minutos (Entrega digital)"
                    className="w-full px-3 py-2 text-sm bg-[#10102D] border border-white/15 rounded-lg text-white"
                  />
                </div>

                <div>
                  <label className="block text-sm text-[#E5E7EB] mb-1">
                    Servicios remotos y asesorías 1 a 1
                  </label>
                  <input
                    type="text"
                    required
                    value={
                      configDraft.deliveryEstimates?.remoteServices ??
                      DEFAULT_DELIVERY_ESTIMATES.remoteServices
                    }
                    onChange={(e) =>
                      setConfigDraft({
                        ...configDraft,
                        deliveryEstimates: {
                          ...DEFAULT_DELIVERY_ESTIMATES,
                          ...(configDraft.deliveryEstimates || {}),
                          remoteServices: e.target.value,
                        },
                      })
                    }
                    placeholder="Ej. 15 a 45 minutos (Coordinación por WhatsApp)"
                    className="w-full px-3 py-2 text-sm bg-[#10102D] border border-white/15 rounded-lg text-white"
                  />
                </div>

                <div>
                  <label className="block text-sm text-[#E5E7EB] mb-1">
                    Desbloqueo de red iPhone por operadora
                  </label>
                  <input
                    type="text"
                    required
                    value={
                      configDraft.deliveryEstimates?.carrierUnlocks ??
                      DEFAULT_DELIVERY_ESTIMATES.carrierUnlocks
                    }
                    onChange={(e) =>
                      setConfigDraft({
                        ...configDraft,
                        deliveryEstimates: {
                          ...DEFAULT_DELIVERY_ESTIMATES,
                          ...(configDraft.deliveryEstimates || {}),
                          carrierUnlocks: e.target.value,
                        },
                      })
                    }
                    placeholder="Ej. 24 a 72 horas hábiles según operadora"
                    className="w-full px-3 py-2 text-sm bg-[#10102D] border border-white/15 rounded-lg text-white"
                  />
                </div>

                <div>
                  <label className="block text-sm text-[#E5E7EB] mb-1">
                    Herramientas y guías técnicas
                  </label>
                  <input
                    type="text"
                    required
                    value={
                      configDraft.deliveryEstimates?.toolsAndGuides ??
                      DEFAULT_DELIVERY_ESTIMATES.toolsAndGuides
                    }
                    onChange={(e) =>
                      setConfigDraft({
                        ...configDraft,
                        deliveryEstimates: {
                          ...DEFAULT_DELIVERY_ESTIMATES,
                          ...(configDraft.deliveryEstimates || {}),
                          toolsAndGuides: e.target.value,
                        },
                      })
                    }
                    placeholder="Ej. Acceso inmediato tras confirmación"
                    className="w-full px-3 py-2 text-sm bg-[#10102D] border border-white/15 rounded-lg text-white"
                  />
                </div>
              </div>
            </div>

            <div className="flex justify-end pt-2">
              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold bg-[#3535D9] hover:bg-[#2929B8] disabled:opacity-60 text-white rounded-xl transition-colors cursor-pointer"
              >
                <Database className="w-4 h-4" />
                <span>{saving ? 'Guardando...' : 'Guardar y sincronizar configuración'}</span>
              </button>
            </div>
          </form>
        )}

        {activeTab === 'media' && (
          <div className="space-y-4">
            <p className="text-sm text-[#E5E7EB]/80">
              Selecciona imágenes desde tu computadora o teléfono para reemplazar las fotos de
              muestra de la página principal. Se optimizan automáticamente y se sincronizan en la
              web, el APK y la app de PC.
            </p>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
              {MEDIA_SLOTS.map((slot) => {
                const meta = SITE_MEDIA_SLOT_META[slot];
                const draft = mediaDrafts[slot];
                const isBusy = busyMediaSlot === slot;
                const isCustomStored = siteMedia[slot].isCustom;

                return (
                  <div
                    key={slot}
                    className="bg-[#080914] border border-white/12 rounded-xl p-4 flex flex-col justify-between space-y-4"
                  >
                    <div className="space-y-3">
                      <div className="space-y-1">
                        <div className="flex items-center justify-between gap-2">
                          <h3 className="text-sm font-bold text-white">{meta.label}</h3>
                          <span className="text-xs text-[#9BA7FF]">
                            {draft.dirty
                              ? 'Pendiente de guardar'
                              : isCustomStored
                              ? 'Personalizada'
                              : 'Predeterminada'}
                          </span>
                        </div>
                        <p className="text-xs text-[#E5E7EB]/65">{meta.description}</p>
                      </div>

                      <div className="aspect-[16/9] rounded-lg overflow-hidden border border-white/10 bg-[#0E1028]">
                        <img
                          src={draft.imageData}
                          alt={draft.altText}
                          className="w-full h-full object-cover"
                        />
                      </div>

                      <div>
                        <label
                          htmlFor={`media-file-${slot}`}
                          className="w-full inline-flex items-center justify-center gap-2 px-3.5 py-2 text-sm font-semibold bg-[#10102D] hover:bg-[#3535D9] text-white border border-white/15 rounded-lg transition-colors cursor-pointer"
                        >
                          <Upload className="w-4 h-4" />
                          <span>
                            {isBusy ? 'Procesando...' : 'Elegir imagen del dispositivo'}
                          </span>
                        </label>
                        <input
                          id={`media-file-${slot}`}
                          type="file"
                          accept="image/*"
                          disabled={isBusy}
                          onChange={(e) => void handlePickDeviceImage(slot, e)}
                          className="sr-only"
                        />
                        {draft.approxKb && (
                          <p className="text-xs text-emerald-300 mt-1.5 tabular-nums">
                            Lista para publicar (~{draft.approxKb} KB optimizada)
                          </p>
                        )}
                      </div>

                      <div>
                        <label
                          htmlFor={`media-alt-${slot}`}
                          className="block text-xs text-[#E5E7EB]/80 mb-1"
                        >
                          Descripción de la imagen
                        </label>
                        <input
                          id={`media-alt-${slot}`}
                          type="text"
                          value={draft.altText}
                          onChange={(e) =>
                            setMediaDrafts((prev) => ({
                              ...prev,
                              [slot]: {
                                ...prev[slot],
                                altText: e.target.value,
                                dirty: true,
                              },
                            }))
                          }
                          className="w-full px-3 py-2 text-xs bg-[#10102D] border border-white/15 rounded-lg text-white"
                        />
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-white/10">
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => void handleSaveMediaSlot(slot)}
                        className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold bg-[#3535D9] hover:bg-[#2929B8] disabled:opacity-60 text-white rounded-lg transition-colors cursor-pointer"
                      >
                        <Save className="w-3.5 h-3.5" />
                        <span>{isBusy ? 'Guardando...' : 'Guardar y publicar'}</span>
                      </button>

                      {(isCustomStored || draft.dirty) && (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => void handleResetMediaSlot(slot)}
                          className="inline-flex items-center justify-center gap-1 px-2.5 py-2 text-xs font-medium bg-[#10102D] hover:bg-white/10 text-[#E5E7EB] border border-white/15 rounded-lg transition-colors cursor-pointer"
                          title="Restaurar imagen original"
                        >
                          <RotateCcw className="w-3.5 h-3.5" />
                          <span>Restaurar</span>
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {activeTab === 'reviews' && (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="space-y-1 max-w-2xl">
                <h3 className="text-base font-bold text-white">
                  Comentarios del carrusel inferior
                </h3>
                <p className="text-sm text-[#E5E7EB]/75">
                  Aquí puedes editar o eliminar los comentarios de muestra y agregar comentarios
                  reales directamente desde la página, además de moderar las opiniones que dejan los
                  clientes tras comprar.
                </p>
              </div>
              <button
                type="button"
                onClick={() =>
                  setEditingReview({
                    authorName: '',
                    itemTitle: 'UnlockTool — Licencia Digital',
                    orderReference: `SG-2026-REAL${Math.floor(10 + Math.random() * 89)}`,
                    rating: 5,
                    comment: '',
                    isSample: false,
                  })
                }
                className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold bg-[#3535D9] hover:bg-[#2929B8] text-white rounded-xl transition-colors cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>Agregar comentario real</span>
              </button>
            </div>

            {editingReview && (
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  setSavingReview(true);
                  setFeedbackMsg(null);
                  try {
                    const result = await onSaveReview(editingReview);
                    setEditingReview(null);
                    setFeedbackMsg(
                      result.syncedToCloud
                        ? {
                            type: 'ok',
                            text: 'Comentario publicado y sincronizado en el carrusel de toda la plataforma.',
                          }
                        : {
                            type: 'ok',
                            text: 'Comentario guardado en el carrusel.',
                          }
                    );
                  } catch (err) {
                    setFeedbackMsg({
                      type: 'err',
                      text:
                        err instanceof Error ? err.message : 'No se pudo guardar el comentario.',
                    });
                  } finally {
                    setSavingReview(false);
                  }
                }}
                className="p-5 rounded-xl bg-[#080914] border border-[#3535D9]/60 space-y-4"
              >
                <div className="flex items-center justify-between">
                  <h4 className="text-base font-bold text-white">
                    {editingReview.id ? 'Editar comentario' : 'Nuevo comentario para el carrusel'}
                  </h4>
                  <button
                    type="button"
                    onClick={() => setEditingReview(null)}
                    className="text-sm text-[#E5E7EB]/70 hover:text-white cursor-pointer"
                  >
                    Cancelar
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div>
                    <label className="block text-sm text-[#E5E7EB] mb-1">
                      Nombre del cliente o taller
                    </label>
                    <input
                      type="text"
                      required
                      maxLength={80}
                      value={editingReview.authorName}
                      onChange={(e) =>
                        setEditingReview({ ...editingReview, authorName: e.target.value })
                      }
                      placeholder="Ej. Taller GSM Pro"
                      className="w-full px-3 py-2 text-sm bg-[#10102D] border border-white/15 rounded-lg text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-sm text-[#E5E7EB] mb-1">
                      Servicio o licencia adquirida
                    </label>
                    <input
                      type="text"
                      required
                      maxLength={140}
                      value={editingReview.itemTitle}
                      onChange={(e) =>
                        setEditingReview({ ...editingReview, itemTitle: e.target.value })
                      }
                      placeholder="Ej. UnlockTool — Licencia Digital"
                      className="w-full px-3 py-2 text-sm bg-[#10102D] border border-white/15 rounded-lg text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-sm text-[#E5E7EB] mb-1">
                      Código de pedido (Referencia)
                    </label>
                    <input
                      type="text"
                      required
                      maxLength={40}
                      value={editingReview.orderReference}
                      onChange={(e) =>
                        setEditingReview({
                          ...editingReview,
                          orderReference: e.target.value.toUpperCase(),
                        })
                      }
                      placeholder="Ej. SG-2026-AB12CD"
                      className="w-full px-3 py-2 text-sm bg-[#10102D] border border-white/15 rounded-lg text-white font-mono"
                    />
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div className="flex items-center gap-3">
                    <span className="text-sm text-[#E5E7EB]">Puntuación (1 a 5 estrellas):</span>
                    <div className="inline-flex items-center gap-1">
                      {[1, 2, 3, 4, 5].map((starVal) => (
                        <button
                          key={starVal}
                          type="button"
                          onClick={() =>
                            setEditingReview({ ...editingReview, rating: starVal })
                          }
                          className="p-1 rounded hover:bg-white/10 transition-colors cursor-pointer"
                        >
                          <Star
                            className={`w-5 h-5 ${
                              starVal <= editingReview.rating
                                ? 'text-amber-400 fill-amber-400'
                                : 'text-white/25'
                            }`}
                          />
                        </button>
                      ))}
                    </div>
                  </div>

                  <label className="inline-flex items-center gap-2 text-sm text-[#E5E7EB] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={editingReview.isSample}
                      onChange={(e) =>
                        setEditingReview({ ...editingReview, isSample: e.target.checked })
                      }
                      className="h-4 w-4 accent-[#3535D9]"
                    />
                    <span>Marcar como comentario de muestra (desmárcalo para que sea Real)</span>
                  </label>
                </div>

                <div>
                  <label className="block text-sm text-[#E5E7EB] mb-1">
                    Texto del comentario
                  </label>
                  <textarea
                    rows={3}
                    required
                    maxLength={500}
                    value={editingReview.comment}
                    onChange={(e) =>
                      setEditingReview({ ...editingReview, comment: e.target.value })
                    }
                    placeholder="Escribe el comentario real del cliente..."
                    className="w-full px-3 py-2 text-sm bg-[#10102D] border border-white/15 rounded-lg text-white"
                  />
                </div>

                <div className="flex justify-end">
                  <button
                    type="submit"
                    disabled={savingReview}
                    className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold bg-[#3535D9] hover:bg-[#2929B8] disabled:opacity-60 text-white rounded-xl transition-colors cursor-pointer"
                  >
                    <Save className="w-4 h-4" />
                    <span>{savingReview ? 'Guardando...' : 'Guardar comentario'}</span>
                  </button>
                </div>
              </form>
            )}

            <div className="divide-y divide-white/10 border border-white/10 rounded-xl bg-[#080914]">
              {reviews.length === 0 ? (
                <div className="p-8 text-center text-sm text-[#E5E7EB]/70">
                  No hay comentarios activos en el carrusel. Pulsa "Agregar comentario real" arriba.
                </div>
              ) : (
                reviews.map((rev) => (
                  <div
                    key={rev.id}
                    className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                  >
                    <div className="space-y-1.5 min-w-0">
                      <div className="flex flex-wrap items-center gap-2 text-xs tabular-nums">
                        <span className="inline-flex items-center gap-0.5">
                          {[1, 2, 3, 4, 5].map((starIndex) => (
                            <Star
                              key={starIndex}
                              className={`w-3.5 h-3.5 ${
                                starIndex <= rev.rating
                                  ? 'text-amber-400 fill-amber-400'
                                  : 'text-white/20'
                              }`}
                            />
                          ))}
                        </span>
                        <span className="font-bold text-white">{rev.authorName}</span>
                        <span aria-hidden="true" className="text-white/30">
                          ·
                        </span>
                        <span className="text-[#9BA7FF]">{rev.itemTitle}</span>
                        <span aria-hidden="true" className="text-white/30">
                          ·
                        </span>
                        <span
                          className={
                            rev.isSample
                              ? 'text-amber-300 font-semibold'
                              : 'text-emerald-400 font-semibold'
                          }
                        >
                          {rev.isSample ? 'Comentario de muestra' : `Real (${rev.orderReference})`}
                        </span>
                      </div>
                      <p className="text-sm text-[#E5E7EB]/85 leading-relaxed">"{rev.comment}"</p>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() =>
                          setEditingReview({
                            id: rev.id,
                            authorName: rev.authorName,
                            itemTitle: rev.itemTitle,
                            orderReference: rev.orderReference,
                            rating: rev.rating,
                            comment: rev.comment,
                            isSample: rev.isSample,
                          })
                        }
                        className="px-3.5 py-2 text-sm font-medium bg-[#10102D] hover:bg-[#3535D9] text-white border border-white/15 rounded-lg transition-colors cursor-pointer"
                      >
                        {rev.isSample ? 'Reemplazar por real' : 'Editar'}
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          try {
                            await onDeleteReview(rev.id);
                            setFeedbackMsg({
                              type: 'ok',
                              text: 'Comentario eliminado del carrusel.',
                            });
                          } catch (err) {
                            setFeedbackMsg({
                              type: 'err',
                              text:
                                err instanceof Error
                                  ? err.message
                                  : 'No se pudo eliminar el comentario.',
                            });
                          }
                        }}
                        aria-label={`Eliminar comentario de ${rev.authorName}`}
                        className="p-2 text-red-400 hover:bg-red-950/50 rounded-lg transition-colors cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
