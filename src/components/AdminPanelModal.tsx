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
  TOOL_CATEGORIES,
  LICENSE_CATEGORIES,
  TUTORIAL_CATEGORIES,
  sanitizeCatalogPayload,
  buildWhatsAppLink,
} from '../utils/catalogLogic';
import { PublicUserAccount } from '../utils/authLogic';
import { ServiceOrderRecord, ServiceOrderStatus } from '../utils/orderLogic';

interface AdminPanelModalProps {
  isOpen: boolean;
  onClose: () => void;
  account: PublicUserAccount | null;
  authToken: string | null;
  user: User | null;
  onSignIn: () => Promise<void>;
  onSignOut: () => Promise<void>;
  catalogItems: CatalogItemRecord[];
  onSaveCatalogItem: (item: CatalogItemRecord, isNew: boolean) => Promise<void>;
  onDeleteCatalogItem: (itemId: string) => Promise<void>;
  siteConfig: SiteConfigRecord;
  onSaveSiteConfig: (config: SiteConfigRecord) => Promise<void>;
}

export const AdminPanelModal: React.FC<AdminPanelModalProps> = ({
  isOpen,
  onClose,
  account,
  authToken,
  user,
  onSignIn,
  onSignOut,
  catalogItems,
  onSaveCatalogItem,
  onDeleteCatalogItem,
  siteConfig,
  onSaveSiteConfig,
}) => {
  const [activeTab, setActiveTab] = useState<'orders' | 'catalog' | 'company'>('orders');
  const [filterType, setFilterType] = useState<CatalogItemType>('service');
  const [editingItem, setEditingItem] = useState<CatalogItemRecord | null>(null);
  const [isCreatingNew, setIsCreatingNew] = useState(false);
  const [configDraft, setConfigDraft] = useState<SiteConfigRecord>(siteConfig);
  const [feedbackMsg, setFeedbackMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [saving, setSaving] = useState(false);
  const [orders, setOrders] = useState<ServiceOrderRecord[]>([]);
  const [loadingOrders, setLoadingOrders] = useState(false);

  const isAdminAccount = account?.role === 'admin';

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
    if (!authToken || !isAdminAccount) return;
    setLoadingOrders(true);
    const localList = loadLocalOrders();
    const mergedMap = new Map<string, ServiceOrderRecord>();

    try {
      if (user && user.emailVerified) {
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
        // continue with firestore + local orders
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
    if (isOpen && isAdminAccount && authToken) {
      void fetchOrders();
    }
  }, [isOpen, isAdminAccount, authToken, user?.uid]);

  // Never render admin UI to non-admin users
  if (!isOpen || !isAdminAccount) return null;

  const filteredItems = catalogItems.filter((i) => i.itemType === filterType);

  const handleToggleOrderStatus = async (order: ServiceOrderRecord) => {
    if (!authToken) return;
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

    if (user && user.emailVerified && order.id) {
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
      await onSaveCatalogItem(
        {
          ...editingItem,
          ...validation.sanitized!,
        },
        isCreatingNew
      );
      setFeedbackMsg({
        type: 'ok',
        text: 'Guardado en el servidor y sincronizado al instante con el catálogo y Hermes GSM.',
      });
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

  const handleSaveConfigForm = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await onSaveSiteConfig(configDraft);
      setFeedbackMsg({
        type: 'ok',
        text: 'Configuración guardada y actualizada en el conocimiento de Hermes GSM.',
      });
    } catch (err) {
      setFeedbackMsg({
        type: 'err',
        text: err instanceof Error ? err.message : 'Error al guardar la configuración.',
      });
    } finally {
      setSaving(false);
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
      <div className="bg-[#0E1028] border border-white/15 rounded-2xl max-w-5xl w-full p-6 space-y-6 shadow-2xl my-auto max-h-[90vh] overflow-y-auto">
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
                Gestiona pedidos de clientes, catálogo de servicios y conocimiento en vivo de Hermes GSM.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="flex items-center gap-2 text-sm text-[#E5E7EB]">
              <ShieldCheck className="w-4 h-4 text-[#7C8CFF]" />
              <span>
                Admin: <strong className="text-white">{account.username}</strong>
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
                onClick={onSignIn}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-sm font-medium bg-[#080914] hover:bg-white/10 text-[#E5E7EB] border border-white/15 rounded-lg transition-colors cursor-pointer"
              >
                <LogIn className="w-4 h-4" />
                <span>Respaldo Firestore</span>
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
              className="text-sm underline ml-4 cursor-pointer"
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
              setConfigDraft(siteConfig);
              setActiveTab('company');
            }}
            className={`px-4 py-2 text-sm font-semibold rounded-xl transition-colors cursor-pointer ${
              activeTab === 'company'
                ? 'bg-[#3535D9] text-white'
                : 'bg-[#080914] text-[#E5E7EB] hover:bg-white/10'
            }`}
          >
            Contacto, WhatsApp y legales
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
                      onClick={() => void onDeleteCatalogItem(item.id)}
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
                  value={configDraft.whatsappNumber}
                  onChange={(e) =>
                    setConfigDraft({ ...configDraft, whatsappNumber: e.target.value })
                  }
                  className="w-full px-3 py-2 text-sm bg-[#10102D] border border-white/15 rounded-lg text-white tabular-nums"
                />
              </div>
              <div>
                <label className="block text-sm text-[#E5E7EB] mb-1">
                  Correo electrónico de soporte
                </label>
                <input
                  type="email"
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
                  value={configDraft.legalEntityName}
                  onChange={(e) =>
                    setConfigDraft({ ...configDraft, legalEntityName: e.target.value })
                  }
                  className="w-full px-3 py-2 text-sm bg-[#10102D] border border-white/15 rounded-lg text-white"
                />
              </div>
            </div>

            <div className="flex justify-end pt-2">
              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold bg-[#3535D9] hover:bg-[#2929B8] disabled:opacity-60 text-white rounded-xl transition-colors cursor-pointer"
              >
                <Database className="w-4 h-4" />
                <span>{saving ? 'Guardando...' : 'Guardar configuración'}</span>
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};
