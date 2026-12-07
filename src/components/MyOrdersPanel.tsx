import React, { useEffect, useMemo, useState } from 'react';
import {
  Search,
  MessageCircle,
  Mail,
  Smartphone,
  CheckCircle2,
  Clock,
  XCircle,
  Wrench,
  CreditCard,
  LogIn,
  LogOut,
  Edit3,
  Save,
  X,
  ArrowRight,
  ClipboardList,
  AlertCircle,
} from 'lucide-react';
import { User } from 'firebase/auth';
import {
  collection,
  doc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  updateDoc,
  where,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { PublicUserAccount } from '../utils/authLogic';
import { SiteConfigRecord, buildWhatsAppLink } from '../utils/catalogLogic';
import {
  FirestoreUserOrder,
  ServiceOrderStatus,
  ServiceRequestStatus,
  getOrderStatusMeta,
  getOrderTypeLabel,
} from '../utils/orderLogic';

interface MyOrdersPanelProps {
  user: User | null;
  authReady: boolean;
  account: PublicUserAccount | null;
  siteConfig: SiteConfigRecord;
  onSignInWithGoogle: () => Promise<void>;
  onSignOutGoogle: () => Promise<void>;
  onOpenAuthModal: () => void;
  onAccountLogout: () => void;
  onNavigateToServices: () => void;
  onNavigateToLicenses: () => void;
}

type StatusFilter = 'all' | 'pending' | 'in_progress' | 'completed' | 'cancelled';
type TypeFilter = 'all' | 'license' | 'service' | 'request';

function extractTimestampMs(ts: unknown): number {
  if (!ts) return 0;
  if (typeof ts === 'object' && ts !== null && 'toMillis' in ts) {
    const fn = (ts as { toMillis?: () => number }).toMillis;
    if (typeof fn === 'function') return fn();
  }
  if (typeof ts === 'string') {
    const parsed = Date.parse(ts);
    return Number.isNaN(parsed) ? 0 : parsed;
  }
  return 0;
}

function formatDateTime(ms: number): string {
  if (!ms) return 'Reciente';
  try {
    return new Intl.DateTimeFormat('es-ES', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date(ms));
  } catch {
    return new Date(ms).toLocaleDateString();
  }
}

export const MyOrdersPanel: React.FC<MyOrdersPanelProps> = ({
  user,
  authReady,
  account,
  siteConfig,
  onSignInWithGoogle,
  onSignOutGoogle,
  onOpenAuthModal,
  onAccountLogout,
  onNavigateToServices,
  onNavigateToLicenses,
}) => {
  const [serviceOrders, setServiceOrders] = useState<FirestoreUserOrder[]>([]);
  const [serviceRequests, setServiceRequests] = useState<FirestoreUserOrder[]>([]);
  const [ordersLoaded, setOrdersLoaded] = useState(false);
  const [requestsLoaded, setRequestsLoaded] = useState(false);

  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [typeFilter, setTypeFilter] = useState<TypeFilter>('all');

  const [editingOrderId, setEditingOrderId] = useState<string | null>(null);
  const [editNotes, setEditNotes] = useState('');
  const [editDevice, setEditDevice] = useState('');
  const [confirmCancelId, setConfirmCancelId] = useState<string | null>(null);
  const [mutatingId, setMutatingId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [signingInGoogle, setSigningInGoogle] = useState(false);

  const uid = user?.uid ?? null;
  const emailVerified = user?.emailVerified ?? false;

  // Live Firestore subscriptions for user's own service_orders and service_requests
  useEffect(() => {
    if (!authReady || !uid || !emailVerified) {
      setServiceOrders([]);
      setServiceRequests([]);
      setOrdersLoaded(true);
      setRequestsLoaded(true);
      return;
    }

    setOrdersLoaded(false);
    setRequestsLoaded(false);

    const ordersQuery = query(
      collection(db, 'service_orders'),
      where('ownerId', '==', uid),
      limit(50)
    );

    const unsubOrders = onSnapshot(
      ordersQuery,
      (snapshot) => {
        const mapped: FirestoreUserOrder[] = snapshot.docs.map((docSnap) => {
          const d = docSnap.data();
          return {
            id: docSnap.id,
            source: 'service_orders',
            ownerId: String(d.ownerId || uid),
            reference: String(d.reference || docSnap.id),
            itemId: String(d.itemId || ''),
            itemTitle: String(d.itemTitle || 'Servicio solicitado'),
            itemType: d.itemType || 'service',
            priceLabel: String(d.priceLabel || 'Consultar tarifa'),
            customerWhatsApp: String(d.customerWhatsApp || ''),
            customerEmail: String(d.customerEmail || ''),
            deviceOrSerial: String(d.deviceOrSerial || ''),
            notes: String(d.notes || ''),
            status: (d.status as ServiceOrderStatus) || 'pending',
            createdAtMs: extractTimestampMs(d.createdAt),
            updatedAtMs: extractTimestampMs(d.updatedAt),
          };
        });
        setServiceOrders(mapped);
        setOrdersLoaded(true);
      },
      (error) => {
        setOrdersLoaded(true);
        handleFirestoreError(error, OperationType.LIST, 'service_orders');
      }
    );

    const requestsQuery = query(
      collection(db, 'service_requests'),
      where('ownerId', '==', uid),
      limit(50)
    );

    const unsubRequests = onSnapshot(
      requestsQuery,
      (snapshot) => {
        const mapped: FirestoreUserOrder[] = snapshot.docs.map((docSnap) => {
          const d = docSnap.data();
          return {
            id: docSnap.id,
            source: 'service_requests',
            ownerId: String(d.ownerId || uid),
            reference: docSnap.id.toUpperCase(),
            itemId: 'consulta',
            itemTitle: String(d.subject || 'Consulta técnica'),
            itemType: 'request',
            priceLabel: 'Consulta técnica',
            customerWhatsApp: '',
            customerEmail: String(d.senderEmail || ''),
            deviceOrSerial: String(d.senderName || ''),
            notes: String(d.message || ''),
            status: (d.status as ServiceRequestStatus) || 'pending',
            createdAtMs: extractTimestampMs(d.createdAt),
            updatedAtMs: extractTimestampMs(d.updatedAt),
          };
        });
        setServiceRequests(mapped);
        setRequestsLoaded(true);
      },
      (error) => {
        setRequestsLoaded(true);
        handleFirestoreError(error, OperationType.LIST, 'service_requests');
      }
    );

    return () => {
      unsubOrders();
      unsubRequests();
    };
  }, [authReady, uid, emailVerified]);

  const allOrders = useMemo(() => {
    return [...serviceOrders, ...serviceRequests].sort((a, b) => b.createdAtMs - a.createdAtMs);
  }, [serviceOrders, serviceRequests]);

  const counts = useMemo(() => {
    let pending = 0;
    let inProgress = 0;
    let completed = 0;
    let cancelled = 0;
    for (const item of allOrders) {
      if (item.status === 'pending') pending += 1;
      else if (item.status === 'in_progress' || item.status === 'reviewed') inProgress += 1;
      else if (item.status === 'delivered' || item.status === 'completed') completed += 1;
      else if (item.status === 'cancelled') cancelled += 1;
    }
    return {
      total: allOrders.length,
      pending,
      inProgress,
      completed,
      cancelled,
    };
  }, [allOrders]);

  const filteredOrders = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return allOrders.filter((order) => {
      if (statusFilter === 'pending' && order.status !== 'pending') return false;
      if (
        statusFilter === 'in_progress' &&
        order.status !== 'in_progress' &&
        order.status !== 'reviewed'
      ) {
        return false;
      }
      if (
        statusFilter === 'completed' &&
        order.status !== 'delivered' &&
        order.status !== 'completed'
      ) {
        return false;
      }
      if (statusFilter === 'cancelled' && order.status !== 'cancelled') return false;

      if (typeFilter === 'license' && order.itemType !== 'license') return false;
      if (
        typeFilter === 'service' &&
        order.itemType !== 'service' &&
        order.itemType !== 'tool' &&
        order.itemType !== 'tutorial'
      ) {
        return false;
      }
      if (typeFilter === 'request' && order.itemType !== 'request') return false;

      if (!q) return true;
      return (
        order.reference.toLowerCase().includes(q) ||
        order.itemTitle.toLowerCase().includes(q) ||
        order.customerEmail.toLowerCase().includes(q) ||
        order.deviceOrSerial.toLowerCase().includes(q) ||
        order.notes.toLowerCase().includes(q)
      );
    });
  }, [allOrders, searchQuery, statusFilter, typeFilter]);

  const isLoading = !authReady || (Boolean(uid) && (!ordersLoaded || !requestsLoaded));

  const handleGoogleConnect = async () => {
    setFeedback(null);
    setSigningInGoogle(true);
    try {
      await onSignInWithGoogle();
    } catch (err) {
      setFeedback({
        type: 'err',
        text:
          err instanceof Error && err.message
            ? err.message
            : 'No se pudo completar el acceso con Google. Inténtalo nuevamente.',
      });
    } finally {
      setSigningInGoogle(false);
    }
  };

  const startEditOrder = (order: FirestoreUserOrder) => {
    setFeedback(null);
    setConfirmCancelId(null);
    setEditingOrderId(order.id);
    setEditDevice(order.deviceOrSerial);
    setEditNotes(order.notes);
  };

  const handleSaveOrderDetails = async (order: FirestoreUserOrder) => {
    if (!uid || order.source !== 'service_orders') return;
    setFeedback(null);
    setMutatingId(order.id);
    const path = `service_orders/${order.id}`;
    try {
      await updateDoc(doc(db, 'service_orders', order.id), {
        deviceOrSerial: editDevice.trim().slice(0, 120),
        notes: editNotes.trim().slice(0, 600),
        updatedAt: serverTimestamp(),
      });
      setEditingOrderId(null);
      setFeedback({
        type: 'ok',
        text: `Detalles del pedido ${order.reference} actualizados correctamente.`,
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, path);
    } finally {
      setMutatingId(null);
    }
  };

  const handleCancelOrder = async (order: FirestoreUserOrder) => {
    if (!uid || order.source !== 'service_orders') return;
    setFeedback(null);
    setMutatingId(order.id);
    const path = `service_orders/${order.id}`;
    try {
      await updateDoc(doc(db, 'service_orders', order.id), {
        status: 'cancelled',
        updatedAt: serverTimestamp(),
      });
      setConfirmCancelId(null);
      setEditingOrderId(null);
      setFeedback({
        type: 'ok',
        text: `El pedido ${order.reference} fue marcado como cancelado.`,
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, path);
    } finally {
      setMutatingId(null);
    }
  };

  return (
    <section
      id="mis-pedidos"
      aria-labelledby="my-orders-heading"
      className="pt-28 pb-20 lg:pt-32 lg:pb-24"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
        {/* Top User Panel Bar */}
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 border-b border-white/10 pb-6">
          <div className="space-y-2 max-w-2xl">
            <div className="flex flex-wrap items-center gap-2 text-sm text-[#9BA7FF]">
              <span>Panel del usuario</span>
              <span aria-hidden="true">·</span>
              <span>
                {user?.displayName || user?.email || account?.username || 'Cuenta personal'}
              </span>
            </div>
            <h1
              id="my-orders-heading"
              className="text-3xl sm:text-4xl font-extrabold text-white tracking-[-0.03em]"
            >
              Mis Pedidos
            </h1>
            <p className="text-sm sm:text-base text-[#E5E7EB]/80 leading-relaxed">
              Consulta en tiempo real el historial de licencias, créditos, servicios técnicos y
              solicitudes registradas en tu cuenta.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={onNavigateToServices}
              className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-[#3535D9] hover:bg-[#2929B8] rounded-xl transition-snappy whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Wrench className="w-4 h-4" />
              <span>Solicitar servicio</span>
            </button>
            <button
              type="button"
              onClick={onNavigateToLicenses}
              className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-[#0E1028] hover:bg-[#171A3D] border border-white/15 rounded-xl transition-snappy whitespace-nowrap shrink-0 cursor-pointer"
            >
              <CreditCard className="w-4 h-4" />
              <span>Adquirir licencia</span>
            </button>
          </div>
        </div>

        {/* Account & Cloud Sync Strip (Single-Elevation Surface) */}
        <div className="bg-[#0E1028] border border-white/12 rounded-2xl p-5 sm:p-6 flex flex-col md:flex-row md:items-center justify-between gap-5">
          <div className="space-y-1.5 min-w-0">
            <div className="text-base font-bold text-white truncate">
              {user
                ? user.displayName || user.email
                : account
                ? `Usuario activo: ${account.username}`
                : 'Acceso a historial en la nube'}
            </div>
            <div className="flex flex-wrap items-center gap-2 text-sm text-[#E5E7EB]/70 tabular-nums">
              {user ? (
                <>
                  <span>{user.email}</span>
                  <span aria-hidden="true">·</span>
                  <span>{counts.total} registros totales</span>
                  <span aria-hidden="true">·</span>
                  <span>{counts.pending} pendientes</span>
                  <span aria-hidden="true">·</span>
                  <span>{counts.completed} entregados</span>
                </>
              ) : (
                <span>
                  Inicia sesión con tu cuenta de Google para recuperar y sincronizar tus pedidos
                  guardados en la base de datos.
                </span>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            {user ? (
              <button
                type="button"
                onClick={() => void onSignOutGoogle()}
                className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-[#E5E7EB] hover:text-white bg-[#080914] border border-white/15 rounded-xl transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <LogOut className="w-4 h-4" />
                <span>Desconectar Google</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => void handleGoogleConnect()}
                disabled={signingInGoogle}
                className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-[#3535D9] hover:bg-[#2929B8] disabled:opacity-60 rounded-xl transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <LogIn className="w-4 h-4" />
                <span>{signingInGoogle ? 'Conectando...' : 'Conectar con Google'}</span>
              </button>
            )}

            {account ? (
              <button
                type="button"
                onClick={onAccountLogout}
                className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-[#E5E7EB]/80 hover:text-white rounded-xl transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <span>Salir de {account.username}</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={onOpenAuthModal}
                className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-[#E5E7EB] hover:text-white bg-[#080914] border border-white/15 rounded-xl transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <span>Acceso con usuario</span>
              </button>
            )}
          </div>
        </div>

        {feedback && (
          <div
            role="status"
            className={`p-4 rounded-xl border flex items-start justify-between gap-3 text-sm ${
              feedback.type === 'ok'
                ? 'bg-emerald-950/50 border-emerald-500/35 text-emerald-100'
                : 'bg-red-950/50 border-red-500/35 text-red-200'
            }`}
          >
            <div className="flex items-start gap-2.5">
              {feedback.type === 'ok' ? (
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
              ) : (
                <AlertCircle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
              )}
              <span>{feedback.text}</span>
            </div>
            <button
              type="button"
              onClick={() => setFeedback(null)}
              aria-label="Cerrar aviso"
              className="text-current opacity-70 hover:opacity-100 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Main Content Surface */}
        {!user ? (
          <div className="bg-[#0E1028] border border-white/12 rounded-2xl p-8 sm:p-12 text-center space-y-5">
            <div className="w-12 h-12 mx-auto rounded-xl bg-[#3535D9]/20 border border-[#3535D9]/40 flex items-center justify-center text-[#9BA7FF]">
              <ClipboardList className="w-6 h-6" />
            </div>
            <div className="max-w-lg mx-auto space-y-2">
              <h2 className="text-xl font-bold text-white">
                Conecta tu cuenta para ver tus pedidos guardados
              </h2>
              <p className="text-sm text-[#E5E7EB]/75 leading-relaxed">
                Cada compra de licencia, servicio remoto, desbloqueo de red o consulta técnica queda
                asociada de forma privada a tu cuenta verificada de Google para que puedas hacer
                seguimiento en cualquier dispositivo.
              </p>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
              <button
                type="button"
                onClick={() => void handleGoogleConnect()}
                disabled={signingInGoogle}
                className="inline-flex items-center gap-2 px-6 py-3 text-sm font-semibold text-white bg-[#3535D9] hover:bg-[#2929B8] disabled:opacity-60 rounded-xl transition-colors cursor-pointer"
              >
                <LogIn className="w-4 h-4" />
                <span>{signingInGoogle ? 'Conectando...' : 'Iniciar sesión con Google'}</span>
              </button>
              <button
                type="button"
                onClick={onNavigateToServices}
                className="inline-flex items-center gap-2 px-5 py-3 text-sm font-medium text-[#E5E7EB] hover:text-white bg-[#080914] border border-white/15 rounded-xl transition-colors cursor-pointer"
              >
                <span>Explorar catálogo</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        ) : (
          <div className="space-y-6">
            {/* Compact KPI Strip (Unboxed Metric Cells Separated by Hairlines) */}
            <div className="grid grid-cols-2 lg:grid-cols-4 border border-white/12 rounded-2xl bg-[#0E1028] divide-y lg:divide-y-0 lg:divide-x divide-white/10">
              <div className="p-5 space-y-1">
                <div className="text-xs text-[#E5E7EB]/65">Total de pedidos</div>
                <div className="text-2xl font-bold text-white tabular-nums">{counts.total}</div>
              </div>
              <div className="p-5 space-y-1">
                <div className="text-xs text-[#E5E7EB]/65">Pendientes</div>
                <div className="text-2xl font-bold text-[#9BA7FF] tabular-nums">
                  {counts.pending}
                </div>
              </div>
              <div className="p-5 space-y-1">
                <div className="text-xs text-[#E5E7EB]/65">En proceso</div>
                <div className="text-2xl font-bold text-amber-400 tabular-nums">
                  {counts.inProgress}
                </div>
              </div>
              <div className="p-5 space-y-1">
                <div className="text-xs text-[#E5E7EB]/65">Entregados</div>
                <div className="text-2xl font-bold text-emerald-400 tabular-nums">
                  {counts.completed}
                </div>
              </div>
            </div>

            {/* Filter & Search Toolbar */}
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
              <div className="flex flex-wrap items-center gap-2">
                <div
                  role="group"
                  aria-label="Filtrar pedidos por estado"
                  className="inline-flex flex-wrap items-center gap-1 p-1 bg-[#0E1028] border border-white/12 rounded-xl"
                >
                  {(
                    [
                      { id: 'all', label: 'Todos' },
                      { id: 'pending', label: 'Pendientes' },
                      { id: 'in_progress', label: 'En proceso' },
                      { id: 'completed', label: 'Entregados' },
                      { id: 'cancelled', label: 'Cancelados' },
                    ] as const
                  ).map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setStatusFilter(tab.id)}
                      className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        statusFilter === tab.id
                          ? 'bg-[#3535D9] text-white'
                          : 'text-[#E5E7EB]/75 hover:text-white'
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>

                <div
                  role="group"
                  aria-label="Filtrar pedidos por tipo"
                  className="inline-flex items-center gap-1 p-1 bg-[#0E1028] border border-white/12 rounded-xl"
                >
                  {(
                    [
                      { id: 'all', label: 'Todo' },
                      { id: 'license', label: 'Licencias' },
                      { id: 'service', label: 'Servicios' },
                      { id: 'request', label: 'Consultas' },
                    ] as const
                  ).map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setTypeFilter(tab.id)}
                      className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        typeFilter === tab.id
                          ? 'bg-white/15 text-white'
                          : 'text-[#E5E7EB]/70 hover:text-white'
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="relative w-full lg:w-72">
                <Search className="w-4 h-4 text-[#9BA7FF]/80 pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Buscar referencia, servicio o equipo..."
                  aria-label="Buscar en Mis Pedidos"
                  className="w-full pl-10 pr-4 py-2 text-sm bg-[#0E1028] border border-white/15 focus:border-[#3535D9] rounded-xl text-white placeholder:text-[#E5E7EB]/45 outline-none transition-colors"
                />
              </div>
            </div>

            {/* Orders List Container (Single Elevation + Hairline Dividers) */}
            <div className="bg-[#0E1028] border border-white/12 rounded-2xl overflow-hidden">
              {isLoading ? (
                <div className="divide-y divide-white/10" aria-busy="true" aria-label="Cargando pedidos">
                  {[1, 2, 3].map((row) => (
                    <div key={row} className="p-6 space-y-3 animate-pulse">
                      <div className="flex items-center justify-between gap-4">
                        <div className="h-4 w-48 bg-white/10 rounded" />
                        <div className="h-4 w-24 bg-white/10 rounded" />
                      </div>
                      <div className="h-5 w-72 bg-white/15 rounded" />
                      <div className="h-4 w-96 max-w-full bg-white/10 rounded" />
                    </div>
                  ))}
                </div>
              ) : filteredOrders.length === 0 ? (
                <div className="p-10 sm:p-14 text-center space-y-4">
                  <div className="text-lg font-bold text-white">
                    {allOrders.length === 0
                      ? 'Todavía no tienes pedidos registrados'
                      : 'No hay pedidos que coincidan con tu filtro'}
                  </div>
                  <p className="text-sm text-[#E5E7EB]/70 max-w-md mx-auto leading-relaxed">
                    {allOrders.length === 0
                      ? 'Cuando adquieras una licencia digital, solicites un servicio técnico o envíes una consulta desde tu cuenta, aparecerá aquí automáticamente.'
                      : 'Prueba limpiando la búsqueda o seleccionando otro filtro de estado.'}
                  </p>
                  <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
                    {allOrders.length > 0 ? (
                      <button
                        type="button"
                        onClick={() => {
                          setSearchQuery('');
                          setStatusFilter('all');
                          setTypeFilter('all');
                        }}
                        className="px-4 py-2 text-sm font-semibold text-white bg-[#3535D9] hover:bg-[#2929B8] rounded-xl transition-colors cursor-pointer"
                      >
                        Ver todos mis pedidos
                      </button>
                    ) : (
                      <>
                        <button
                          type="button"
                          onClick={onNavigateToServices}
                          className="px-5 py-2.5 text-sm font-semibold text-white bg-[#3535D9] hover:bg-[#2929B8] rounded-xl transition-colors cursor-pointer"
                        >
                          Explorar servicios GSM
                        </button>
                        <button
                          type="button"
                          onClick={onNavigateToLicenses}
                          className="px-5 py-2.5 text-sm font-semibold text-white bg-[#080914] hover:bg-white/10 border border-white/15 rounded-xl transition-colors cursor-pointer"
                        >
                          Ver licencias y créditos
                        </button>
                      </>
                    )}
                  </div>
                </div>
              ) : (
                <div className="divide-y divide-white/10">
                  {filteredOrders.map((order) => {
                    const statusMeta = getOrderStatusMeta(order.status);
                    const isEditable =
                      order.source === 'service_orders' && order.status === 'pending';
                    const isEditing = editingOrderId === order.id;
                    const isConfirmingCancel = confirmCancelId === order.id;

                    return (
                      <article
                        key={`${order.source}-${order.id}`}
                        className="p-5 sm:p-6 space-y-4 hover:bg-white/[0.02] transition-colors"
                      >
                        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                          <div className="space-y-1 min-w-0">
                            {/* Clean unboxed metadata row */}
                            <div className="flex flex-wrap items-center gap-2 text-xs text-[#E5E7EB]/65 tabular-nums">
                              <span className="font-mono font-semibold text-white">
                                {order.reference}
                              </span>
                              <span aria-hidden="true">·</span>
                              <span>{getOrderTypeLabel(order.itemType)}</span>
                              <span aria-hidden="true">·</span>
                              <span>{formatDateTime(order.createdAtMs)}</span>
                              <span aria-hidden="true">·</span>
                              <span className={`font-semibold ${statusMeta.toneClass}`}>
                                {statusMeta.label}
                              </span>
                            </div>

                            <h2 className="text-base sm:text-lg font-bold text-white leading-snug">
                              {order.itemTitle}
                            </h2>
                          </div>

                          <div className="text-sm sm:text-base font-bold text-white tabular-nums shrink-0">
                            {order.priceLabel}
                          </div>
                        </div>

                        {/* Order contact & technical details */}
                        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-sm text-[#E5E7EB]/80">
                          {order.customerWhatsApp && (
                            <div className="flex items-center gap-2 min-w-0 tabular-nums">
                              <MessageCircle className="w-4 h-4 text-[#9BA7FF] shrink-0" />
                              <span className="truncate">{order.customerWhatsApp}</span>
                            </div>
                          )}
                          {order.customerEmail && (
                            <div className="flex items-center gap-2 min-w-0">
                              <Mail className="w-4 h-4 text-[#9BA7FF] shrink-0" />
                              <span className="truncate">{order.customerEmail}</span>
                            </div>
                          )}
                          {order.deviceOrSerial && (
                            <div className="flex items-center gap-2 min-w-0">
                              <Smartphone className="w-4 h-4 text-[#9BA7FF] shrink-0" />
                              <span className="truncate">{order.deviceOrSerial}</span>
                            </div>
                          )}
                        </div>

                        {order.notes && !isEditing && (
                          <p className="text-sm text-[#E5E7EB]/75 leading-relaxed">
                            {order.notes}
                          </p>
                        )}

                        {/* Inline Edit Form for Pending Orders */}
                        {isEditing && (
                          <div className="pt-3 border-t border-white/10 space-y-3">
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                              <div className="space-y-1">
                                <label
                                  htmlFor={`edit-device-${order.id}`}
                                  className="block text-xs font-medium text-[#E5E7EB]/80"
                                >
                                  Equipo, usuario de herramienta o S/N
                                </label>
                                <input
                                  id={`edit-device-${order.id}`}
                                  type="text"
                                  maxLength={120}
                                  value={editDevice}
                                  onChange={(e) => setEditDevice(e.target.value)}
                                  className="w-full px-3.5 py-2 text-sm bg-[#080914] border border-white/15 focus:border-[#3535D9] rounded-xl text-white outline-none"
                                />
                              </div>
                              <div className="space-y-1">
                                <label
                                  htmlFor={`edit-notes-${order.id}`}
                                  className="block text-xs font-medium text-[#E5E7EB]/80"
                                >
                                  Notas de entrega
                                </label>
                                <input
                                  id={`edit-notes-${order.id}`}
                                  type="text"
                                  maxLength={600}
                                  value={editNotes}
                                  onChange={(e) => setEditNotes(e.target.value)}
                                  className="w-full px-3.5 py-2 text-sm bg-[#080914] border border-white/15 focus:border-[#3535D9] rounded-xl text-white outline-none"
                                />
                              </div>
                            </div>

                            <div className="flex items-center justify-end gap-2">
                              <button
                                type="button"
                                onClick={() => setEditingOrderId(null)}
                                className="px-3.5 py-2 text-xs font-medium text-[#E5E7EB] hover:text-white cursor-pointer"
                              >
                                Cancelar
                              </button>
                              <button
                                type="button"
                                disabled={mutatingId === order.id}
                                onClick={() => void handleSaveOrderDetails(order)}
                                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#3535D9] hover:bg-[#2929B8] disabled:opacity-60 rounded-lg transition-colors cursor-pointer"
                              >
                                <Save className="w-3.5 h-3.5" />
                                <span>
                                  {mutatingId === order.id ? 'Guardando...' : 'Guardar cambios'}
                                </span>
                              </button>
                            </div>
                          </div>
                        )}

                        {/* Inline Cancel Confirmation */}
                        {isConfirmingCancel && (
                          <div className="p-3.5 rounded-xl bg-red-950/40 border border-red-500/35 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                            <p className="text-xs text-red-100">
                              ¿Confirmas que deseas cancelar el pedido{' '}
                              <strong className="font-mono">{order.reference}</strong>? Esta acción
                              no se puede deshacer.
                            </p>
                            <div className="flex items-center gap-2 shrink-0">
                              <button
                                type="button"
                                onClick={() => setConfirmCancelId(null)}
                                className="px-3 py-1.5 text-xs font-medium text-[#E5E7EB] hover:text-white cursor-pointer"
                              >
                                Mantener
                              </button>
                              <button
                                type="button"
                                disabled={mutatingId === order.id}
                                onClick={() => void handleCancelOrder(order)}
                                className="px-3.5 py-1.5 text-xs font-semibold text-white bg-red-600 hover:bg-red-700 disabled:opacity-60 rounded-lg transition-colors cursor-pointer"
                              >
                                {mutatingId === order.id
                                  ? 'Cancelando...'
                                  : 'Sí, cancelar pedido'}
                              </button>
                            </div>
                          </div>
                        )}

                        {/* Order Row Action Footer */}
                        <div className="pt-2 flex flex-wrap items-center justify-between gap-3 border-t border-white/8">
                          <div className="flex items-center gap-2 text-xs text-[#E5E7EB]/60">
                            {order.status === 'delivered' || order.status === 'completed' ? (
                              <>
                                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                                <span>Procesado y completado</span>
                              </>
                            ) : order.status === 'cancelled' ? (
                              <>
                                <XCircle className="w-3.5 h-3.5 text-red-400" />
                                <span>Solicitud cancelada por el usuario</span>
                              </>
                            ) : (
                              <>
                                <Clock className="w-3.5 h-3.5 text-[#9BA7FF]" />
                                <span>Seguimiento disponible por WhatsApp</span>
                              </>
                            )}
                          </div>

                          <div className="flex flex-wrap items-center gap-2">
                            {isEditable && !isEditing && (
                              <button
                                type="button"
                                onClick={() => startEditOrder(order)}
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#E5E7EB] hover:text-white bg-[#080914] border border-white/15 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                              >
                                <Edit3 className="w-3.5 h-3.5" />
                                <span>Editar notas</span>
                              </button>
                            )}

                            {isEditable && !isConfirmingCancel && (
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingOrderId(null);
                                  setConfirmCancelId(order.id);
                                }}
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-red-300 hover:text-red-200 bg-[#080914] border border-red-500/25 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                              >
                                <XCircle className="w-3.5 h-3.5" />
                                <span>Cancelar</span>
                              </button>
                            )}

                            <a
                              href={buildWhatsAppLink(
                                siteConfig.whatsappNumber,
                                `Hola Servisoft GSM, consulto el estado de mi pedido ${order.reference} (${order.itemTitle}).`
                              )}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-white bg-[#3535D9] hover:bg-[#2929B8] rounded-lg transition-colors whitespace-nowrap"
                            >
                              <MessageCircle className="w-3.5 h-3.5" />
                              <span>Consultar estado</span>
                            </a>
                          </div>
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </section>
  );
};
