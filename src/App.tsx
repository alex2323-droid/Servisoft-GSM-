/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef } from 'react';
import {
  Cpu,
  Smartphone,
  ShieldCheck,
  Wrench,
  HardDrive,
  Server,
  Terminal,
  Search,
  MessageCircle,
  CheckCircle2,
  ChevronDown,
  BookOpen,
  CreditCard,
  Clock,
  Mail,
  Sliders,
  UserCheck,
  ArrowRight,
  Menu,
  X,
  Lock,
  HelpCircle,
  Home,
  Download,
  FileText,
  User as UserIcon,
  LogOut,
  Bot,
  ClipboardList,
  RefreshCw,
} from 'lucide-react';
import {
  getRedirectResult,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  User,
} from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  limit,
  onSnapshot,
  setDoc,
  updateDoc,
  deleteDoc,
  serverTimestamp,
  query,
  where,
} from 'firebase/firestore';
import {
  auth,
  CANONICAL_WEB_ORIGIN,
  db,
  googleProvider,
  handleFirestoreError,
  isTemporaryVercelPreviewHost,
  isUnsupportedPopupProtocol,
  OperationType,
  prewarmGooglePopupResolver,
} from './firebase';
import {
  INITIAL_CATALOG_ITEMS,
  INITIAL_SITE_CONFIG,
  INITIAL_SAMPLE_REVIEWS,
  DEFAULT_DELIVERY_ESTIMATES,
  TOOL_CATEGORIES,
  LICENSE_CATEGORIES,
  TUTORIAL_CATEGORIES,
  CatalogItemRecord,
  SiteConfigRecord,
  CustomerReviewRecord,
  CookiePreferences,
  filterCatalogItems,
  validateContactForm,
  buildWhatsAppLink,
  evaluateActiveCookieScripts,
  resolveEstimatedDeliveryTime,
  validateCustomerReviewInput,
} from './utils/catalogLogic';
import { isAdminUsername, PublicUserAccount } from './utils/authLogic';
import {
  ServiceOrderStatus,
  getOrderStatusMeta,
  sanitizeFirestoreId,
} from './utils/orderLogic';
import { ServisoftLogoMark } from './components/ServisoftLogo';
import { ErrorBoundary } from './components/ErrorBoundary';
import { CookieConsentSystem } from './components/CookieConsentSystem';
import { LegalPagesView, LEGAL_DOCUMENTS } from './components/LegalPagesModal';
import {
  AdminPanelModal,
  AdminPanelTab,
  AdminReviewDraftInput,
} from './components/AdminPanelModal';
import { OrionStoreBetaView } from './components/OrionStoreBetaView';
import { AuthModal } from './components/AuthModal';
import { HermesGsmChat } from './components/HermesGsmChat';
import {
  ServiceOrderModal,
  PostPurchaseReviewSubmission,
} from './components/ServiceOrderModal';
import { MyOrdersPanel } from './components/MyOrdersPanel';
import { ReviewsCarouselSection } from './components/ReviewsCarouselSection';
import {
  SiteMediaMap,
  SiteMediaSlot,
  SITE_MEDIA_SLOT_META,
} from './utils/imageCompression';
import {
  AppRuntimeInfo,
  detectAppRuntime,
  isNewerVersion,
} from './utils/appRuntime';
import HERO_IMAGE_DEFAULT from './assets/images/hero_gsm_workstation_1796410046515.jpg';
import DIAG_IMAGE_DEFAULT from './assets/images/gsm_software_diagnostic_1796410043864.jpg';
import LICENSE_IMAGE_DEFAULT from './assets/images/gsm_digital_licensing_1796410045772.jpg';

export type AppSectionId =
  | 'inicio'
  | 'herramientas'
  | 'servicios'
  | 'licencias'
  | 'tutoriales'
  | 'mis-pedidos'
  | 'orion-beta'
  | 'faq'
  | 'contacto';

interface NavSectionItem {
  id: AppSectionId;
  label: string;
  shortLabel: string;
  description: string;
  icon: React.ComponentType<{ className?: string }>;
}

export const APP_SECTIONS: NavSectionItem[] = [
  {
    id: 'inicio',
    label: 'Inicio',
    shortLabel: 'Inicio',
    description: 'Portada principal y resumen de soluciones profesionales GSM.',
    icon: Home,
  },
  {
    id: 'herramientas',
    label: 'Herramientas',
    shortLabel: 'Herramientas',
    description: 'Catálogo de software GSM, FRP, diagnóstico, firmware y taller.',
    icon: Wrench,
  },
  {
    id: 'servicios',
    label: 'Servicios',
    shortLabel: 'Servicios',
    description:
      'Remotos, desbloqueo de red iPhone por operadoras extranjeras, liberación y asesorías técnicas.',
    icon: ShieldCheck,
  },
  {
    id: 'licencias',
    label: 'Licencias',
    shortLabel: 'Licencias',
    description:
      'Venta de licencias y recarga de créditos: UnlockTool, TSM Tool, Knox Wizard, Shell, Fenix y más.',
    icon: CreditCard,
  },
  {
    id: 'tutoriales',
    label: 'Tutoriales',
    shortLabel: 'Tutoriales',
    description: 'Guías técnicas, instalación de drivers USB y solución de errores.',
    icon: BookOpen,
  },
  {
    id: 'mis-pedidos',
    label: 'Mis Pedidos',
    shortLabel: 'Pedidos',
    description: 'Panel del usuario con historial de compras y servicios guardados.',
    icon: ClipboardList,
  },
  {
    id: 'orion-beta',
    label: 'Descargar App v1.0',
    shortLabel: 'App v1.0',
    description: 'Descarga directa para Android, Windows PC, Mac y iPhone.',
    icon: Download,
  },
  {
    id: 'faq',
    label: 'Preguntas frecuentes',
    shortLabel: 'FAQ',
    description: 'Respuestas claras sobre licencias, liberación, pagos y soporte.',
    icon: HelpCircle,
  },
  {
    id: 'contacto',
    label: 'Contacto',
    shortLabel: 'Contacto',
    description: 'Atención por WhatsApp, horario, redes y formulario validado.',
    icon: Mail,
  },
];

export const ADMIN_GOOGLE_EMAILS = [
  'alexparababi23@gmail.com',
  'farbenalat98@gmail.com',
] as const;
export const ADMIN_GOOGLE_EMAIL = ADMIN_GOOGLE_EMAILS[0];

const DEFAULT_SITE_MEDIA: SiteMediaMap = {
  hero: {
    slot: 'hero',
    imageData: HERO_IMAGE_DEFAULT,
    altText: SITE_MEDIA_SLOT_META.hero.defaultAlt,
    isCustom: false,
  },
  diag: {
    slot: 'diag',
    imageData: DIAG_IMAGE_DEFAULT,
    altText: SITE_MEDIA_SLOT_META.diag.defaultAlt,
    isCustom: false,
  },
  license: {
    slot: 'license',
    imageData: LICENSE_IMAGE_DEFAULT,
    altText: SITE_MEDIA_SLOT_META.license.defaultAlt,
    isCustom: false,
  },
};

const FAQ_ITEMS = [
  {
    id: 'faq-1',
    question: '¿Qué servicios ofrece Servisoft GSM?',
    answer:
      'Ofrecemos remotos, desbloqueo, liberación de iPhone por operadoras extranjeras (T-Mobile / Sprint, AT&T, Freedom Mobile, Verizon y Claro Latam), venta de licencias y recarga de créditos (UnlockTool, TSM Tool, Knox Wizard Tool, Shell Tool, Fenix Tool y muchas más), asesorías técnicas GSM 1 a 1, reparación de software y diagnóstico de taller.',
  },
  {
    id: 'faq-2',
    question: '¿Cómo puedo adquirir una licencia o recarga de créditos?',
    answer:
      'Abre el menú superior de 3 rayitas, entra al apartado de Licencias, elige UnlockTool, TSM Tool, Knox Wizard Tool, Shell Tool, Fenix Tool u otra herramienta, pulsa en "Comprar o solicitar" y deja tu número de WhatsApp y correo electrónico para recibir tu entrega inmediata con métodos de pago seguros.',
  },
  {
    id: 'faq-3',
    question: '¿Dónde descargo la versión v1.0.0 para Android, PC, Mac y iPhone?',
    answer:
      'En el apartado "Descargar App v1.0" encontrarás la descarga directa para Android (.apk), Windows PC (.exe), Mac (.dmg) y iPhone (.ipa), junto con el enlace directo a los Releases oficiales en GitHub.',
  },
  {
    id: 'faq-4',
    question: '¿Cómo solicito el desbloqueo de red de mi iPhone extranjero o una liberación?',
    answer:
      'En el apartado de Servicios seleccionas la operadora (T-Mobile / Sprint, AT&T, Freedom Mobile, Verizon, Claro Latam o multimarca), pulsas "Adquirir servicio" y dejas tu número de WhatsApp, correo electrónico y confirmación de titularidad legítima sobre el dispositivo.',
  },
  {
    id: 'faq-5',
    question: '¿Ofrecen asesorías técnicas GSM y servicios remotos?',
    answer:
      'Sí. Brindamos Asesorías Técnicas GSM 1 a 1 y Servicios Remotos Asistidos para orientarte en la compra de herramientas y licencias, configuración de drivers USB y resolución de casos de laboratorio, además del soporte en tiempo real de Hermes GSM.',
  },
  {
    id: 'faq-6',
    question: '¿Cómo puedo contactar con un asesor?',
    answer:
      'Puedes comunicarte de forma inmediata pulsando el botón de WhatsApp, conversando con Hermes GSM o enviando una consulta validada desde el apartado de Contacto.',
  },
];

const ADVANTAGES_LIST = [
  {
    id: 'soluciones',
    title: 'Remotos · Desbloqueo · Liberación',
    description:
      'Desbloqueo de red iPhone por operadoras extranjeras (T-Mobile / Sprint, AT&T, Freedom Mobile, Verizon, Claro Latam) y liberación autorizada para usar con tu SIM local.',
    icon: Cpu,
  },
  {
    id: 'herramientas',
    title: 'Licencias y créditos con entrega inmediata',
    description:
      'UnlockTool, TSM Tool, Knox Wizard Tool, Shell Tool, Fenix Tool y muchas más herramientas con precios competitivos, soporte técnico y métodos de pago seguros.',
    icon: Server,
  },
  {
    id: 'atencion',
    title: 'Asesorías Técnicas GSM 1 a 1',
    description:
      'Acompañamiento personalizado antes de invertir y en casos complejos de taller, junto con atención directa por WhatsApp y Hermes GSM.',
    icon: UserCheck,
  },
  {
    id: 'soporte',
    title: 'Soporte en configuración y drivers',
    description:
      'Asistencia remota en instalación de controladores USB firmados, solución de errores de conexión y puesta en marcha de herramientas.',
    icon: Wrench,
  },
];

function getToolIcon(category: string) {
  if (category.includes('FRP')) return Lock;
  if (category.includes('diagnóstico')) return Cpu;
  if (category.includes('reparación')) return Wrench;
  if (category.includes('firmware')) return HardDrive;
  if (category.includes('gestión')) return Smartphone;
  if (category.includes('servicio técnico')) return Terminal;
  return Server;
}

export function ServisoftApp() {
  // Firebase Auth & Custom Username/Password Session (Restored across reloads)
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [account, setAccount] = useState<PublicUserAccount | null>(() => {
    try {
      const raw = localStorage.getItem('servisoft_active_session_v1');
      if (!raw) return null;
      const parsed = JSON.parse(raw) as { token?: string; account?: PublicUserAccount };
      return parsed?.account && typeof parsed.account.username === 'string'
        ? parsed.account
        : null;
    } catch {
      return null;
    }
  });
  const [authToken, setAuthToken] = useState<string | null>(() => {
    try {
      const raw = localStorage.getItem('servisoft_active_session_v1');
      if (!raw) return null;
      const parsed = JSON.parse(raw) as { token?: string };
      return typeof parsed?.token === 'string' ? parsed.token : null;
    } catch {
      return null;
    }
  });

  // Live Catalog & Site Config State
  const [catalogItems, setCatalogItems] = useState<CatalogItemRecord[]>(() => {
    try {
      const saved = localStorage.getItem('servisoft_catalog_items_v1');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length >= INITIAL_CATALOG_ITEMS.length) {
          return parsed as CatalogItemRecord[];
        }
      }
    } catch {
      // fall through
    }
    return INITIAL_CATALOG_ITEMS;
  });
  const [siteConfig, setSiteConfig] = useState<SiteConfigRecord>(() => {
    try {
      const saved = localStorage.getItem('servisoft_site_config_v1');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed && typeof parsed === 'object') {
          const parsedObj = parsed as Partial<SiteConfigRecord>;
          return {
            ...INITIAL_SITE_CONFIG,
            ...parsedObj,
            deliveryEstimates: {
              ...DEFAULT_DELIVERY_ESTIMATES,
              ...(parsedObj.deliveryEstimates || {}),
            },
          };
        }
      }
    } catch {
      // fall through
    }
    return INITIAL_SITE_CONFIG;
  });
  const [siteMedia, setSiteMedia] = useState<SiteMediaMap>(() => {
    try {
      const saved = localStorage.getItem('servisoft_site_media_v1');
      if (saved) {
        const parsed = JSON.parse(saved) as Partial<SiteMediaMap>;
        return {
          hero: parsed.hero?.imageData
            ? { ...DEFAULT_SITE_MEDIA.hero, ...parsed.hero, slot: 'hero' }
            : DEFAULT_SITE_MEDIA.hero,
          diag: parsed.diag?.imageData
            ? { ...DEFAULT_SITE_MEDIA.diag, ...parsed.diag, slot: 'diag' }
            : DEFAULT_SITE_MEDIA.diag,
          license: parsed.license?.imageData
            ? { ...DEFAULT_SITE_MEDIA.license, ...parsed.license, slot: 'license' }
            : DEFAULT_SITE_MEDIA.license,
        };
      }
    } catch {
      // fall through
    }
    return DEFAULT_SITE_MEDIA;
  });
  const [reviews, setReviews] = useState<CustomerReviewRecord[]>(() => {
    try {
      const saved = localStorage.getItem('servisoft_reviews_v1');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) {
          return parsed as CustomerReviewRecord[];
        }
      }
    } catch {
      // fall through
    }
    return INITIAL_SAMPLE_REVIEWS;
  });

  const cloudCatalogLoadedRef = useRef(false);
  const cloudConfigLoadedRef = useRef(false);
  const cloudReviewsLoadedRef = useRef(false);
  const googleSignInLastTapRef = useRef(0);

  // Active Section ("Apartado"), Navigation Drawer ("3 rayitas"), and Header Scroll Separation
  const [activeSection, setActiveSection] = useState<AppSectionId>('inicio');
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [isScrolled, setIsScrolled] = useState(false);

  // Quick Order Reference Lookup State (Inicio)
  const [lookupRefInput, setLookupRefInput] = useState('');
  const [lookupLoading, setLookupLoading] = useState(false);
  const [lookupError, setLookupError] = useState<string | null>(null);
  const [lookupResult, setLookupResult] = useState<{
    reference: string;
    itemTitle: string;
    itemType: 'tool' | 'service' | 'license' | 'tutorial';
    priceLabel: string;
    status: ServiceOrderStatus;
    updatedAt: string;
  } | null>(null);

  // Filters & Search
  const [toolCategory, setToolCategory] = useState<string>('Todas');
  const [toolSearch, setToolSearch] = useState<string>('');
  const [licenseCategory, setLicenseCategory] = useState<string>('Todas');
  const [tutorialCategory, setTutorialCategory] = useState<string>('Todos');
  const [tutorialSearch, setTutorialSearch] = useState<string>('');

  // Modals & Overlays
  const [activeLegalPageId, setActiveLegalPageId] = useState<string | null>(null);
  const [selectedDetailItem, setSelectedDetailItem] = useState<CatalogItemRecord | null>(null);
  const [orderItem, setOrderItem] = useState<CatalogItemRecord | null>(null);
  const [openFaqId, setOpenFaqId] = useState<string>('faq-1');
  const [isAdminOpen, setIsAdminOpen] = useState(false);
  const [adminInitialTab, setAdminInitialTab] = useState<AdminPanelTab>('orders');
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);
  const [authModalMode, setAuthModalMode] = useState<'login' | 'register'>('login');
  const [isHermesOpen, setIsHermesOpen] = useState(false);

  // Cookie Consent State
  const [cookiePrefs, setCookiePrefs] = useState<CookiePreferences | null>(() => {
    try {
      const saved = localStorage.getItem('servisoft_cookie_prefs');
      return saved ? (JSON.parse(saved) as CookiePreferences) : null;
    } catch {
      return null;
    }
  });
  const [isCookieModalOpen, setIsCookieModalOpen] = useState(false);

  // Contact Form State
  const [senderName, setSenderName] = useState('');
  const [senderEmail, setSenderEmail] = useState('');
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [ownershipConfirmed, setOwnershipConfirmed] = useState(false);
  const [formErrors, setFormErrors] = useState<Record<string, string>>({});
  const [formSuccess, setFormSuccess] = useState<string | null>(null);

  // Image Fallback States
  const [heroImgFailed, setHeroImgFailed] = useState(false);
  const [diagImgFailed, setDiagImgFailed] = useState(false);
  const [licImgFailed, setLicImgFailed] = useState(false);

  // Installed App Runtime Detection (PC Electron, Android APK, iOS/Standalone) & Update Notice
  const [appRuntime] = useState<AppRuntimeInfo>(() => detectAppRuntime());
  const [availableUpdate, setAvailableUpdate] = useState<{
    latestVersion: string;
    downloadUrl: string;
  } | null>(null);
  const [updateDismissed, setUpdateDismissed] = useState(false);

  const isGoogleAdmin = Boolean(
    user &&
      user.emailVerified &&
      ADMIN_GOOGLE_EMAILS.includes(
        (user.email || '').toLowerCase() as (typeof ADMIN_GOOGLE_EMAILS)[number]
      )
  );
  const isAdminAccount = account?.role === 'admin' || isGoogleAdmin;

  const visibleSections = appRuntime.isInstalledApp
    ? APP_SECTIONS.filter((sec) => sec.id !== 'orion-beta')
    : APP_SECTIONS;

  const visibleFaqItems = appRuntime.isInstalledApp
    ? FAQ_ITEMS.filter((item) => item.id !== 'faq-3')
    : FAQ_ITEMS;

  const navigateToSection = (sectionId: AppSectionId) => {
    const targetSection: AppSectionId =
      appRuntime.isInstalledApp && sectionId === 'orion-beta' ? 'inicio' : sectionId;
    setActiveLegalPageId(null);
    setActiveSection(targetSection);
    setDrawerOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // Redirect away from download section when running inside an installed app
  useEffect(() => {
    if (appRuntime.isInstalledApp && activeSection === 'orion-beta') {
      setActiveSection('inicio');
    }
  }, [appRuntime.isInstalledApp, activeSection]);

  // Inside installed apps ONLY: check silently if a newer release is available
  useEffect(() => {
    if (!appRuntime.isInstalledApp) return;
    let cancelled = false;
    fetch('/api/app-version')
      .then((res) => (res.ok ? res.json() : null))
      .then(
        (
          data: {
            latestVersion?: string;
            releaseUrl?: string;
            downloads?: Partial<Record<'android' | 'windows' | 'mac' | 'iphone', string>>;
          } | null
        ) => {
          if (cancelled || !data || typeof data.latestVersion !== 'string') return;
          if (isNewerVersion(data.latestVersion, appRuntime.installedVersion)) {
            const platformUrl =
              appRuntime.platform !== 'web'
                ? data.downloads?.[appRuntime.platform]
                : undefined;
            const downloadUrl =
              platformUrl ||
              data.releaseUrl ||
              'https://github.com/alex2323-droid/Servisoft-GSM-/releases/latest';
            setAvailableUpdate({
              latestVersion: data.latestVersion,
              downloadUrl,
            });
          }
        }
      )
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [appRuntime.isInstalledApp, appRuntime.installedVersion, appRuntime.platform]);

  // Detect scroll for clean header surface separation
  useEffect(() => {
    const handleScroll = () => setIsScrolled(window.scrollY > 12);
    handleScroll();
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  // Load initial catalog, site config & site media fallback from server store only if cloud Firestore hasn't delivered yet
  useEffect(() => {
    let cancelled = false;
    fetch('/api/catalog')
      .then((res) => (res.ok ? res.json() : null))
      .then(
        (
          data: {
            catalogItems?: CatalogItemRecord[];
            siteConfig?: SiteConfigRecord;
            siteMedia?: Partial<
              Record<
                SiteMediaSlot,
                {
                  slot: SiteMediaSlot;
                  imageData: string;
                  altText: string;
                  isCustom: boolean;
                }
              >
            >;
          } | null
        ) => {
          if (cancelled || !data) return;
          if (
            !cloudCatalogLoadedRef.current &&
            Array.isArray(data.catalogItems) &&
            data.catalogItems.length > 0
          ) {
            setCatalogItems(data.catalogItems);
          }
          if (!cloudConfigLoadedRef.current && data.siteConfig) {
            setSiteConfig((prev) => ({
              ...prev,
              ...data.siteConfig,
              deliveryEstimates: {
                ...DEFAULT_DELIVERY_ESTIMATES,
                ...(prev.deliveryEstimates || {}),
                ...(data.siteConfig?.deliveryEstimates || {}),
              },
            }));
          }
          if (data.siteMedia && typeof data.siteMedia === 'object') {
            setSiteMedia((prev) => {
              const next: SiteMediaMap = { ...prev };
              for (const slot of ['hero', 'diag', 'license'] as SiteMediaSlot[]) {
                const entry = data.siteMedia?.[slot];
                if (
                  entry &&
                  typeof entry.imageData === 'string' &&
                  entry.imageData.length >= 10 &&
                  !prev[slot].isCustom
                ) {
                  next[slot] = {
                    slot,
                    imageData: entry.imageData,
                    altText: entry.altText || DEFAULT_SITE_MEDIA[slot].altText,
                    isCustom: true,
                  };
                }
              }
              return next;
            });
          }
        }
      )
      .catch(() => {});

    fetch('/api/reviews')
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { reviews?: CustomerReviewRecord[] } | null) => {
        if (cancelled || !data || !Array.isArray(data.reviews)) return;
        if (!cloudReviewsLoadedRef.current && data.reviews.length > 0) {
          setReviews(data.reviews);
          try {
            localStorage.setItem('servisoft_reviews_v1', JSON.stringify(data.reviews));
          } catch {
            // ignore
          }
        }
      })
      .catch(() => {});

    return () => {
      cancelled = true;
    };
  }, []);

  const syncGoogleUserWithBackendSession = async (googleUser: User) => {
    const email = (googleUser.email || '').trim().toLowerCase();
    if (!email) return;

    const fallbackRole: 'admin' | 'user' = isAdminUsername(email) ? 'admin' : 'user';
    const fallbackAccount: PublicUserAccount = {
      id:
        fallbackRole === 'admin'
          ? `admin_${email.replace(/[^a-z0-9]/g, '_')}`
          : `usr_g_${googleUser.uid.slice(0, 24)}`,
      username: email,
      role: fallbackRole,
      createdAt: new Date().toISOString(),
    };

    try {
      const res = await fetch('/api/auth/google-session', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email,
          uid: googleUser.uid,
          displayName: googleUser.displayName || '',
        }),
      });
      if (res.ok) {
        const data = await res.json().catch(() => ({}));
        if (typeof data.token === 'string' && data.user) {
          const syncedAccount = data.user as PublicUserAccount;
          setAuthToken(data.token);
          setAccount(syncedAccount);
          try {
            localStorage.setItem(
              'servisoft_active_session_v1',
              JSON.stringify({ token: data.token, account: syncedAccount })
            );
          } catch {
            // ignore
          }
          return;
        }
      }
    } catch {
      // fall back to local session below
    }

    setAuthToken((prevToken) => {
      const tokenToUse = prevToken || `local_google_${googleUser.uid}_${Date.now()}`;
      setAccount((prevAcc) => {
        const accToUse = prevAcc && isAdminUsername(prevAcc.username) ? prevAcc : fallbackAccount;
        try {
          localStorage.setItem(
            'servisoft_active_session_v1',
            JSON.stringify({ token: tokenToUse, account: accToUse })
          );
        } catch {
          // ignore
        }
        return accToUse;
      });
      return tokenToUse;
    });
  };

  // Track Firebase Auth State, handle any returning redirect result & pre-warm popup resolver
  useEffect(() => {
    prewarmGooglePopupResolver();
    getRedirectResult(auth)
      .then((res) => {
        if (res?.user) {
          setUser(res.user);
          void syncGoogleUserWithBackendSession(res.user);
          setIsAuthModalOpen(false);
        }
      })
      .catch(() => {
        // ignore redirect result errors; popup flow handles primary sign-in
      });

    const unsub = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
      setAuthReady(true);
      if (currentUser) {
        googleSignInLastTapRef.current = 0;
        void syncGoogleUserWithBackendSession(currentUser);
        setIsAuthModalOpen(false);
      }
    });
    return () => unsub();
  }, []);

  // Subscribe to public Firestore catalog_items, site_configs, site_media & customer_reviews (global real-time sync across Web, PC & APK)
  useEffect(() => {
    if (!authReady) return;

    const qCatalog = query(
      collection(db, 'catalog_items'),
      where('isPublic', '==', true),
      limit(100)
    );
    const unsubCatalog = onSnapshot(
      qCatalog,
      (snapshot) => {
        if (!snapshot.empty) {
          cloudCatalogLoadedRef.current = true;
          setCatalogItems((prevItems) => {
            const merged = new Map<string, CatalogItemRecord>();
            prevItems.forEach((item) => merged.set(item.id, item));
            snapshot.docs.forEach((docSnap) => {
              const d = docSnap.data();
              const existingSeed = merged.get(docSnap.id);
              merged.set(docSnap.id, {
                id: docSnap.id,
                itemType: d.itemType,
                title: d.title,
                category: d.category,
                description: d.description,
                features: existingSeed?.features || [
                  'Ficha sincronizada en la nube',
                  'Contenido editable desde el Panel Admin',
                ],
                priceLabel: d.priceLabel,
                durationLabel: d.durationLabel,
                availability: d.availability,
                ctaMode:
                  d.itemType === 'license'
                    ? 'license'
                    : d.itemType === 'tutorial'
                    ? 'guide'
                    : 'service',
                isDemo: d.isDemo,
                isPublic: d.isPublic,
                authorId: d.authorId,
              });
            });
            const nextList = Array.from(merged.values());
            try {
              localStorage.setItem('servisoft_catalog_items_v1', JSON.stringify(nextList));
            } catch {
              // ignore storage errors
            }
            return nextList;
          });
        }
      },
      (err) => {
        handleFirestoreError(err, OperationType.LIST, 'catalog_items');
      }
    );

    const qConfig = query(
      collection(db, 'site_configs'),
      where('isPublic', '==', true),
      limit(5)
    );
    const unsubConfig = onSnapshot(
      qConfig,
      (snapshot) => {
        if (!snapshot.empty) {
          cloudConfigLoadedRef.current = true;
          const targetDoc =
            snapshot.docs.find((docSnap) => docSnap.id === 'default_config') || snapshot.docs[0];
          const d = targetDoc.data();
          setSiteConfig((prev) => {
            const prevDelivery = prev.deliveryEstimates || DEFAULT_DELIVERY_ESTIMATES;
            const nextConfig: SiteConfigRecord = {
              ...prev,
              whatsappNumber: d.whatsappNumber || prev.whatsappNumber,
              contactEmail: d.contactEmail || prev.contactEmail,
              businessHours: d.businessHours || prev.businessHours,
              legalEntityName: d.legalEntityName || prev.legalEntityName,
              legalJurisdiction: d.legalJurisdiction || prev.legalJurisdiction,
              legalTaxId: d.legalTaxId || prev.legalTaxId,
              legalAddress: d.legalAddress || prev.legalAddress,
              deliveryEstimates: {
                licenses:
                  typeof d.deliveryLicenses === 'string' && d.deliveryLicenses.trim().length >= 2
                    ? d.deliveryLicenses.trim()
                    : prevDelivery.licenses,
                remoteServices:
                  typeof d.deliveryRemoteServices === 'string' &&
                  d.deliveryRemoteServices.trim().length >= 2
                    ? d.deliveryRemoteServices.trim()
                    : prevDelivery.remoteServices,
                carrierUnlocks:
                  typeof d.deliveryCarrierUnlocks === 'string' &&
                  d.deliveryCarrierUnlocks.trim().length >= 2
                    ? d.deliveryCarrierUnlocks.trim()
                    : prevDelivery.carrierUnlocks,
                toolsAndGuides:
                  typeof d.deliveryToolsAndGuides === 'string' &&
                  d.deliveryToolsAndGuides.trim().length >= 2
                    ? d.deliveryToolsAndGuides.trim()
                    : prevDelivery.toolsAndGuides,
              },
            };
            try {
              localStorage.setItem('servisoft_site_config_v1', JSON.stringify(nextConfig));
            } catch {
              // ignore storage errors
            }
            return nextConfig;
          });
        }
      },
      (err) => {
        handleFirestoreError(err, OperationType.LIST, 'site_configs');
      }
    );

    const qMedia = query(
      collection(db, 'site_media'),
      where('isPublic', '==', true),
      limit(5)
    );
    const unsubMedia = onSnapshot(
      qMedia,
      (snapshot) => {
        const nextMedia: SiteMediaMap = {
          hero: { ...DEFAULT_SITE_MEDIA.hero },
          diag: { ...DEFAULT_SITE_MEDIA.diag },
          license: { ...DEFAULT_SITE_MEDIA.license },
        };
        snapshot.docs.forEach((docSnap) => {
          const d = docSnap.data();
          const slot = d.slot as SiteMediaSlot;
          if (
            (slot === 'hero' || slot === 'diag' || slot === 'license') &&
            typeof d.imageData === 'string' &&
            d.imageData.length >= 10
          ) {
            nextMedia[slot] = {
              slot,
              imageData: d.imageData,
              altText:
                typeof d.altText === 'string' && d.altText.trim().length >= 2
                  ? d.altText.trim()
                  : DEFAULT_SITE_MEDIA[slot].altText,
              isCustom: true,
            };
          }
        });
        setSiteMedia(nextMedia);
        setHeroImgFailed(false);
        setDiagImgFailed(false);
        setLicImgFailed(false);
        try {
          localStorage.setItem('servisoft_site_media_v1', JSON.stringify(nextMedia));
        } catch {
          // ignore storage errors
        }
      },
      (err) => {
        handleFirestoreError(err, OperationType.LIST, 'site_media');
      }
    );

    const qReviews = query(
      collection(db, 'customer_reviews'),
      where('isPublic', '==', true),
      limit(50)
    );
    const unsubReviews = onSnapshot(
      qReviews,
      (snapshot) => {
        if (!snapshot.empty) {
          cloudReviewsLoadedRef.current = true;
          setReviews((prevReviews) => {
            const byId = new Map<string, CustomerReviewRecord>();
            prevReviews.forEach((rev) => byId.set(rev.id, rev));
            snapshot.docs.forEach((docSnap) => {
              const d = docSnap.data();
              const createdIso =
                d.createdAt && typeof d.createdAt.toDate === 'function'
                  ? d.createdAt.toDate().toISOString()
                  : new Date().toISOString();
              const updatedIso =
                d.updatedAt && typeof d.updatedAt.toDate === 'function'
                  ? d.updatedAt.toDate().toISOString()
                  : createdIso;
              byId.set(docSnap.id, {
                id: docSnap.id,
                ownerId: String(d.ownerId || 'customer'),
                orderReference: String(d.orderReference || 'SG-2026-VERIFIED'),
                itemTitle: String(d.itemTitle || 'Servicio GSM'),
                authorName: String(d.authorName || 'Cliente verificado'),
                rating: Number(d.rating) || 5,
                comment: String(d.comment || ''),
                isSample: Boolean(d.isSample),
                isPublic: Boolean(d.isPublic),
                createdAt: createdIso,
                updatedAt: updatedIso,
              });
            });
            const merged = Array.from(byId.values()).sort(
              (a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt)
            );
            try {
              localStorage.setItem('servisoft_reviews_v1', JSON.stringify(merged));
            } catch {
              // ignore
            }
            return merged;
          });
        }
      },
      (err) => {
        handleFirestoreError(err, OperationType.LIST, 'customer_reviews');
      }
    );

    return () => {
      unsubCatalog();
      unsubConfig();
      unsubMedia();
      unsubReviews();
    };
  }, [authReady]);

  const handleSaveCookiePrefs = (prefs: CookiePreferences) => {
    setCookiePrefs(prefs);
    try {
      localStorage.setItem('servisoft_cookie_prefs', JSON.stringify(prefs));
    } catch {
      // ignore storage errors
    }
  };

  const activeCookieState = evaluateActiveCookieScripts(cookiePrefs);

  const handleAuthenticated = (token: string, loggedAccount: PublicUserAccount) => {
    setAuthToken(token);
    setAccount(loggedAccount);
    try {
      localStorage.setItem(
        'servisoft_active_session_v1',
        JSON.stringify({ token, account: loggedAccount })
      );
    } catch {
      // ignore storage errors
    }
  };

  const handleAccountLogout = () => {
    setAuthToken(null);
    setAccount(null);
    setIsAdminOpen(false);
    try {
      localStorage.removeItem('servisoft_active_session_v1');
    } catch {
      // ignore storage errors
    }
  };

  const handleGoogleSignIn = async () => {
    if (typeof window !== 'undefined' && isTemporaryVercelPreviewHost(window.location.hostname)) {
      window.location.replace(
        `${CANONICAL_WEB_ORIGIN}${window.location.pathname}${window.location.search}${window.location.hash}`
      );
      return;
    }

    if (typeof window !== 'undefined' && isUnsupportedPopupProtocol(window.location.protocol)) {
      throw new Error(
        'En esta aplicación instalada, ingresa directamente tu correo de Google y contraseña en el formulario superior para iniciar sesión al instante.'
      );
    }

    if (auth.currentUser) {
      setUser(auth.currentUser);
      await syncGoogleUserWithBackendSession(auth.currentUser);
      return;
    }

    const now = Date.now();
    if (now - googleSignInLastTapRef.current < 1200) {
      return;
    }
    googleSignInLastTapRef.current = now;

    prewarmGooglePopupResolver();

    try {
      const signedInUser = await new Promise<User>((resolve, reject) => {
        let settled = false;
        let focusReturnTimer: ReturnType<typeof setTimeout> | null = null;
        let leftPageOnce = false;

        const cleanUp = () => {
          if (focusReturnTimer) {
            clearTimeout(focusReturnTimer);
            focusReturnTimer = null;
          }
          if (typeof window !== 'undefined') {
            window.removeEventListener('blur', handleWindowBlur);
            window.removeEventListener('focus', handleWindowFocus);
          }
          if (typeof document !== 'undefined') {
            document.removeEventListener('visibilitychange', handleVisibilityChange);
          }
          unsubAuth();
        };

        const finishResolve = (u: User) => {
          if (settled) return;
          settled = true;
          cleanUp();
          resolve(u);
        };

        const finishReject = (err: unknown) => {
          if (settled) return;
          settled = true;
          cleanUp();
          reject(err);
        };

        const handleWindowBlur = () => {
          leftPageOnce = true;
        };

        const scheduleFocusCheck = () => {
          if (!leftPageOnce || settled) return;
          if (focusReturnTimer) clearTimeout(focusReturnTimer);
          focusReturnTimer = setTimeout(() => {
            if (settled) return;
            if (auth.currentUser) {
              finishResolve(auth.currentUser);
            } else {
              finishReject({ code: 'auth/popup-closed-by-user' });
            }
          }, 3200);
        };

        const handleWindowFocus = () => {
          scheduleFocusCheck();
        };

        const handleVisibilityChange = () => {
          if (typeof document !== 'undefined') {
            if (document.visibilityState === 'hidden') {
              leftPageOnce = true;
            } else if (document.visibilityState === 'visible') {
              scheduleFocusCheck();
            }
          }
        };

        if (typeof window !== 'undefined') {
          window.addEventListener('blur', handleWindowBlur);
          window.addEventListener('focus', handleWindowFocus);
        }
        if (typeof document !== 'undefined') {
          document.addEventListener('visibilitychange', handleVisibilityChange);
        }

        const unsubAuth = onAuthStateChanged(auth, (u) => {
          if (u) {
            finishResolve(u);
          }
        });

        signInWithPopup(auth, googleProvider)
          .then((cred) => {
            finishResolve(cred.user);
          })
          .catch((err) => {
            if (auth.currentUser) {
              finishResolve(auth.currentUser);
            } else {
              finishReject(err);
            }
          });
      });

      setUser(signedInUser);
      await syncGoogleUserWithBackendSession(signedInUser);
    } catch (err: unknown) {
      const code =
        err && typeof err === 'object' && 'code' in err
          ? String((err as { code?: string }).code || '')
          : '';
      if (code === 'auth/unauthorized-domain') {
        throw new Error(
          `Este enlace temporal no está autorizado para Google. Abre ${CANONICAL_WEB_ORIGIN} o ingresa tu correo de Google y contraseña arriba.`
        );
      }
      if (
        code === 'auth/popup-blocked' ||
        code === 'auth/web-storage-unsupported' ||
        code === 'auth/operation-not-supported-in-this-environment'
      ) {
        throw new Error(
          'Tu navegador bloqueó la ventana emergente o las cookies de terceros de Google. Escribe tu correo de Google y contraseña directamente en el formulario de arriba para entrar al instante.'
        );
      }
      if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
        throw new Error(
          'La ventana de Google se cerró o no pudo comunicarse con esta pestaña. Puedes entrar directamente escribiendo tu correo de Google y contraseña arriba.'
        );
      }
      if (code === 'auth/network-request-failed') {
        throw new Error('Error de conexión. Revisa tu acceso a Internet e inténtalo de nuevo.');
      }
      throw new Error(
        'No se pudo completar la ventana de Google. Escribe tu correo de Google y contraseña directamente en el formulario superior para acceder.'
      );
    } finally {
      googleSignInLastTapRef.current = 0;
    }
  };

  const handleGoogleSignOut = async () => {
    const previousEmail = (user?.email || '').trim().toLowerCase();
    try {
      await signOut(auth);
    } catch (err) {
      console.error('Sign-out error:', err);
    }
    if (
      previousEmail &&
      account &&
      account.username.trim().toLowerCase() === previousEmail
    ) {
      handleAccountLogout();
    }
  };

  const handleSaveCatalogItem = async (
    item: CatalogItemRecord,
    _isNew: boolean
  ): Promise<{ syncedToCloud: boolean }> => {
    if (!isAdminAccount || (!authToken && !isGoogleAdmin)) {
      throw new Error('Debes iniciar sesión con permisos de administración para editar el catálogo.');
    }

    setCatalogItems((prev) => {
      const exists = prev.some((i) => i.id === item.id);
      const next = exists ? prev.map((i) => (i.id === item.id ? item : i)) : [item, ...prev];
      try {
        localStorage.setItem('servisoft_catalog_items_v1', JSON.stringify(next));
      } catch {
        // ignore storage errors
      }
      return next;
    });

    let apiSynced = false;
    if (authToken) {
      try {
        const res = await fetch('/api/catalog', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${authToken}`,
          },
          body: JSON.stringify(item),
        });

        const data = await res.json().catch(() => ({}));
        if (res.ok && Array.isArray(data.catalogItems)) {
          apiSynced = true;
          setCatalogItems(data.catalogItems);
          try {
            localStorage.setItem('servisoft_catalog_items_v1', JSON.stringify(data.catalogItems));
          } catch {
            // ignore
          }
        }
      } catch {
        // local catalog already updated
      }
    }

    if (isGoogleAdmin && user) {
      const path = `catalog_items/${item.id}`;
      try {
        const docRef = doc(db, 'catalog_items', item.id);
        const existingSnap = await getDoc(docRef);
        if (existingSnap.exists()) {
          await updateDoc(docRef, {
            itemType: item.itemType,
            title: item.title,
            category: item.category,
            description: item.description,
            priceLabel: item.priceLabel,
            durationLabel: item.durationLabel,
            availability: item.availability,
            isDemo: item.isDemo,
            isPublic: true,
            updatedAt: serverTimestamp(),
          });
        } else {
          await setDoc(docRef, {
            itemType: item.itemType,
            title: item.title,
            category: item.category,
            description: item.description,
            priceLabel: item.priceLabel,
            durationLabel: item.durationLabel,
            availability: item.availability,
            isDemo: item.isDemo,
            isPublic: true,
            authorId: user.uid,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
        return { syncedToCloud: true };
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, path);
      }
    }

    return { syncedToCloud: apiSynced };
  };

  const handleDeleteCatalogItem = async (itemId: string): Promise<{ syncedToCloud: boolean }> => {
    if (!isAdminAccount || (!authToken && !isGoogleAdmin)) {
      throw new Error('Debes iniciar sesión con permisos de administración para eliminar elementos.');
    }

    setCatalogItems((prev) => {
      const next = prev.filter((i) => i.id !== itemId);
      try {
        localStorage.setItem('servisoft_catalog_items_v1', JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });

    let apiSynced = false;
    if (authToken) {
      try {
        const res = await fetch(`/api/catalog/${encodeURIComponent(itemId)}`, {
          method: 'DELETE',
          headers: {
            Authorization: `Bearer ${authToken}`,
          },
        });
        const data = await res.json().catch(() => ({}));
        if (res.ok && Array.isArray(data.catalogItems)) {
          apiSynced = true;
          setCatalogItems(data.catalogItems);
          try {
            localStorage.setItem('servisoft_catalog_items_v1', JSON.stringify(data.catalogItems));
          } catch {
            // ignore
          }
        }
      } catch {
        // local catalog already updated
      }
    }

    if (isGoogleAdmin) {
      const path = `catalog_items/${itemId}`;
      try {
        await deleteDoc(doc(db, 'catalog_items', itemId));
        return { syncedToCloud: true };
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, path);
      }
    }

    return { syncedToCloud: apiSynced };
  };

  const handleSaveSiteConfig = async (
    updated: SiteConfigRecord
  ): Promise<{ syncedToCloud: boolean }> => {
    if (!isAdminAccount || (!authToken && !isGoogleAdmin)) {
      throw new Error('Debes iniciar sesión con permisos de administración para editar la configuración.');
    }

    setSiteConfig(updated);
    try {
      localStorage.setItem('servisoft_site_config_v1', JSON.stringify(updated));
    } catch {
      // ignore
    }

    let apiSynced = false;
    if (authToken) {
      try {
        const res = await fetch('/api/site-config', {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${authToken}`,
          },
          body: JSON.stringify(updated),
        });
        const data = await res.json().catch(() => ({}));
        if (res.ok && data.siteConfig) {
          apiSynced = true;
          setSiteConfig((prev) => ({ ...prev, ...data.siteConfig }));
          try {
            localStorage.setItem('servisoft_site_config_v1', JSON.stringify(data.siteConfig));
          } catch {
            // ignore
          }
        }
      } catch {
        // local config already updated
      }
    }

    if (isGoogleAdmin && user) {
      const path = 'site_configs/default_config';
      const delivery = {
        ...DEFAULT_DELIVERY_ESTIMATES,
        ...(updated.deliveryEstimates || {}),
      };
      try {
        await setDoc(doc(db, 'site_configs', 'default_config'), {
          whatsappNumber: updated.whatsappNumber.trim().slice(0, 40),
          contactEmail: updated.contactEmail.trim().slice(0, 120),
          businessHours: updated.businessHours.trim().slice(0, 120),
          legalEntityName: updated.legalEntityName.trim().slice(0, 120),
          legalJurisdiction: updated.legalJurisdiction.trim().slice(0, 120),
          legalTaxId: updated.legalTaxId.trim().slice(0, 60),
          legalAddress: updated.legalAddress.trim().slice(0, 200),
          deliveryLicenses: delivery.licenses.trim().slice(0, 100),
          deliveryRemoteServices: delivery.remoteServices.trim().slice(0, 100),
          deliveryCarrierUnlocks: delivery.carrierUnlocks.trim().slice(0, 100),
          deliveryToolsAndGuides: delivery.toolsAndGuides.trim().slice(0, 100),
          isPublic: true,
          authorId: user.uid,
          updatedAt: serverTimestamp(),
        });
        return { syncedToCloud: true };
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, path);
      }
    }

    return { syncedToCloud: apiSynced };
  };

  const handleCustomerSubmitReview = async (
    submission: PostPurchaseReviewSubmission
  ): Promise<void> => {
    const validation = validateCustomerReviewInput({
      orderReference: submission.orderReference,
      itemTitle: submission.itemTitle,
      authorName: submission.authorName,
      rating: submission.rating,
      comment: submission.comment,
      isSample: false,
    });
    if (!validation.valid || !validation.sanitized) {
      throw new Error(validation.error || 'Verifica los datos de tu comentario.');
    }

    const sanitized = validation.sanitized;
    const reviewId = sanitizeFirestoreId(
      `rev_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`
    );
    const nowIso = new Date().toISOString();

    let createdRecord: CustomerReviewRecord = {
      id: reviewId,
      ownerId: user?.uid || account?.id || 'customer',
      orderReference: sanitized.orderReference,
      itemTitle: sanitized.itemTitle,
      authorName: sanitized.authorName,
      rating: sanitized.rating,
      comment: sanitized.comment,
      isSample: false,
      isPublic: true,
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    try {
      const res = await fetch('/api/reviews', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(sanitized),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.review) {
        createdRecord = data.review as CustomerReviewRecord;
      }
    } catch {
      // continue with local + Firestore
    }

    if (user && user.emailVerified) {
      const docId = sanitizeFirestoreId(createdRecord.id || reviewId);
      const path = `customer_reviews/${docId}`;
      try {
        await setDoc(doc(db, 'customer_reviews', docId), {
          ownerId: user.uid,
          orderReference: sanitized.orderReference,
          itemTitle: sanitized.itemTitle,
          authorName: sanitized.authorName,
          rating: sanitized.rating,
          comment: sanitized.comment,
          isSample: false,
          isPublic: true,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, path);
      }
    }

    setReviews((prev) => {
      const next = [createdRecord, ...prev.filter((r) => r.id !== createdRecord.id)];
      try {
        localStorage.setItem('servisoft_reviews_v1', JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  };

  const handleAdminSaveReview = async (
    draft: AdminReviewDraftInput
  ): Promise<{ syncedToCloud: boolean }> => {
    if (!isAdminAccount || (!authToken && !isGoogleAdmin)) {
      throw new Error('Debes iniciar sesión como administrador para editar los comentarios.');
    }

    const validation = validateCustomerReviewInput({
      orderReference: draft.orderReference,
      itemTitle: draft.itemTitle,
      authorName: draft.authorName,
      rating: draft.rating,
      comment: draft.comment,
      isSample: draft.isSample,
    });
    if (!validation.valid || !validation.sanitized) {
      throw new Error(validation.error || 'Revisa los campos del comentario.');
    }

    const sanitized = validation.sanitized;
    const isEditingExisting = Boolean(draft.id);
    const targetId = sanitizeFirestoreId(
      draft.id || `rev_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`
    );
    const nowIso = new Date().toISOString();

    const updatedRecord: CustomerReviewRecord = {
      id: targetId,
      ownerId: user?.uid || account?.id || 'admin_servisoftgsm',
      orderReference: sanitized.orderReference,
      itemTitle: sanitized.itemTitle,
      authorName: sanitized.authorName,
      rating: sanitized.rating,
      comment: sanitized.comment,
      isSample: sanitized.isSample,
      isPublic: true,
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    setReviews((prev) => {
      const exists = prev.some((r) => r.id === targetId);
      const next = exists
        ? prev.map((r) => (r.id === targetId ? { ...r, ...updatedRecord, createdAt: r.createdAt } : r))
        : [updatedRecord, ...prev];
      try {
        localStorage.setItem('servisoft_reviews_v1', JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });

    let apiSynced = false;
    if (authToken) {
      try {
        const url = isEditingExisting
          ? `/api/reviews/${encodeURIComponent(targetId)}`
          : '/api/reviews';
        const method = isEditingExisting ? 'PUT' : 'POST';
        const res = await fetch(url, {
          method,
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${authToken}`,
          },
          body: JSON.stringify(sanitized),
        });
        const data = await res.json().catch(() => ({}));
        if (res.ok && Array.isArray(data.reviews)) {
          apiSynced = true;
          setReviews(data.reviews);
          try {
            localStorage.setItem('servisoft_reviews_v1', JSON.stringify(data.reviews));
          } catch {
            // ignore
          }
        }
      } catch {
        // local state updated
      }
    }

    if (isGoogleAdmin && user) {
      const path = `customer_reviews/${targetId}`;
      try {
        const docRef = doc(db, 'customer_reviews', targetId);
        const snap = await getDoc(docRef);
        if (snap.exists()) {
          await updateDoc(docRef, {
            itemTitle: sanitized.itemTitle,
            authorName: sanitized.authorName,
            rating: sanitized.rating,
            comment: sanitized.comment,
            isSample: sanitized.isSample,
            isPublic: true,
            updatedAt: serverTimestamp(),
          });
        } else {
          await setDoc(docRef, {
            ownerId: user.uid,
            orderReference: sanitized.orderReference,
            itemTitle: sanitized.itemTitle,
            authorName: sanitized.authorName,
            rating: sanitized.rating,
            comment: sanitized.comment,
            isSample: sanitized.isSample,
            isPublic: true,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
        return { syncedToCloud: true };
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, path);
      }
    }

    return { syncedToCloud: apiSynced };
  };

  const handleAdminDeleteReview = async (
    reviewId: string
  ): Promise<{ syncedToCloud: boolean }> => {
    if (!isAdminAccount || (!authToken && !isGoogleAdmin)) {
      throw new Error('Debes iniciar sesión como administrador para eliminar comentarios.');
    }

    setReviews((prev) => {
      const next = prev.filter((r) => r.id !== reviewId);
      try {
        localStorage.setItem('servisoft_reviews_v1', JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });

    let apiSynced = false;
    if (authToken) {
      try {
        const res = await fetch(`/api/reviews/${encodeURIComponent(reviewId)}`, {
          method: 'DELETE',
          headers: { Authorization: `Bearer ${authToken}` },
        });
        const data = await res.json().catch(() => ({}));
        if (res.ok && Array.isArray(data.reviews)) {
          apiSynced = true;
          setReviews(data.reviews);
          try {
            localStorage.setItem('servisoft_reviews_v1', JSON.stringify(data.reviews));
          } catch {
            // ignore
          }
        }
      } catch {
        // local state updated
      }
    }

    if (isGoogleAdmin) {
      const path = `customer_reviews/${reviewId}`;
      try {
        const docRef = doc(db, 'customer_reviews', reviewId);
        const snap = await getDoc(docRef);
        if (snap.exists()) {
          await deleteDoc(docRef);
        }
        return { syncedToCloud: true };
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, path);
      }
    }

    return { syncedToCloud: apiSynced };
  };

  const handleQuickOrderLookup = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanRef = lookupRefInput.trim().toUpperCase();
    setLookupError(null);
    setLookupResult(null);

    if (cleanRef.length < 4) {
      setLookupError('Ingresa un código de referencia válido (ej. SG-2026-AB12CD).');
      return;
    }

    setLookupLoading(true);
    try {
      // Check local orders cache first
      try {
        const rawLocal = localStorage.getItem('servisoft_local_orders_v1');
        if (rawLocal) {
          const parsedLocal = JSON.parse(rawLocal);
          if (Array.isArray(parsedLocal)) {
            const match = parsedLocal.find(
              (o: { reference?: string }) =>
                typeof o?.reference === 'string' && o.reference.toUpperCase() === cleanRef
            );
            if (match) {
              setLookupResult({
                reference: match.reference,
                itemTitle: match.itemTitle || 'Servicio solicitado',
                itemType: match.itemType || 'service',
                priceLabel: match.priceLabel || 'Consultar tarifa',
                status: match.status || 'pending',
                updatedAt: match.updatedAt || match.createdAt || new Date().toISOString(),
              });
              return;
            }
          }
        }
      } catch {
        // continue to server lookup
      }

      const res = await fetch(`/api/orders/lookup/${encodeURIComponent(cleanRef)}`);
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.order) {
        setLookupResult(data.order);
      } else {
        setLookupError(
          typeof data.error === 'string' && data.error.trim()
            ? data.error.trim()
            : 'No se encontró ningún pedido con ese código de referencia.'
        );
      }
    } catch {
      setLookupError('No se pudo consultar el estado del pedido en este momento.');
    } finally {
      setLookupLoading(false);
    }
  };

  const handleSaveSiteMedia = async (
    slot: SiteMediaSlot,
    imageData: string,
    altText: string
  ): Promise<{ syncedToCloud: boolean }> => {
    if (!isAdminAccount || (!authToken && !isGoogleAdmin)) {
      throw new Error('Debes iniciar sesión con permisos de administración para cambiar las imágenes.');
    }

    const cleanAlt =
      altText.trim().slice(0, 140) || DEFAULT_SITE_MEDIA[slot].altText;
    const cleanData = imageData.trim();
    if (cleanData.length < 10 || cleanData.length > 350_000) {
      throw new Error('La imagen seleccionada excede el tamaño permitido para sincronización.');
    }

    setSiteMedia((prev) => {
      const next: SiteMediaMap = {
        ...prev,
        [slot]: {
          slot,
          imageData: cleanData,
          altText: cleanAlt,
          isCustom: true,
        },
      };
      try {
        localStorage.setItem('servisoft_site_media_v1', JSON.stringify(next));
      } catch {
        // ignore storage errors
      }
      return next;
    });
    if (slot === 'hero') setHeroImgFailed(false);
    if (slot === 'diag') setDiagImgFailed(false);
    if (slot === 'license') setLicImgFailed(false);

    let apiSynced = false;
    if (authToken) {
      try {
        const res = await fetch('/api/site-media', {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${authToken}`,
          },
          body: JSON.stringify({
            slot,
            imageData: cleanData,
            altText: cleanAlt,
          }),
        });
        if (res.ok) {
          apiSynced = true;
        }
      } catch {
        // local media already updated
      }
    }

    if (isGoogleAdmin && user) {
      const path = `site_media/${slot}`;
      try {
        await setDoc(doc(db, 'site_media', slot), {
          slot,
          imageData: cleanData,
          altText: cleanAlt,
          isPublic: true,
          authorId: user.uid,
          updatedAt: serverTimestamp(),
        });
        return { syncedToCloud: true };
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, path);
      }
    }

    return { syncedToCloud: apiSynced };
  };

  const handleResetSiteMedia = async (
    slot: SiteMediaSlot
  ): Promise<{ syncedToCloud: boolean }> => {
    if (!isAdminAccount || (!authToken && !isGoogleAdmin)) {
      throw new Error('Debes iniciar sesión con permisos de administración para restaurar imágenes.');
    }

    setSiteMedia((prev) => {
      const next: SiteMediaMap = {
        ...prev,
        [slot]: { ...DEFAULT_SITE_MEDIA[slot] },
      };
      try {
        localStorage.setItem('servisoft_site_media_v1', JSON.stringify(next));
      } catch {
        // ignore storage errors
      }
      return next;
    });
    if (slot === 'hero') setHeroImgFailed(false);
    if (slot === 'diag') setDiagImgFailed(false);
    if (slot === 'license') setLicImgFailed(false);

    let apiSynced = false;
    if (authToken) {
      try {
        const res = await fetch(`/api/site-media/${encodeURIComponent(slot)}`, {
          method: 'DELETE',
          headers: {
            Authorization: `Bearer ${authToken}`,
          },
        });
        if (res.ok) {
          apiSynced = true;
        }
      } catch {
        // local media already updated
      }
    }

    if (isGoogleAdmin) {
      const path = `site_media/${slot}`;
      try {
        await deleteDoc(doc(db, 'site_media', slot));
        return { syncedToCloud: true };
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, path);
      }
    }

    return { syncedToCloud: apiSynced };
  };

  const handleContactSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormSuccess(null);

    const validation = validateContactForm({
      senderName,
      senderEmail,
      subject,
      message,
      ownershipConfirmed,
    });

    if (!validation.valid) {
      setFormErrors(validation.errors as Record<string, string>);
      return;
    }

    setFormErrors({});

    if (user) {
      const reqId = `req_${Date.now()}`;
      try {
        await setDoc(doc(db, 'service_requests', reqId), {
          ownerId: user.uid,
          senderName: senderName.trim(),
          senderEmail: senderEmail.trim(),
          subject: subject.trim(),
          message: message.trim(),
          status: 'pending',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, `service_requests/${reqId}`);
      }
    }

    setFormSuccess(
      'Tu solicitud ha sido validada y registrada correctamente. También puedes continuar la atención directa por WhatsApp.'
    );
    setSenderName('');
    setSenderEmail('');
    setSubject('');
    setMessage('');
    setOwnershipConfirmed(false);
  };

  const filteredTools = filterCatalogItems(catalogItems, 'tool', toolCategory, toolSearch);
  const filteredServices = filterCatalogItems(catalogItems, 'service', 'Todas', '');
  const filteredLicenses = filterCatalogItems(catalogItems, 'license', licenseCategory, '');
  const filteredTutorials = filterCatalogItems(
    catalogItems,
    'tutorial',
    tutorialCategory,
    tutorialSearch
  );

  // If user is viewing one of the 10 independent legal pages
  if (activeLegalPageId) {
    return (
      <>
        <LegalPagesView
          activePageId={activeLegalPageId}
          siteConfig={siteConfig}
          onSelectPage={(id) => {
            setActiveLegalPageId(id);
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
          onBackToMain={() => setActiveLegalPageId(null)}
          onUpdateSiteConfig={
            isAdminAccount
              ? async (cfg) => {
                  await handleSaveSiteConfig(cfg);
                }
              : undefined
          }
        />
        <CookieConsentSystem
          preferences={cookiePrefs}
          isSettingsModalOpen={isCookieModalOpen}
          onOpenSettings={() => setIsCookieModalOpen(true)}
          onCloseSettings={() => setIsCookieModalOpen(false)}
          onSavePreferences={handleSaveCookiePrefs}
          onOpenLegalPage={(id) => setActiveLegalPageId(id)}
        />
      </>
    );
  }

  return (
    <div className="min-h-screen bg-[#080914] text-white flex flex-col selection:bg-[#3535D9] selection:text-white">
      {/* HEADER: Top-left 3-Line Menu ("3 rayitas") + Brand + Account Access */}
      <header
        className={`fixed top-0 inset-x-0 z-40 transition-snappy ${
          isScrolled
            ? 'bg-[#080914]/92 backdrop-blur-md border-b border-white/10'
            : 'bg-transparent border-b border-transparent'
        }`}
      >
        <div className="max-w-7xl mx-auto flex items-center justify-between gap-2 sm:gap-4 px-3.5 sm:px-6 lg:px-8 h-16">
          {/* Left: Top-left 3-Line Menu ("3 rayitas") + Dominant Brand Lockup */}
          <div className="flex items-center gap-2.5 sm:gap-3 min-w-0 shrink">
            <button
              type="button"
              onClick={() => setDrawerOpen(!drawerOpen)}
              aria-label="Abrir menú de apartados (3 rayitas)"
              aria-expanded={drawerOpen}
              className="inline-flex items-center justify-center w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-white/5 hover:bg-[#3535D9] text-white border border-white/15 transition-snappy shrink-0 cursor-pointer"
            >
              {drawerOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>

            <button
              type="button"
              onClick={() => navigateToSection('inicio')}
              className="inline-flex items-center gap-2 sm:gap-2.5 text-left text-base sm:text-xl font-extrabold tracking-[-0.03em] text-white whitespace-nowrap min-w-0 cursor-pointer"
            >
              <ServisoftLogoMark size={34} />
              <span className="truncate">SERVISOFT GSM</span>
            </button>
          </div>

          {/* Right: Account Access (User Panel / Mis Pedidos / Admin) + WhatsApp Action */}
          <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
            {account || user ? (
              <div className="flex items-center gap-2">
                {isAdminAccount && (
                  <button
                    type="button"
                    onClick={() => setIsAdminOpen(true)}
                    className="hidden sm:inline-flex items-center gap-1.5 px-3 py-2 text-sm font-semibold text-white bg-[#3535D9]/25 hover:bg-[#3535D9] border border-[#3535D9]/60 rounded-xl transition-snappy whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Sliders className="w-4 h-4" />
                    <span>Panel Admin</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => navigateToSection('mis-pedidos')}
                  aria-label="Abrir panel del usuario y Mis Pedidos"
                  className={`inline-flex items-center gap-1.5 sm:gap-2 px-2.5 sm:px-3 py-2 text-sm font-medium border rounded-xl transition-snappy whitespace-nowrap shrink-0 cursor-pointer ${
                    activeSection === 'mis-pedidos'
                      ? 'bg-[#3535D9] border-[#3535D9] text-white'
                      : 'text-white bg-white/5 hover:bg-white/10 border-white/15'
                  }`}
                >
                  <UserIcon className="w-4 h-4 text-[#8F9BFF] shrink-0" />
                  <span className="max-w-[96px] sm:max-w-[140px] truncate">
                    {account?.username || user?.displayName || user?.email || 'Mis Pedidos'}
                  </span>
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setAuthModalMode('login');
                  setIsAuthModalOpen(true);
                }}
                aria-label="Iniciar sesión"
                className="inline-flex items-center gap-2 px-3 sm:px-3.5 py-2 text-sm font-medium text-white bg-white/5 hover:bg-white/12 border border-white/15 rounded-xl transition-snappy whitespace-nowrap shrink-0 cursor-pointer"
              >
                <UserIcon className="w-4 h-4 shrink-0" />
                <span className="hidden sm:inline">Iniciar sesión</span>
              </button>
            )}

            <a
              href={buildWhatsAppLink(
                siteConfig.whatsappNumber,
                'Hola Servisoft GSM, deseo consultar sobre herramientas, licencias y servicios técnicos.'
              )}
              target="_blank"
              rel="noopener noreferrer"
              aria-label="Contactar por WhatsApp"
              className="hidden sm:inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-[#3535D9] hover:bg-[#2929B8] rounded-xl transition-snappy whitespace-nowrap shrink-0"
            >
              <MessageCircle className="w-4 h-4" />
              <span className="hidden md:inline">WhatsApp</span>
            </a>
          </div>
        </div>
      </header>

      {/* IN-APP UPDATE NOTIFICATION (Shown ONLY inside installed apps when a newer version is published) */}
      {appRuntime.isInstalledApp && availableUpdate && !updateDismissed && (
        <div
          role="status"
          aria-live="polite"
          className="fixed top-16 inset-x-0 z-30 px-3.5 sm:px-6 lg:px-8 pt-2.5 pointer-events-none"
        >
          <div className="max-w-4xl mx-auto pointer-events-auto bg-[#14173A]/95 backdrop-blur-md border border-[#3535D9]/70 rounded-2xl px-4 py-3 shadow-2xl flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <RefreshCw className="w-4 h-4 text-[#8F9BFF] shrink-0" />
              <p className="text-sm text-white leading-snug">
                <strong className="font-semibold">
                  Nueva actualización disponible (v{availableUpdate.latestVersion})
                </strong>
                <span className="text-[#E5E7EB]/80">
                  {' '}
                  · Tienes v{appRuntime.installedVersion}. Actualiza la app para recibir las últimas mejoras.
                </span>
              </p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <a
                href={availableUpdate.downloadUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-sm font-semibold bg-[#3535D9] hover:bg-[#2929B8] text-white rounded-xl transition-snappy whitespace-nowrap"
              >
                <span>Actualizar ahora</span>
              </a>
              <button
                type="button"
                onClick={() => setUpdateDismissed(true)}
                aria-label="Ocultar aviso de actualización"
                className="p-1.5 text-[#E5E7EB]/70 hover:text-white rounded-lg transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* LEFT NAVIGATION DRAWER (Opened by top-left "3 rayitas" button on PC & Mobile) */}
      {drawerOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Menú lateral de apartados con iconos"
          className="fixed inset-0 z-50 flex"
        >
          <div
            className="fixed inset-0 bg-black/75 backdrop-blur-xs"
            onClick={() => setDrawerOpen(false)}
          />

          <aside className="relative z-10 w-80 max-w-[88vw] bg-[#0E1028] border-r border-white/12 h-full flex flex-col justify-between overflow-y-auto p-6 shadow-2xl">
            <div className="space-y-6">
              <div className="flex items-center justify-between gap-3 border-b border-white/10 pb-4">
                <div className="flex items-center gap-3">
                  <ServisoftLogoMark size={40} />
                  <div>
                    <div className="text-base font-extrabold text-white tracking-[-0.02em]">
                      SERVISOFT GSM
                    </div>
                    <div className="text-sm text-[#E5E7EB]/65 truncate max-w-[170px]">
                      {account?.username || user?.displayName || user?.email || 'Invitado'}
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setDrawerOpen(false)}
                  aria-label="Cerrar menú lateral"
                  className="p-2 text-[#E5E7EB]/75 hover:text-white rounded-lg transition-colors cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Clean Navigation Sections List (No Icons) */}
              <nav aria-label="Lista de apartados" className="space-y-1">
                {visibleSections.map((sec) => {
                  const active = activeSection === sec.id;
                  return (
                    <button
                      key={sec.id}
                      type="button"
                      data-nav-id={sec.id === 'orion-beta' ? 'beta' : sec.id}
                      onClick={() => navigateToSection(sec.id)}
                      className={`w-full text-left px-4 py-2.5 rounded-xl transition-snappy flex items-center justify-between cursor-pointer ${
                        active
                          ? 'bg-[#3535D9] text-white font-semibold'
                          : 'text-[#E5E7EB] hover:bg-white/6 hover:text-white font-medium'
                      }`}
                    >
                      <span className="text-sm">{sec.label}</span>
                    </button>
                  );
                })}
              </nav>

              {/* Secondary Utilities (Admin ONLY visible to ServisoftGSM) */}
              <div className="pt-4 border-t border-white/10 space-y-1">
                <button
                  type="button"
                  onClick={() => {
                    setDrawerOpen(false);
                    setIsHermesOpen(true);
                  }}
                  className="w-full text-left px-4 py-2.5 rounded-xl text-sm font-medium text-[#E5E7EB] hover:bg-white/6 hover:text-white transition-snappy cursor-pointer"
                >
                  Asistente Hermes GSM
                </button>

                {isAdminAccount && (
                  <button
                    type="button"
                    onClick={() => {
                      setDrawerOpen(false);
                      setIsAdminOpen(true);
                    }}
                    className="w-full text-left px-4 py-2.5 rounded-xl text-sm font-semibold text-[#9BA7FF] hover:bg-[#3535D9]/20 hover:text-white transition-snappy cursor-pointer"
                  >
                    Panel Admin (ServisoftGSM)
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => {
                    setDrawerOpen(false);
                    setActiveLegalPageId('orion-eula');
                  }}
                  className="w-full text-left px-4 py-2.5 rounded-xl text-sm font-medium text-[#E5E7EB] hover:bg-white/6 hover:text-white transition-snappy cursor-pointer"
                >
                  Documentos legales
                </button>
              </div>
            </div>

            <div className="pt-4 border-t border-white/10 space-y-2">
              {account || user ? (
                <button
                  type="button"
                  onClick={() => {
                    handleAccountLogout();
                    if (user) {
                      void handleGoogleSignOut();
                    }
                    setDrawerOpen(false);
                  }}
                  className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium text-[#E5E7EB] bg-[#080914] hover:bg-white/10 border border-white/15 rounded-xl transition-snappy cursor-pointer"
                >
                  <LogOut className="w-4 h-4" />
                  <span className="truncate">
                    Cerrar sesión ({account?.username || user?.displayName || user?.email})
                  </span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setDrawerOpen(false);
                    setAuthModalMode('login');
                    setIsAuthModalOpen(true);
                  }}
                  className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-[#3535D9] hover:bg-[#2929B8] rounded-xl transition-snappy cursor-pointer"
                >
                  <UserIcon className="w-4 h-4" />
                  <span>Iniciar sesión o crear cuenta</span>
                </button>
              )}
            </div>
          </aside>
        </div>
      )}

      {/* MAIN VIEW AREA: Renders ONLY the active "Apartado" */}
      <main className="flex-1">
        {/* APARTADO 1: INICIO (Monumental Non-Split Hero + Wide Visual Stage + Apartados + Ventajas) */}
        {activeSection === 'inicio' && (
          <>
            <section id="inicio" className="hero-atmosphere pt-28 pb-16 lg:pt-36 lg:pb-24">
              <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-12 lg:space-y-16">
                {/* Monumental Centered Architectural Headline */}
                <div className="max-w-4xl mx-auto text-center space-y-6">
                  <h1
                    className="font-extrabold tracking-[-0.04em] text-white"
                    style={{ fontSize: 'clamp(3.15rem, 7.2vw, 6.25rem)', lineHeight: 0.96 }}
                  >
                    SERVISOFT GSM
                  </h1>

                  <p className="text-base sm:text-lg text-[#E5E7EB]/85 max-w-2xl mx-auto leading-relaxed">
                    Remotos, desbloqueo de red iPhone por operadoras extranjeras, venta de licencias
                    y créditos, y asesorías técnicas GSM 1 a 1.
                  </p>

                  <div className="pt-2 flex flex-wrap items-center justify-center gap-3">
                    <button
                      type="button"
                      onClick={() => navigateToSection('servicios')}
                      className="inline-flex items-center gap-2.5 px-7 py-3.5 text-base font-semibold text-white bg-[#3535D9] hover:bg-[#2929B8] rounded-xl transition-snappy shadow-xl cursor-pointer"
                    >
                      <span>Ver servicios y asesorías</span>
                      <ArrowRight className="w-5 h-5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => navigateToSection('licencias')}
                      className="inline-flex items-center gap-2 px-6 py-3.5 text-base font-semibold text-white bg-[#0E1028] hover:bg-[#171A3D] border border-white/15 rounded-xl transition-snappy cursor-pointer"
                    >
                      <span>Licencias y créditos</span>
                    </button>
                  </div>
                </div>

                {/* Wide Full-Width Workstation Stage (Visible Above the Fold) */}
                <div className="relative rounded-2xl overflow-hidden border border-white/12 bg-[#0E1028] w-full flex flex-col sm:aspect-[16/9] sm:max-h-[540px] sm:justify-end">
                  <div className="relative aspect-[16/10] sm:aspect-auto sm:absolute sm:inset-0 w-full h-full">
                    {!heroImgFailed ? (
                      <img
                        src={siteMedia.hero.imageData}
                        alt={siteMedia.hero.altText}
                        referrerPolicy="no-referrer"
                        onError={() => setHeroImgFailed(true)}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <div className="w-full h-full bg-gradient-to-br from-[#3535D9]/30 via-[#10102D] to-[#080914] flex items-center justify-center p-10">
                        <ServisoftLogoMark size={120} />
                      </div>
                    )}
                  </div>
                  <div className="relative z-10 bg-[#0E1028] border-t border-white/10 sm:border-t-0 sm:bg-transparent sm:bg-gradient-to-t sm:from-[#080914] sm:via-[#080914]/75 sm:to-transparent p-5 sm:p-10 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
                    <p className="text-sm sm:text-lg font-semibold text-white max-w-2xl leading-relaxed">
                      Licencias UnlockTool, TSM, Knox Wizard, Shell y Fenix, desbloqueo iPhone
                      (T-Mobile/Sprint, AT&T, Freedom, Verizon, Claro Latam) y asesorías 1 a 1.
                    </p>
                    <button
                      type="button"
                      onClick={() => setIsHermesOpen(true)}
                      className="inline-flex items-center gap-2 text-sm font-semibold text-[#9BA7FF] sm:text-white hover:text-[#9BA7FF] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <Bot className="w-4 h-4 text-[#8F9BFF]" />
                      <span>Consultar a Hermes GSM</span>
                    </button>
                  </div>
                </div>

                {/* Live Editable Delivery Estimates + Quick Order Reference Lookup */}
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
                  <div className="lg:col-span-7 bg-[#0E1028] border border-white/12 rounded-2xl p-6 space-y-4 flex flex-col justify-between">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2 text-sm font-bold text-white">
                        <Clock className="w-4 h-4 text-[#8F9BFF]" />
                        <span>Tiempos estimados de entrega</span>
                      </div>
                      {isAdminAccount && (
                        <button
                          type="button"
                          onClick={() => {
                            setAdminInitialTab('company');
                            setIsAdminOpen(true);
                          }}
                          className="text-xs font-semibold text-[#9BA7FF] hover:text-white underline cursor-pointer"
                        >
                          Editar tiempos en Panel Admin
                        </button>
                      )}
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
                      <div className="p-3.5 rounded-xl bg-[#080914] border border-white/10 space-y-1">
                        <div className="text-xs text-[#9BA7FF] font-medium">
                          Licencias digitales y créditos
                        </div>
                        <div className="font-semibold text-white">
                          {siteConfig.deliveryEstimates?.licenses ||
                            DEFAULT_DELIVERY_ESTIMATES.licenses}
                        </div>
                      </div>
                      <div className="p-3.5 rounded-xl bg-[#080914] border border-white/10 space-y-1">
                        <div className="text-xs text-[#9BA7FF] font-medium">
                          Servicios remotos y asesorías 1 a 1
                        </div>
                        <div className="font-semibold text-white">
                          {siteConfig.deliveryEstimates?.remoteServices ||
                            DEFAULT_DELIVERY_ESTIMATES.remoteServices}
                        </div>
                      </div>
                      <div className="p-3.5 rounded-xl bg-[#080914] border border-white/10 space-y-1">
                        <div className="text-xs text-[#9BA7FF] font-medium">
                          Desbloqueo de red por operadora
                        </div>
                        <div className="font-semibold text-white">
                          {siteConfig.deliveryEstimates?.carrierUnlocks ||
                            DEFAULT_DELIVERY_ESTIMATES.carrierUnlocks}
                        </div>
                      </div>
                      <div className="p-3.5 rounded-xl bg-[#080914] border border-white/10 space-y-1">
                        <div className="text-xs text-[#9BA7FF] font-medium">
                          Herramientas y guías técnicas
                        </div>
                        <div className="font-semibold text-white">
                          {siteConfig.deliveryEstimates?.toolsAndGuides ||
                            DEFAULT_DELIVERY_ESTIMATES.toolsAndGuides}
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Quick Order Tracker by Reference Code (SG-2026-...) */}
                  <div className="lg:col-span-5 bg-[#0E1028] border border-white/12 rounded-2xl p-6 space-y-4 flex flex-col justify-between">
                    <div className="space-y-1.5">
                      <div className="flex items-center gap-2 text-sm font-bold text-white">
                        <Search className="w-4 h-4 text-[#8F9BFF]" />
                        <span>Consulta rápida de pedido</span>
                      </div>
                      <p className="text-xs text-[#E5E7EB]/75 leading-relaxed">
                        Ingresa tu código de referencia (ej.{' '}
                        <span className="font-mono text-white">SG-2026-AB12CD</span>) para ver el
                        estado y tiempo estimado sin necesidad de iniciar sesión.
                      </p>
                    </div>

                    <form onSubmit={handleQuickOrderLookup} className="space-y-3">
                      <div className="flex items-center gap-2">
                        <input
                          type="text"
                          value={lookupRefInput}
                          onChange={(e) => setLookupRefInput(e.target.value.toUpperCase())}
                          placeholder="Código SG-2026-..."
                          aria-label="Código de referencia del pedido"
                          className="flex-1 px-3.5 py-2.5 text-sm font-mono bg-[#080914] border border-white/15 focus:border-[#3535D9] rounded-xl text-white placeholder:text-[#E5E7EB]/40 outline-none"
                        />
                        <button
                          type="submit"
                          disabled={lookupLoading}
                          className="px-4 py-2.5 text-sm font-semibold text-white bg-[#3535D9] hover:bg-[#2929B8] disabled:opacity-60 rounded-xl transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                        >
                          {lookupLoading ? 'Buscando...' : 'Consultar'}
                        </button>
                      </div>

                      {lookupError && (
                        <p className="text-xs text-red-300 bg-red-950/50 border border-red-500/35 rounded-lg p-2.5">
                          {lookupError}
                        </p>
                      )}

                      {lookupResult && (
                        <div className="p-3.5 rounded-xl bg-[#080914] border border-white/12 space-y-1.5 text-xs">
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-mono font-bold text-white">
                              {lookupResult.reference}
                            </span>
                            <span
                              className={`font-semibold ${
                                getOrderStatusMeta(lookupResult.status).toneClass
                              }`}
                            >
                              {getOrderStatusMeta(lookupResult.status).label}
                            </span>
                          </div>
                          <div className="text-sm font-semibold text-white">
                            {lookupResult.itemTitle}
                          </div>
                          <div className="text-[#9BA7FF]">
                            Entrega estimada:{' '}
                            <strong className="text-white">
                              {resolveEstimatedDeliveryTime(
                                siteConfig,
                                lookupResult.itemType,
                                lookupResult.itemTitle
                              )}
                            </strong>
                          </div>
                        </div>
                      )}
                    </form>
                  </div>
                </div>
              </div>
            </section>

            {/* Modular Apartados Directory (Clean Hairline Architecture) */}
            <section className="py-16 lg:py-24 border-t border-white/10 bg-[#080914]">
              <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
                <div className="max-w-2xl space-y-3">
                  <h2 className="text-2xl sm:text-3xl font-bold text-white tracking-[-0.025em]">
                    Explora cada apartado de la plataforma
                  </h2>
                  <p className="text-base text-[#E5E7EB]/80">
                    {appRuntime.isInstalledApp
                      ? 'Accede directamente al catálogo de herramientas, servicios autorizados, licencias y tutoriales sin salir de la aplicación.'
                      : 'Accede directamente al catálogo de herramientas, servicios autorizados, licencias o descargas v1.0.0 sin salir de la aplicación.'}
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-px bg-white/10 rounded-2xl overflow-hidden border border-white/10">
                  {visibleSections.filter((s) => s.id !== 'inicio').map((sec) => {
                    const SecIcon = sec.icon;
                    return (
                      <button
                        key={sec.id}
                        type="button"
                        onClick={() => navigateToSection(sec.id)}
                        className="text-left p-7 bg-[#0B0D20] hover:bg-[#10102D] transition-snappy flex flex-col justify-between space-y-6 cursor-pointer group"
                      >
                        <div className="space-y-3">
                          <SecIcon className="w-5 h-5 text-[#7C8CFF]" />
                          <h3 className="text-base font-bold text-white">{sec.label}</h3>
                          <p className="text-sm text-[#E5E7EB]/75 leading-relaxed">
                            {sec.description}
                          </p>
                        </div>

                        <div className="inline-flex items-center gap-1.5 text-sm font-medium text-[#8F9BFF] group-hover:text-white transition-colors">
                          <span>Abrir apartado</span>
                          <ArrowRight className="w-4 h-4" />
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            </section>

            {/* Ventajas & Asymmetric Visual Showcase */}
            <section className="py-16 lg:py-24 border-t border-white/10 bg-[#0A0C1D]">
              <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-14">
                <div className="max-w-2xl space-y-3">
                  <h2 className="text-2xl sm:text-3xl font-bold text-white tracking-[-0.025em]">
                    Precisión técnica y respaldo legal en cada intervención
                  </h2>
                  <p className="text-base text-[#E5E7EB]/80">
                    Diseñamos Servisoft GSM para responder con velocidad, transparencia y soporte
                    real a los técnicos de telefonía móvil.
                  </p>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8">
                  {ADVANTAGES_LIST.map((adv) => {
                    const AdvIcon = adv.icon;
                    return (
                      <div key={adv.id} className="space-y-3 pt-5 border-t border-white/12">
                        <AdvIcon className="w-5 h-5 text-[#7C8CFF]" />
                        <h3 className="text-base font-bold text-white">{adv.title}</h3>
                        <p className="text-sm text-[#E5E7EB]/75 leading-relaxed">
                          {adv.description}
                        </p>
                      </div>
                    );
                  })}
                </div>

                {/* Asymmetric Media Showcase */}
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
                  <div className="lg:col-span-7 relative rounded-2xl overflow-hidden border border-white/10 bg-[#0E1028] min-h-[280px] flex flex-col justify-end">
                    {!diagImgFailed ? (
                      <img
                        src={siteMedia.diag.imageData}
                        alt={siteMedia.diag.altText}
                        referrerPolicy="no-referrer"
                        onError={() => setDiagImgFailed(true)}
                        className="absolute inset-0 w-full h-full object-cover"
                      />
                    ) : (
                      <div className="absolute inset-0 bg-gradient-to-r from-[#10102D] to-[#3535D9]/20" />
                    )}
                    <div className="relative z-10 bg-gradient-to-t from-[#080914] via-[#080914]/75 to-transparent p-7 space-y-1">
                      <h3 className="text-base font-bold text-white">
                        Diagnóstico lógico y recuperación de sistemas móviles
                      </h3>
                      <p className="text-sm text-[#E5E7EB]/75">
                        Protocolos JTAG, SWD y restauración de firmware firmado.
                      </p>
                    </div>
                  </div>

                  <div className="lg:col-span-5 relative rounded-2xl overflow-hidden border border-white/10 bg-[#0E1028] min-h-[280px] flex flex-col justify-end">
                    {!licImgFailed ? (
                      <img
                        src={siteMedia.license.imageData}
                        alt={siteMedia.license.altText}
                        referrerPolicy="no-referrer"
                        onError={() => setLicImgFailed(true)}
                        className="absolute inset-0 w-full h-full object-cover"
                      />
                    ) : (
                      <div className="absolute inset-0 bg-gradient-to-r from-[#10102D] to-[#2929B8]/20" />
                    )}
                    <div className="relative z-10 bg-gradient-to-t from-[#080914] via-[#080914]/75 to-transparent p-7 space-y-1">
                      <h3 className="text-base font-bold text-white">
                        Licencias originales, renovaciones y créditos
                      </h3>
                      <p className="text-sm text-[#E5E7EB]/75">
                        Activaciones verificadas para cajas, dongles y servidores.
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            </section>
          </>
        )}

        {/* APARTADO 2: HERRAMIENTAS */}
        {activeSection === 'herramientas' && (
          <section id="herramientas" className="pt-24 pb-16 lg:pt-28 lg:pb-24 bg-[#080914]">
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
              <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
                <div className="space-y-3 max-w-2xl">
                  <h1 className="text-3xl sm:text-4xl font-extrabold text-white tracking-[-0.03em]">
                    Herramientas GSM y software técnico
                  </h1>
                  <p className="text-base text-[#E5E7EB]/80">
                    Explora nuestras soluciones organizadas por especialidad técnica y consulta
                    detalles o licencias directamente.
                  </p>
                </div>

                <div className="w-full lg:w-80">
                  <label htmlFor="tool-search-input" className="sr-only">
                    Buscar herramienta por nombre o función
                  </label>
                  <div className="relative">
                    <Search className="w-4 h-4 text-[#E5E7EB]/60 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      id="tool-search-input"
                      type="search"
                      value={toolSearch}
                      onChange={(e) => setToolSearch(e.target.value)}
                      placeholder="Buscar herramienta, NAND, FRP, firmware..."
                      className="w-full pl-10 pr-4 py-2.5 text-sm bg-[#0E1028] border border-white/15 focus:border-[#3535D9] rounded-xl text-white placeholder:text-[#E5E7EB]/50 outline-none transition-colors"
                    />
                  </div>
                </div>
              </div>

              <div
                role="tablist"
                aria-label="Filtrar herramientas por categoría"
                className="flex items-center gap-1 p-1.5 bg-[#0E1028] border border-white/10 rounded-xl overflow-x-auto"
              >
                {TOOL_CATEGORIES.map((cat) => {
                  const active = toolCategory === cat;
                  return (
                    <button
                      key={cat}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      aria-label={cat === 'Todas' ? 'Todas las herramientas' : cat}
                      onClick={() => setToolCategory(cat)}
                      className={`px-3.5 py-2 text-sm font-medium rounded-lg transition-snappy whitespace-nowrap shrink-0 cursor-pointer ${
                        active
                          ? 'bg-[#3535D9] text-white'
                          : 'text-[#E5E7EB]/80 hover:text-white hover:bg-white/5'
                      }`}
                    >
                      {cat === 'Todas' ? 'Todas las herramientas' : cat}
                    </button>
                  );
                })}
              </div>

              {filteredTools.length === 0 ? (
                <div className="p-10 rounded-2xl bg-[#0E1028] border border-white/10 text-center space-y-4">
                  <p className="text-base font-semibold text-white">
                    No se encontraron herramientas con ese criterio de búsqueda.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setToolCategory('Todas');
                      setToolSearch('');
                    }}
                    className="px-5 py-2.5 text-sm font-semibold bg-[#3535D9] hover:bg-[#2929B8] text-white rounded-xl transition-snappy cursor-pointer"
                  >
                    Restablecer filtros
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                  {filteredTools.map((tool) => {
                    const IconComponent = getToolIcon(tool.category);
                    return (
                      <article
                        key={tool.id}
                        className="bg-[#0E1028] border border-white/10 hover:border-[#3535D9]/60 rounded-2xl p-6 flex flex-col justify-between space-y-6 transition-snappy"
                      >
                        <div className="space-y-4">
                          <div className="flex items-center justify-between gap-3">
                            <IconComponent className="w-5 h-5 text-[#7C8CFF]" />
                            <span className="text-sm text-[#E5E7EB]/65 text-right">
                              {tool.category}
                            </span>
                          </div>

                          <h2 className="text-base font-bold text-white">{tool.title}</h2>
                          <p className="text-sm text-[#E5E7EB]/80 leading-relaxed">
                            {tool.description}
                          </p>

                          <ul className="pt-3 border-t border-white/10 space-y-1.5 text-sm text-[#E5E7EB]/75 list-disc list-inside">
                            {tool.features.map((feat) => (
                              <li key={feat}>{feat}</li>
                            ))}
                          </ul>
                        </div>

                        <div className="pt-4 border-t border-white/10 space-y-4">
                          <div className="flex items-center justify-between text-sm text-[#E5E7EB]/75 tabular-nums">
                            <span>{tool.durationLabel}</span>
                            <span className="text-white font-semibold">{tool.priceLabel}</span>
                          </div>

                          <div className="flex items-center justify-between gap-3">
                            <button
                              type="button"
                              onClick={() => setSelectedDetailItem(tool)}
                              className="text-sm font-medium text-[#E5E7EB] hover:text-white underline cursor-pointer"
                            >
                              Ver detalles
                            </button>

                            {tool.ctaMode === 'license' ? (
                              <button
                                type="button"
                                onClick={() => setOrderItem(tool)}
                                className="px-4 py-2 text-sm font-semibold text-white bg-[#3535D9] hover:bg-[#2929B8] rounded-xl transition-snappy whitespace-nowrap shrink-0 cursor-pointer"
                              >
                                Comprar licencia
                              </button>
                            ) : (
                              <button
                                type="button"
                                onClick={() => setOrderItem(tool)}
                                className="px-4 py-2 text-sm font-semibold text-white bg-[#3535D9] hover:bg-[#2929B8] rounded-xl transition-snappy whitespace-nowrap shrink-0 cursor-pointer"
                              >
                                Adquirir servicio
                              </button>
                            )}
                          </div>
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}
            </div>
          </section>
        )}

        {/* APARTADO 3: SERVICIOS */}
        {activeSection === 'servicios' && (
          <section id="servicios" className="pt-24 pb-16 lg:pt-28 lg:pb-24 bg-[#080914]">
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
              <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
                <div className="space-y-3 max-w-2xl">
                  <h1 className="text-3xl sm:text-4xl font-extrabold text-white tracking-[-0.03em]">
                    Servicios GSM, desbloqueo iPhone y asesorías técnicas
                  </h1>
                  <p className="text-base text-[#E5E7EB]/80">
                    Remotos, desbloqueo de red iPhone por operadoras extranjeras, liberación
                    autorizada, asesorías técnicas 1 a 1 y soporte de laboratorio.
                  </p>
                </div>

                <div className="max-w-md text-sm text-[#E5E7EB]/80 border-t lg:border-t-0 lg:border-l border-white/15 pt-4 lg:pt-0 lg:pl-6 space-y-1">
                  <div className="flex items-center gap-2 text-white font-semibold">
                    <ShieldCheck className="w-4 h-4 text-[#7C8CFF] shrink-0" />
                    <span>Verificación obligatoria de titularidad</span>
                  </div>
                  <p className="leading-relaxed">
                    Todos los servicios se realizan únicamente sobre dispositivos cuya propiedad o
                    autorización legítima pueda verificarse.
                  </p>
                </div>
              </div>

              {/* Destacados oficiales: Desbloqueo iPhone Extranjeras + Remotos y Asesorías 1 a 1 */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <div className="bg-[#0E1028] border border-white/12 rounded-2xl p-6 space-y-4">
                  <div className="space-y-1">
                    <h2 className="text-lg font-bold text-white">
                      ¡Desbloqueo de Red iPhone por Operadoras Extranjeras!
                    </h2>
                    <p className="text-sm text-[#E5E7EB]/75">
                      Libera tu iPhone para usarlo en cualquier compañía del mundo: T-Mobile /
                      Sprint · AT&T · Freedom Mobile · Verizon · Claro Latam.
                    </p>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-3 border-t border-white/10 text-sm">
                    <div className="text-[#E5E7EB]/90">
                      <span className="block font-semibold text-white">Úsalo con tu SIM local</span>
                      <span className="text-[#E5E7EB]/65">Señal en cualquier país</span>
                    </div>
                    <div className="text-[#E5E7EB]/90">
                      <span className="block font-semibold text-white">Mayor valor de reventa</span>
                      <span className="text-[#E5E7EB]/65">Equipo libre de fábrica</span>
                    </div>
                    <div className="text-[#E5E7EB]/90">
                      <span className="block font-semibold text-white">Funcionalidad total</span>
                      <span className="text-[#E5E7EB]/65">Datos, llamadas y updates</span>
                    </div>
                  </div>
                </div>

                <div className="bg-[#0E1028] border border-white/12 rounded-2xl p-6 flex flex-col justify-between space-y-4">
                  <div className="space-y-2">
                    <h2 className="text-lg font-bold text-white">
                      Asesorías Técnicas GSM 1 a 1 y Servicios Remotos
                    </h2>
                    <p className="text-sm text-[#E5E7EB]/75 leading-relaxed">
                      Acompañamiento personalizado en vivo para técnicos y talleres: qué licencia o
                      herramienta conviene adquirir, instalación de controladores USB, diagnóstico
                      de fallos y atención remota segura.
                    </p>
                  </div>
                  <div className="pt-3 border-t border-white/10 flex flex-wrap items-center justify-between gap-3">
                    <span className="text-sm text-[#E5E7EB]/80">
                      Entrega de seguimiento por WhatsApp y correo
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        const advisory = filteredServices.find(
                          (s) => s.id === 'srv-asesorias-tecnicas'
                        );
                        if (advisory) setOrderItem(advisory);
                      }}
                      className="px-4 py-2 text-sm font-semibold text-white bg-[#3535D9] hover:bg-[#2929B8] rounded-xl transition-snappy whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      Solicitar asesoría
                    </button>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {filteredServices.map((srv) => (
                  <article
                    key={srv.id}
                    className="bg-[#0E1028] border border-white/10 hover:border-[#3535D9]/60 rounded-2xl p-6 flex flex-col justify-between space-y-6 transition-snappy"
                  >
                    <div className="space-y-3">
                      <div className="text-sm text-[#E5E7EB]/65">{srv.category}</div>
                      <h2 className="text-base font-bold text-white">{srv.title}</h2>
                      <p className="text-sm text-[#E5E7EB]/80 leading-relaxed">
                        {srv.description}
                      </p>
                      {srv.features && srv.features.length > 0 && (
                        <ul className="pt-3 border-t border-white/10 space-y-1.5 text-sm text-[#E5E7EB]/75 list-disc list-inside">
                          {srv.features.map((feat) => (
                            <li key={feat}>{feat}</li>
                          ))}
                        </ul>
                      )}
                    </div>

                    <div className="pt-4 border-t border-white/10 space-y-4">
                      <div className="flex items-center justify-between text-sm text-[#E5E7EB]/75 tabular-nums">
                        <span>{srv.durationLabel}</span>
                        <span className="text-white font-semibold">{srv.priceLabel}</span>
                      </div>

                      <button
                        type="button"
                        onClick={() => setOrderItem(srv)}
                        className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-[#3535D9] hover:bg-[#2929B8] rounded-xl transition-snappy whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        <span>Adquirir servicio</span>
                      </button>
                    </div>
                  </article>
                ))}
              </div>
            </div>
          </section>
        )}

        {/* APARTADO 4: LICENCIAS */}
        {activeSection === 'licencias' && (
          <section id="licencias" className="pt-24 pb-16 lg:pt-28 lg:pb-24 bg-[#080914]">
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
              <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
                <div className="space-y-3 max-w-2xl">
                  <h1 className="text-3xl sm:text-4xl font-extrabold text-white tracking-[-0.03em]">
                    Venta de licencias y recarga de créditos
                  </h1>
                  <p className="text-base text-[#E5E7EB]/80">
                    Para las mejores herramientas de servicio técnico y desbloqueo: UnlockTool, TSM
                    Tool, Knox Wizard Tool, Shell Tool, Fenix Tool y muchas más.
                  </p>
                </div>

                {isAdminAccount && (
                  <button
                    type="button"
                    onClick={() => setIsAdminOpen(true)}
                    className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-[#0E1028] hover:bg-[#3535D9] border border-white/15 rounded-xl transition-snappy whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Sliders className="w-4 h-4 text-[#8F9BFF]" />
                    <span>Gestionar precios en Panel Admin</span>
                  </button>
                )}
              </div>

              <div className="grid grid-cols-2 lg:grid-cols-4 gap-px bg-white/10 rounded-xl overflow-hidden border border-white/10 text-sm">
                <div className="bg-[#0E1028] p-4 font-semibold text-white">Entrega inmediata</div>
                <div className="bg-[#0E1028] p-4 font-semibold text-white">Soporte técnico</div>
                <div className="bg-[#0E1028] p-4 font-semibold text-white">
                  Precios competitivos
                </div>
                <div className="bg-[#0E1028] p-4 font-semibold text-white">
                  Métodos de pago seguros
                </div>
              </div>

              <div
                role="tablist"
                aria-label="Filtrar licencias por tipo"
                className="flex items-center gap-1 p-1.5 bg-[#0E1028] border border-white/10 rounded-xl overflow-x-auto"
              >
                {LICENSE_CATEGORIES.map((cat) => {
                  const active = licenseCategory === cat;
                  return (
                    <button
                      key={cat}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      aria-label={cat === 'Todas' ? 'Todas las licencias' : cat}
                      onClick={() => setLicenseCategory(cat)}
                      className={`px-3.5 py-2 text-sm font-medium rounded-lg transition-snappy whitespace-nowrap shrink-0 cursor-pointer ${
                        active
                          ? 'bg-[#3535D9] text-white'
                          : 'text-[#E5E7EB]/80 hover:text-white hover:bg-white/5'
                      }`}
                    >
                      {cat === 'Todas' ? 'Todas las licencias' : cat}
                    </button>
                  );
                })}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {filteredLicenses.map((lic) => (
                  <article
                    key={lic.id}
                    className="bg-[#0E1028] border border-white/10 hover:border-[#3535D9]/60 rounded-2xl p-6 flex flex-col justify-between space-y-6 transition-snappy"
                  >
                    <div className="space-y-3">
                      <div className="text-sm text-[#E5E7EB]/65">
                        <span>{lic.category}</span>
                        <span aria-hidden="true"> · </span>
                        <span>
                          {lic.availability === 'available'
                            ? 'Disponible'
                            : lic.availability === 'consultation'
                            ? 'Bajo consulta'
                            : 'En mantenimiento'}
                        </span>
                      </div>

                      <h2 className="text-base font-bold text-white">{lic.title}</h2>
                      <p className="text-sm text-[#E5E7EB]/80 leading-relaxed">
                        {lic.description}
                      </p>
                      {lic.features && lic.features.length > 0 && (
                        <ul className="pt-3 border-t border-white/10 space-y-1.5 text-sm text-[#E5E7EB]/75 list-disc list-inside">
                          {lic.features.map((feat) => (
                            <li key={feat}>{feat}</li>
                          ))}
                        </ul>
                      )}
                    </div>

                    <div className="pt-4 border-t border-white/10 space-y-4">
                      <div className="flex items-center justify-between text-sm tabular-nums">
                        <span className="text-[#E5E7EB]/70">{lic.durationLabel}</span>
                        <strong className="text-white font-semibold">{lic.priceLabel}</strong>
                      </div>

                      <button
                        type="button"
                        onClick={() => setOrderItem(lic)}
                        className="w-full px-4 py-2.5 text-sm font-semibold text-white bg-[#3535D9] hover:bg-[#2929B8] rounded-xl transition-snappy whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        Comprar o solicitar
                      </button>
                    </div>
                  </article>
                ))}
              </div>
            </div>
          </section>
        )}

        {/* APARTADO 5: TUTORIALES */}
        {activeSection === 'tutoriales' && (
          <section id="tutoriales" className="pt-24 pb-16 lg:pt-28 lg:pb-24 bg-[#080914]">
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
              <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
                <div className="space-y-3 max-w-2xl">
                  <h1 className="text-3xl sm:text-4xl font-extrabold text-white tracking-[-0.03em]">
                    Tutoriales y recursos para técnicos GSM
                  </h1>
                  <p className="text-base text-[#E5E7EB]/80">
                    Consulta procedimientos de instalación de herramientas, configuración de
                    drivers, diagnóstico de errores y notas de actualización.
                  </p>
                </div>

                <div className="w-full lg:w-80">
                  <label htmlFor="tutorial-search-input" className="sr-only">
                    Buscar tutorial o guía técnica
                  </label>
                  <div className="relative">
                    <Search className="w-4 h-4 text-[#E5E7EB]/60 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      id="tutorial-search-input"
                      type="search"
                      value={tutorialSearch}
                      onChange={(e) => setTutorialSearch(e.target.value)}
                      placeholder="Buscar guía, USB, NVRAM, particiones..."
                      className="w-full pl-10 pr-4 py-2.5 text-sm bg-[#0E1028] border border-white/15 focus:border-[#3535D9] rounded-xl text-white placeholder:text-[#E5E7EB]/50 outline-none transition-colors"
                    />
                  </div>
                </div>
              </div>

              <div
                role="tablist"
                aria-label="Filtrar tutoriales por categoría"
                className="flex flex-wrap items-center gap-1 p-1.5 bg-[#0E1028] border border-white/10 rounded-xl"
              >
                {TUTORIAL_CATEGORIES.map((cat) => {
                  const active = tutorialCategory === cat;
                  return (
                    <button
                      key={cat}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => setTutorialCategory(cat)}
                      className={`px-3.5 py-2 text-sm font-medium rounded-lg transition-snappy whitespace-nowrap shrink-0 cursor-pointer ${
                        active
                          ? 'bg-[#3535D9] text-white'
                          : 'text-[#E5E7EB]/80 hover:text-white hover:bg-white/5'
                      }`}
                    >
                      {cat}
                    </button>
                  );
                })}
              </div>

              {filteredTutorials.length === 0 ? (
                <div className="p-10 rounded-2xl bg-[#0E1028] border border-white/10 text-center space-y-4">
                  <p className="text-base font-semibold text-white">
                    No se encontraron tutoriales para esta búsqueda.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setTutorialCategory('Todos');
                      setTutorialSearch('');
                    }}
                    className="px-5 py-2.5 text-sm font-semibold bg-[#3535D9] hover:bg-[#2929B8] text-white rounded-xl transition-snappy cursor-pointer"
                  >
                    Mostrar todos los recursos
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                  {filteredTutorials.map((tut) => (
                    <article
                      key={tut.id}
                      className="bg-[#0E1028] border border-white/10 hover:border-[#3535D9]/60 rounded-2xl p-6 flex flex-col justify-between space-y-6 transition-snappy"
                    >
                      <div className="space-y-3">
                        <div className="flex items-center justify-between text-sm text-[#E5E7EB]/65">
                          <span>{tut.category}</span>
                          <span>{tut.durationLabel}</span>
                        </div>

                        <h2 className="text-base font-bold text-white">{tut.title}</h2>
                        <p className="text-sm text-[#E5E7EB]/80 leading-relaxed">
                          {tut.description}
                        </p>

                        <p className="text-sm text-[#E5E7EB]/65 pt-1">
                          {tut.features.join(' · ')}
                        </p>
                      </div>

                      <div className="pt-4 border-t border-white/10">
                        <button
                          type="button"
                          onClick={() => setSelectedDetailItem(tut)}
                          className="inline-flex items-center gap-2 text-sm font-semibold text-[#8F9BFF] hover:text-white transition-colors cursor-pointer"
                        >
                          <BookOpen className="w-4 h-4" />
                          <span>Abrir guía técnica completa</span>
                        </button>
                      </div>
                    </article>
                  ))}
                </div>
              )}
            </div>
          </section>
        )}

        {/* APARTADO 6: DESCARGAR APP (Visible solo en navegador web, oculto en apps instaladas) */}
        {activeSection === 'orion-beta' && !appRuntime.isInstalledApp && (
          <OrionStoreBetaView
            onOpenLegalPage={(pageId) => {
              setActiveLegalPageId(pageId);
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
          />
        )}

        {/* APARTADO 7: PREGUNTAS FRECUENTES (FAQ) */}
        {activeSection === 'faq' && (
          <section id="faq" className="pt-24 pb-16 lg:pt-28 lg:pb-24 bg-[#080914]">
            <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
              <div className="space-y-3">
                <h1 className="text-3xl sm:text-4xl font-extrabold text-white tracking-[-0.03em]">
                  Preguntas frecuentes
                </h1>
                <p className="text-base text-[#E5E7EB]/80">
                  {appRuntime.isInstalledApp
                    ? 'Resolvemos las dudas habituales sobre adquisición de licencias, requisitos de liberación y canales de soporte.'
                    : 'Resolvemos las dudas habituales sobre adquisición de licencias, descargas v1.0.0, requisitos de liberación y canales de soporte.'}
                </p>
              </div>

              <div className="divide-y divide-white/10 border-t border-b border-white/10">
                {visibleFaqItems.map((item) => {
                  const isOpen = openFaqId === item.id;
                  return (
                    <div key={item.id}>
                      <button
                        type="button"
                        onClick={() => setOpenFaqId(isOpen ? '' : item.id)}
                        aria-expanded={isOpen}
                        className="w-full py-5 text-left flex items-center justify-between gap-4 hover:text-[#9BA7FF] transition-colors cursor-pointer"
                      >
                        <span className="text-base font-semibold text-white">{item.question}</span>
                        <ChevronDown
                          className={`w-5 h-5 text-[#7C8CFF] shrink-0 transition-transform duration-200 ${
                            isOpen ? 'rotate-180' : ''
                          }`}
                        />
                      </button>
                      {isOpen && (
                        <div className="pb-5 text-base text-[#E5E7EB]/80 leading-relaxed max-w-3xl">
                          {item.answer}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          </section>
        )}

        {/* APARTADO 8: CONTACTO Y SOPORTE */}
        {activeSection === 'contacto' && (
          <section id="contacto" className="pt-24 pb-16 lg:pt-28 lg:pb-24 bg-[#080914]">
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-start">
                <div className="lg:col-span-5 space-y-8">
                  <div className="space-y-3">
                    <h1 className="text-3xl sm:text-4xl font-extrabold text-white tracking-[-0.03em]">
                      Contacto y soporte técnico
                    </h1>
                    <p className="text-base text-[#E5E7EB]/80 leading-relaxed">
                      Escríbenos por WhatsApp, consulta al asistente Hermes GSM o completa el
                      formulario validado para recibir asesoramiento técnico.
                    </p>
                  </div>

                  <div className="divide-y divide-white/10 border-t border-b border-white/10">
                    <div className="py-5 flex items-start gap-4">
                      <MessageCircle className="w-5 h-5 text-[#7C8CFF] shrink-0 mt-0.5" />
                      <div className="space-y-1">
                        <h2 className="text-base font-semibold text-white">WhatsApp directo</h2>
                        <p className="text-sm text-[#E5E7EB]/75 tabular-nums">
                          +{siteConfig.whatsappNumber}
                        </p>
                        <a
                          href={buildWhatsAppLink(
                            siteConfig.whatsappNumber,
                            'Hola Servisoft GSM, me comunico desde la sección de contacto de la web.'
                          )}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 text-sm font-medium text-[#8F9BFF] hover:text-white pt-1 transition-colors"
                        >
                          <span>Iniciar conversación</span>
                          <ArrowRight className="w-4 h-4" />
                        </a>
                      </div>
                    </div>

                    <div className="py-5 flex items-start gap-4">
                      <Mail className="w-5 h-5 text-[#7C8CFF] shrink-0 mt-0.5" />
                      <div className="space-y-1">
                        <h2 className="text-base font-semibold text-white">Correo electrónico</h2>
                        <p className="text-sm text-[#E5E7EB]/80">{siteConfig.contactEmail}</p>
                      </div>
                    </div>

                    <div className="py-5 flex items-start gap-4">
                      <Clock className="w-5 h-5 text-[#7C8CFF] shrink-0 mt-0.5" />
                      <div className="space-y-1">
                        <h2 className="text-base font-semibold text-white">Horario de atención</h2>
                        <p className="text-sm text-[#E5E7EB]/80">{siteConfig.businessHours}</p>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="lg:col-span-7">
                  <form
                    onSubmit={handleContactSubmit}
                    noValidate
                    className="bg-[#0E1028] border border-white/12 rounded-2xl p-6 sm:p-8 space-y-5"
                  >
                    <div className="border-b border-white/10 pb-4 space-y-1">
                      <h2 className="text-xl font-bold text-white">
                        Formulario de consulta técnica
                      </h2>
                      <p className="text-sm text-[#E5E7EB]/75">
                        Completa los campos para enviar tu solicitud de servicio o licencia.
                      </p>
                    </div>

                    {formSuccess && (
                      <div className="p-4 rounded-xl bg-emerald-950/60 border border-emerald-500/40 flex items-start gap-3 text-sm text-emerald-200">
                        <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5" />
                        <span>{formSuccess}</span>
                      </div>
                    )}

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label
                          htmlFor="contact-name"
                          className="block text-sm font-medium text-[#E5E7EB] mb-1.5"
                        >
                          Nombre completo o taller
                        </label>
                        <input
                          id="contact-name"
                          type="text"
                          value={senderName}
                          onChange={(e) => setSenderName(e.target.value)}
                          placeholder="Ej. Laboratorio Técnico GSM"
                          className="w-full px-3.5 py-2.5 text-sm bg-[#080914] border border-white/15 focus:border-[#3535D9] rounded-xl text-white outline-none transition-colors"
                        />
                        {formErrors.senderName && (
                          <p className="text-sm text-red-400 mt-1">{formErrors.senderName}</p>
                        )}
                      </div>

                      <div>
                        <label
                          htmlFor="contact-email"
                          className="block text-sm font-medium text-[#E5E7EB] mb-1.5"
                        >
                          Correo electrónico
                        </label>
                        <input
                          id="contact-email"
                          type="email"
                          value={senderEmail}
                          onChange={(e) => setSenderEmail(e.target.value)}
                          placeholder="tecnico@ejemplo.com"
                          className="w-full px-3.5 py-2.5 text-sm bg-[#080914] border border-white/15 focus:border-[#3535D9] rounded-xl text-white outline-none transition-colors"
                        />
                        {formErrors.senderEmail && (
                          <p className="text-sm text-red-400 mt-1">{formErrors.senderEmail}</p>
                        )}
                      </div>
                    </div>

                    <div>
                      <label
                        htmlFor="contact-subject"
                        className="block text-sm font-medium text-[#E5E7EB] mb-1.5"
                      >
                        Asunto
                      </label>
                      <input
                        id="contact-subject"
                        type="text"
                        value={subject}
                        onChange={(e) => setSubject(e.target.value)}
                        placeholder="Ej. Consulta de licencia anual o servicio de liberación"
                        className="w-full px-3.5 py-2.5 text-sm bg-[#080914] border border-white/15 focus:border-[#3535D9] rounded-xl text-white outline-none transition-colors"
                      />
                      {formErrors.subject && (
                        <p className="text-sm text-red-400 mt-1">{formErrors.subject}</p>
                      )}
                    </div>

                    <div>
                      <label
                        htmlFor="contact-message"
                        className="block text-sm font-medium text-[#E5E7EB] mb-1.5"
                      >
                        Mensaje y detalles técnicos
                      </label>
                      <textarea
                        id="contact-message"
                        rows={4}
                        value={message}
                        onChange={(e) => setMessage(e.target.value)}
                        placeholder="Describe el modelo, herramienta, número de serie (S/N) o consulta técnica..."
                        className="w-full px-3.5 py-2.5 text-sm bg-[#080914] border border-white/15 focus:border-[#3535D9] rounded-xl text-white outline-none transition-colors"
                      />
                      {formErrors.message && (
                        <p className="text-sm text-red-400 mt-1">{formErrors.message}</p>
                      )}
                    </div>

                    <div>
                      <label className="flex items-start gap-2.5 text-sm text-[#E5E7EB]/85 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={ownershipConfirmed}
                          onChange={(e) => setOwnershipConfirmed(e.target.checked)}
                          className="mt-1 h-4 w-4 accent-[#3535D9]"
                        />
                        <span>
                          Confirmo que cualquier servicio solicitado se realizará sobre dispositivos
                          cuya propiedad o autorización legítima puede verificarse, y acepto la{' '}
                          <button
                            type="button"
                            onClick={() => setActiveLegalPageId('privacidad')}
                            className="underline text-white hover:text-[#8F9BFF] cursor-pointer"
                          >
                            Política de privacidad
                          </button>
                          .
                        </span>
                      </label>
                      {formErrors.ownershipConfirmed && (
                        <p className="text-sm text-red-400 mt-1">{formErrors.ownershipConfirmed}</p>
                      )}
                    </div>

                    <div className="flex justify-end pt-2">
                      <button
                        type="submit"
                        className="px-6 py-3 text-sm font-semibold text-white bg-[#3535D9] hover:bg-[#2929B8] rounded-xl transition-snappy cursor-pointer"
                      >
                        Enviar consulta
                      </button>
                    </div>
                  </form>
                </div>
              </div>
            </div>
          </section>
        )}
        {/* APARTADO: PANEL DEL USUARIO · MIS PEDIDOS (FIRESTORE) */}
        {activeSection === 'mis-pedidos' && (
          <MyOrdersPanel
            user={user}
            authReady={authReady}
            account={account}
            authToken={authToken}
            siteConfig={siteConfig}
            onSignInWithGoogle={handleGoogleSignIn}
            onSignOutGoogle={handleGoogleSignOut}
            onOpenAuthModal={() => {
              setAuthModalMode('login');
              setIsAuthModalOpen(true);
            }}
            onAccountLogout={handleAccountLogout}
            onNavigateToServices={() => navigateToSection('servicios')}
            onNavigateToLicenses={() => navigateToSection('licencias')}
            onSubmitReview={handleCustomerSubmitReview}
          />
        )}

        {/* CARRUSEL DE COMENTARIOS Y OPINIONES AL FINAL DE LA PÁGINA */}
        <ReviewsCarouselSection
          reviews={reviews}
          isAdminAccount={isAdminAccount}
          onOpenAdminReviews={() => {
            setAdminInitialTab('reviews');
            setIsAdminOpen(true);
          }}
        />
      </main>

      {/* QUIET ARCHITECTURAL FOOTER */}
      <footer className="bg-[#0B0D20] border-t border-white/10 text-[#E5E7EB] pt-14 pb-12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 gap-10">
            <div className="lg:col-span-4 space-y-4">
              <div className="flex items-center gap-3">
                <ServisoftLogoMark size={36} />
                <span className="text-lg font-extrabold text-white tracking-[-0.02em]">
                  SERVISOFT GSM
                </span>
              </div>
              <p className="text-sm text-[#E5E7EB]/75 leading-relaxed">
                Herramientas de software, licencias digitales, recursos técnicos y servicios
                especializados para laboratorios de telefonía móvil.
              </p>
              <div className="text-sm text-[#E5E7EB]/70 space-y-1 tabular-nums">
                <p>Soporte: {siteConfig.contactEmail}</p>
                <p>WhatsApp: +{siteConfig.whatsappNumber}</p>
                <p>
                  Cookies analíticas:{' '}
                  {activeCookieState.analyticsActive ? 'Autorizadas' : 'Bloqueadas'}
                </p>
              </div>
            </div>

            <div className="lg:col-span-3 space-y-3">
              <h3 className="text-sm font-bold text-white">Apartados</h3>
              <ul className="space-y-2 text-sm text-[#E5E7EB]/75">
                {visibleSections.map((sec) => (
                  <li key={sec.id}>
                    <button
                      type="button"
                      onClick={() => navigateToSection(sec.id)}
                      className="hover:text-white transition-colors cursor-pointer"
                    >
                      {sec.label}
                    </button>
                  </li>
                ))}
              </ul>
            </div>

            <div className="lg:col-span-5 space-y-3">
              <h3 className="text-sm font-bold text-white">Documentación legal</h3>
              <ul className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-sm text-[#E5E7EB]/75">
                {LEGAL_DOCUMENTS.map((docItem) => (
                  <li key={docItem.id}>
                    <button
                      type="button"
                      onClick={() => {
                        setActiveLegalPageId(docItem.id);
                        window.scrollTo({ top: 0, behavior: 'smooth' });
                      }}
                      className="text-left hover:text-white transition-colors cursor-pointer"
                    >
                      {docItem.title}
                    </button>
                  </li>
                ))}
              </ul>
              <div className="pt-2">
                <button
                  type="button"
                  onClick={() => setIsCookieModalOpen(true)}
                  className="inline-flex items-center gap-1.5 text-sm text-white font-medium hover:text-[#8F9BFF] underline cursor-pointer"
                >
                  <Sliders className="w-4 h-4" />
                  <span>Preferencias de cookies</span>
                </button>
              </div>
            </div>
          </div>

          <div className="pt-6 border-t border-white/10 flex flex-col sm:flex-row items-center justify-between gap-4 text-sm text-[#E5E7EB]/65">
            <p>© 2026 Servisoft GSM. Todos los derechos reservados.</p>
            <div className="flex flex-wrap items-center gap-5">
              <a
                href={siteConfig.socialLinks.telegram}
                target="_blank"
                rel="noopener noreferrer"
                className="hover:text-white transition-colors"
              >
                Telegram
              </a>
              <a
                href={siteConfig.socialLinks.youtube}
                target="_blank"
                rel="noopener noreferrer"
                className="hover:text-white transition-colors"
              >
                YouTube
              </a>
              <a
                href={siteConfig.socialLinks.instagram}
                target="_blank"
                rel="noopener noreferrer"
                className="hover:text-white transition-colors"
              >
                Instagram
              </a>
            </div>
          </div>
        </div>
      </footer>

      {/* Detail Modal for Tool or Tutorial */}
      {selectedDetailItem && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="item-detail-title"
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <div className="bg-[#0E1028] border border-white/15 rounded-2xl max-w-xl w-full p-6 space-y-5 shadow-2xl">
            <div className="flex items-start justify-between gap-4 border-b border-white/10 pb-4">
              <div>
                <div className="text-sm text-[#E5E7EB]/65">
                  <span>{selectedDetailItem.category}</span>
                  <span aria-hidden="true"> · </span>
                  <span>{selectedDetailItem.durationLabel}</span>
                </div>
                <h2 id="item-detail-title" className="text-xl font-bold text-white mt-1">
                  {selectedDetailItem.title}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setSelectedDetailItem(null)}
                aria-label="Cerrar detalles"
                className="p-2 text-[#E5E7EB]/70 hover:text-white rounded-lg cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <p className="text-base text-[#E5E7EB]/85 leading-relaxed">
              {selectedDetailItem.description}
            </p>

            <div className="pt-3 border-t border-white/10 space-y-2">
              <h3 className="text-sm font-semibold text-white">Especificaciones clave</h3>
              <ul className="space-y-1.5 text-sm text-[#E5E7EB]/85 list-disc list-inside">
                {selectedDetailItem.features.map((f) => (
                  <li key={f}>{f}</li>
                ))}
              </ul>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-white/10">
              <span className="text-base tabular-nums font-bold text-white">
                {selectedDetailItem.priceLabel}
              </span>
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => setSelectedDetailItem(null)}
                  className="px-4 py-2 text-sm font-medium text-[#E5E7EB] hover:text-white cursor-pointer"
                >
                  Cerrar
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const target = selectedDetailItem;
                    setSelectedDetailItem(null);
                    setOrderItem(target);
                  }}
                  className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-[#3535D9] hover:bg-[#2929B8] rounded-xl transition-snappy cursor-pointer"
                >
                  <span>Adquirir ahora</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Service & License Acquisition Modal (WhatsApp + Email Delivery + Firestore Sync + Post-Purchase Review) */}
      <ServiceOrderModal
        item={orderItem}
        onClose={() => setOrderItem(null)}
        siteConfig={siteConfig}
        authToken={authToken}
        user={user}
        defaultAuthorName={account?.username || user?.displayName || ''}
        onSignInWithGoogle={handleGoogleSignIn}
        onOpenMyOrders={() => navigateToSection('mis-pedidos')}
        onSubmitReview={handleCustomerSubmitReview}
      />

      {/* Hermes GSM Floating Chatbot */}
      <HermesGsmChat
        isOpen={isHermesOpen}
        onOpen={() => setIsHermesOpen(true)}
        onClose={() => setIsHermesOpen(false)}
        servicesCount={filteredServices.length}
        totalCatalogCount={catalogItems.length}
        activeSection={activeSection}
        isSignedIn={Boolean(account || user)}
        accountName={account?.username || user?.displayName || undefined}
      />

      {/* Username & Password Auth Modal */}
      <AuthModal
        isOpen={isAuthModalOpen}
        onClose={() => setIsAuthModalOpen(false)}
        initialMode={authModalMode}
        onAuthenticated={handleAuthenticated}
        onSignInWithGoogle={handleGoogleSignIn}
      />

      {/* Admin Panel Modal (Rendered ONLY when signed in as ServisoftGSM or verified Google Admin) */}
      {isAdminAccount && (
        <AdminPanelModal
          isOpen={isAdminOpen}
          onClose={() => setIsAdminOpen(false)}
          initialTab={adminInitialTab}
          account={account}
          authToken={authToken}
          user={user}
          isGoogleAdmin={isGoogleAdmin}
          adminGoogleEmails={ADMIN_GOOGLE_EMAILS}
          onSignIn={handleGoogleSignIn}
          onSignOut={handleGoogleSignOut}
          catalogItems={catalogItems}
          onSaveCatalogItem={handleSaveCatalogItem}
          onDeleteCatalogItem={handleDeleteCatalogItem}
          siteConfig={siteConfig}
          onSaveSiteConfig={handleSaveSiteConfig}
          siteMedia={siteMedia}
          onSaveSiteMedia={handleSaveSiteMedia}
          onResetSiteMedia={handleResetSiteMedia}
          reviews={reviews}
          onSaveReview={handleAdminSaveReview}
          onDeleteReview={handleAdminDeleteReview}
        />
      )}

      {/* First-Visit Cookie Consent Banner & Preferences Modal */}
      <CookieConsentSystem
        preferences={cookiePrefs}
        isSettingsModalOpen={isCookieModalOpen}
        onOpenSettings={() => setIsCookieModalOpen(true)}
        onCloseSettings={() => setIsCookieModalOpen(false)}
        onSavePreferences={handleSaveCookiePrefs}
        onOpenLegalPage={(id) => setActiveLegalPageId(id)}
      />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <ServisoftApp />
    </ErrorBoundary>
  );
}
