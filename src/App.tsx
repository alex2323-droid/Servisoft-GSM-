/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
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
  Languages,
  UserCheck,
  ArrowRight,
  Menu,
  X,
  Lock,
  HelpCircle,
  Home,
  Download,
  FileText,
} from 'lucide-react';
import {
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  User,
} from 'firebase/auth';
import {
  collection,
  doc,
  onSnapshot,
  setDoc,
  deleteDoc,
  serverTimestamp,
  query,
  where,
} from 'firebase/firestore';
import {
  auth,
  db,
  googleProvider,
  handleFirestoreError,
  OperationType,
} from './firebase';
import {
  INITIAL_CATALOG_ITEMS,
  INITIAL_SITE_CONFIG,
  TOOL_CATEGORIES,
  LICENSE_CATEGORIES,
  TUTORIAL_CATEGORIES,
  CatalogItemRecord,
  SiteConfigRecord,
  CookiePreferences,
  filterCatalogItems,
  validateContactForm,
  buildWhatsAppLink,
  evaluateActiveCookieScripts,
} from './utils/catalogLogic';
import { ServisoftLogoMark } from './components/ServisoftLogo';
import { ErrorBoundary } from './components/ErrorBoundary';
import { CookieConsentSystem } from './components/CookieConsentSystem';
import { LegalPagesView, LEGAL_DOCUMENTS } from './components/LegalPagesModal';
import { LiveTranslatorModal } from './components/LiveTranslatorModal';
import { AdminPanelModal } from './components/AdminPanelModal';
import { OrionStoreBetaView } from './components/OrionStoreBetaView';

export type AppSectionId =
  | 'inicio'
  | 'herramientas'
  | 'servicios'
  | 'licencias'
  | 'tutoriales'
  | 'orion-beta'
  | 'faq'
  | 'contacto';

interface NavSectionItem {
  id: AppSectionId;
  label: string;
  shortLabel: string;
  description: string;
  badge?: string;
  icon: React.ComponentType<{ className?: string }>;
}

export const APP_SECTIONS: NavSectionItem[] = [
  {
    id: 'inicio',
    label: 'Inicio',
    shortLabel: 'Inicio',
    description: 'Portada principal, identidad visual y resumen de soluciones GSM.',
    icon: Home,
  },
  {
    id: 'herramientas',
    label: 'Herramientas',
    shortLabel: 'Herramientas',
    description: 'Catálogo de 7 categorías: GSM, FRP, diagnóstico, firmware y taller.',
    icon: Wrench,
  },
  {
    id: 'servicios',
    label: 'Servicios',
    shortLabel: 'Servicios',
    description: '9 servicios especializados con verificación obligatoria de titularidad.',
    icon: ShieldCheck,
  },
  {
    id: 'licencias',
    label: 'Licencias',
    shortLabel: 'Licencias',
    description: 'Activaciones, renovaciones, créditos de servidor y suscripciones.',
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
    id: 'orion-beta',
    label: 'App Beta .1 / Orión Store',
    shortLabel: 'Beta .1',
    description: 'Descargas .APK, .EXE, .DMG, .IPA, 3 capturas y requisitos GitHub.',
    badge: 'v0.1.0-beta.1',
    icon: Download,
  },
  {
    id: 'faq',
    label: 'Preguntas frecuentes',
    shortLabel: 'FAQ',
    description: 'Respuestas rápidas sobre licencias, liberación, pagos y soporte.',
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

const HERO_IMAGE_PATH = '/src/assets/images/hero_gsm_workstation_1796410046515.jpg';
const DIAG_IMAGE_PATH = '/src/assets/images/gsm_software_diagnostic_1796410043864.jpg';
const LICENSE_IMAGE_PATH = '/src/assets/images/gsm_digital_licensing_1796410045772.jpg';

const FAQ_ITEMS = [
  {
    id: 'faq-1',
    question: '¿Qué servicios ofrece Servisoft GSM?',
    answer:
      'Ofrecemos un ecosistema integral para técnicos y laboratorios de telefonía móvil: catálogo de herramientas GSM y de diagnóstico, licencias originales, activaciones y créditos de servidor, reparación de sistema operativo, actualización de firmware, soluciones FRP autorizadas y liberación de dispositivos con verificación de titularidad.',
  },
  {
    id: 'faq-2',
    question: '¿Cómo puedo adquirir una licencia?',
    answer:
      'Entra al apartado de Licencias desde la barra inferior o el menú superior izquierdo (3 rayitas), selecciona la licencia o paquete de créditos, pulsa en "Comprar o Solicitar" e introduce los datos de tu cuenta o número de serie (S/N) del dongle/box.',
  },
  {
    id: 'faq-3',
    question: '¿Dónde descargo la versión Beta .1 para Android, PC, Mac y iPhone?',
    answer:
      'En el apartado "App Beta .1 / Orión Store" encontrarás los paquetes listos para descargar: .APK para Android, .EXE para Windows PC, .DMG para Mac y .IPA / perfil WebClip (.mobileconfig) para iPhone, junto con el manifiesto apps.json para Orión Store en GitHub.',
  },
  {
    id: 'faq-4',
    question: '¿Cómo solicito un servicio de liberación?',
    answer:
      'En el apartado de Servicios, elige "Liberación de teléfonos móviles" o el servicio técnico requerido y pulsa "Solicitar información por WhatsApp" o utiliza el formulario de contacto. Deberás indicar modelo, operador de origen y confirmar documentalmente la propiedad o autorización legítima sobre el dispositivo.',
  },
  {
    id: 'faq-5',
    question: '¿Ofrecen soporte técnico?',
    answer:
      'Sí. Nuestro equipo brinda soporte técnico especializado para la instalación de herramientas, configuración de controladores USB firmados, resolución de errores de conexión y orientación sobre compatibilidad de binarios y firmware.',
  },
  {
    id: 'faq-6',
    question: '¿Cómo puedo contactar con un asesor?',
    answer:
      'Puedes comunicarte de forma inmediata pulsando cualquiera de los botones destacados de WhatsApp, enviando un mensaje desde el apartado de Contacto o escribiendo a nuestro correo electrónico oficial dentro del horario de atención.',
  },
];

const ADVANTAGES_LIST = [
  {
    number: '01',
    title: 'Soluciones especializadas',
    description:
      'Catálogo enfocado exclusivamente en las necesidades reales del laboratorio y servicio técnico de telefonía móvil: banda base, firmware, diagnóstico y mantenimiento lógico.',
    icon: Cpu,
  },
  {
    number: '02',
    title: 'Herramientas actualizadas',
    description:
      'Acceso a versiones vigentes, notas de compatibilidad de parches de seguridad y paquetes verificados para arquitecturas modernas.',
    icon: Server,
  },
  {
    number: '03',
    title: 'Atención personalizada',
    description:
      'Asesoramiento directo por WhatsApp y canales técnicos para elegir la licencia, activación o procedimiento adecuado antes de realizar tu inversión.',
    icon: UserCheck,
  },
  {
    number: '04',
    title: 'Soporte técnico',
    description:
      'Acompañamiento especializado en configuración de controladores, solución de errores de comunicación y puesta en marcha de herramientas.',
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
  // Auth & Firestore State
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [catalogItems, setCatalogItems] = useState<CatalogItemRecord[]>(INITIAL_CATALOG_ITEMS);
  const [siteConfig, setSiteConfig] = useState<SiteConfigRecord>(INITIAL_SITE_CONFIG);

  // Active Section ("Apartado") & Navigation Drawer ("3 rayitas")
  const [activeSection, setActiveSection] = useState<AppSectionId>('inicio');
  const [drawerOpen, setDrawerOpen] = useState(false);

  // Filters & Search
  const [toolCategory, setToolCategory] = useState<string>('Todas');
  const [toolSearch, setToolSearch] = useState<string>('');
  const [licenseCategory, setLicenseCategory] = useState<string>('Todas');
  const [tutorialCategory, setTutorialCategory] = useState<string>('Todos');
  const [tutorialSearch, setTutorialSearch] = useState<string>('');

  // Modals & Overlays
  const [activeLegalPageId, setActiveLegalPageId] = useState<string | null>(null);
  const [selectedDetailItem, setSelectedDetailItem] = useState<CatalogItemRecord | null>(null);
  const [checkoutItem, setCheckoutItem] = useState<CatalogItemRecord | null>(null);
  const [checkoutSerial, setCheckoutSerial] = useState<string>('');
  const [checkoutEmail, setCheckoutEmail] = useState<string>('');
  const [checkoutSubmitted, setCheckoutSubmitted] = useState(false);
  const [openFaqId, setOpenFaqId] = useState<string>('faq-1');
  const [isAdminOpen, setIsAdminOpen] = useState(false);
  const [isTranslatorOpen, setIsTranslatorOpen] = useState(false);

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

  const navigateToSection = (sectionId: AppSectionId) => {
    setActiveLegalPageId(null);
    setActiveSection(sectionId);
    setDrawerOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // Track Auth State
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
      setAuthReady(true);
    });
    return () => unsub();
  }, []);

  // Subscribe to public Firestore catalog_items & site_configs
  useEffect(() => {
    if (!authReady) return;

    const qCatalog = query(collection(db, 'catalog_items'), where('isPublic', '==', true));
    const unsubCatalog = onSnapshot(
      qCatalog,
      (snapshot) => {
        if (!snapshot.empty) {
          const remoteMap = new Map<string, CatalogItemRecord>();
          INITIAL_CATALOG_ITEMS.forEach((item) => remoteMap.set(item.id, item));
          snapshot.docs.forEach((docSnap) => {
            const d = docSnap.data();
            const existingSeed = remoteMap.get(docSnap.id);
            remoteMap.set(docSnap.id, {
              id: docSnap.id,
              itemType: d.itemType,
              title: d.title,
              category: d.category,
              description: d.description,
              features: existingSeed?.features || [
                'Ficha sincronizada con Firestore',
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
          setCatalogItems(Array.from(remoteMap.values()));
        }
      },
      (err) => {
        handleFirestoreError(err, OperationType.LIST, 'catalog_items');
      }
    );

    const qConfig = query(collection(db, 'site_configs'), where('isPublic', '==', true));
    const unsubConfig = onSnapshot(
      qConfig,
      (snapshot) => {
        if (!snapshot.empty) {
          const d = snapshot.docs[0].data();
          setSiteConfig((prev) => ({
            ...prev,
            whatsappNumber: d.whatsappNumber || prev.whatsappNumber,
            contactEmail: d.contactEmail || prev.contactEmail,
            businessHours: d.businessHours || prev.businessHours,
            legalEntityName: d.legalEntityName || prev.legalEntityName,
            legalJurisdiction: d.legalJurisdiction || prev.legalJurisdiction,
            legalTaxId: d.legalTaxId || prev.legalTaxId,
            legalAddress: d.legalAddress || prev.legalAddress,
          }));
        }
      },
      (err) => {
        handleFirestoreError(err, OperationType.LIST, 'site_configs');
      }
    );

    return () => {
      unsubCatalog();
      unsubConfig();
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

  const handleGoogleSignIn = async () => {
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      console.error('Google Sign-In error:', err);
    }
  };

  const handleGoogleSignOut = async () => {
    try {
      await signOut(auth);
    } catch (err) {
      console.error('Sign-out error:', err);
    }
  };

  const handleSaveCatalogItem = async (item: CatalogItemRecord, _isNew: boolean) => {
    setCatalogItems((prev) => {
      const exists = prev.some((i) => i.id === item.id);
      return exists ? prev.map((i) => (i.id === item.id ? item : i)) : [item, ...prev];
    });

    if (user) {
      const path = `catalog_items/${item.id}`;
      try {
        await setDoc(doc(db, 'catalog_items', item.id), {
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
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, path);
      }
    }
  };

  const handleDeleteCatalogItem = async (itemId: string) => {
    setCatalogItems((prev) => prev.filter((i) => i.id !== itemId));
    if (user) {
      const path = `catalog_items/${itemId}`;
      try {
        await deleteDoc(doc(db, 'catalog_items', itemId));
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, path);
      }
    }
  };

  const handleSaveSiteConfig = async (updated: SiteConfigRecord) => {
    setSiteConfig(updated);
    if (user) {
      const path = 'site_configs/default_config';
      try {
        await setDoc(doc(db, 'site_configs', 'default_config'), {
          whatsappNumber: updated.whatsappNumber.slice(0, 40),
          contactEmail: updated.contactEmail.slice(0, 120),
          businessHours: updated.businessHours.slice(0, 120),
          legalEntityName: updated.legalEntityName.slice(0, 120),
          legalJurisdiction: updated.legalJurisdiction.slice(0, 120),
          legalTaxId: updated.legalTaxId.slice(0, 60),
          legalAddress: updated.legalAddress.slice(0, 200),
          isPublic: true,
          authorId: user.uid,
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, path);
      }
    }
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

  const currentSectionObj =
    APP_SECTIONS.find((s) => s.id === activeSection) || APP_SECTIONS[0];

  // If user is viewing one of the 10 independent legal pages (7 Web + 3 Orion Store)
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
          onUpdateSiteConfig={handleSaveSiteConfig}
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
    <div className="min-h-screen bg-[#080914] text-white flex flex-col pb-20 selection:bg-[#3535D9] selection:text-white">
      {/* ENCABEZADO (HEADER) - Top-Left 3-Line Menu ("3 rayitas") for PC & Mobile + Official Brand Logo */}
      <header className="sticky top-0 z-40 bg-[#080914]/95 backdrop-blur-md border-b border-white/10">
        <div className="max-w-7xl mx-auto flex items-center justify-between gap-4 px-4 sm:px-6 lg:px-8 h-16">
          {/* Zone 1 (Top-Left): 3-Line Button ("3 rayitas") + Official Logo Lockup */}
          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => setDrawerOpen(!drawerOpen)}
              aria-label="Abrir menú de apartados (3 rayitas)"
              aria-expanded={drawerOpen}
              className="inline-flex items-center gap-2 px-3 py-2 rounded-xl bg-[#10102D] hover:bg-[#3535D9] text-white border border-[#3535D9]/60 transition-colors cursor-pointer"
            >
              {drawerOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
              <span className="hidden sm:inline text-xs font-bold tracking-wide">
                Apartados
              </span>
            </button>

            <button
              type="button"
              onClick={() => navigateToSection('inicio')}
              className="inline-flex items-center gap-2.5 text-left text-base sm:text-lg font-extrabold tracking-tight text-white whitespace-nowrap shrink-0 cursor-pointer"
            >
              <ServisoftLogoMark size={38} />
              <div>
                <span className="block leading-none">SERVISOFT GSM</span>
                <span className="block text-[10px] font-mono-tabular text-[#E5E7EB]/75 mt-0.5">
                  v0.1.0-beta.1 · Remotos · Desbloqueo · Liberación
                </span>
              </div>
            </button>
          </div>

          {/* Zone 2 (Center on Desktop): Quick Apartado Tabs with Icons */}
          <nav
            aria-label="Apartados principales en cabecera"
            className="hidden xl:flex items-center gap-1.5"
          >
            {APP_SECTIONS.map((sec) => {
              const SecIcon = sec.icon;
              const isActive = activeSection === sec.id;
              return (
                <button
                  key={sec.id}
                  type="button"
                  onClick={() => navigateToSection(sec.id)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    isActive
                      ? 'bg-[#3535D9] text-white'
                      : 'text-[#E5E7EB]/85 hover:text-white hover:bg-white/5'
                  }`}
                >
                  <SecIcon className="w-3.5 h-3.5" />
                  <span>{sec.shortLabel}</span>
                </button>
              );
            })}
          </nav>

          {/* Zone 3 (Top-Right): Primary WhatsApp Action */}
          <div className="flex items-center gap-2.5 shrink-0">
            <a
              href={buildWhatsAppLink(
                siteConfig.whatsappNumber,
                'Hola Servisoft GSM, deseo consultar sobre herramientas, licencias y servicios técnicos.'
              )}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold text-white bg-[#3535D9] hover:bg-[#2929B8] rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              <MessageCircle className="w-4 h-4" />
              <span className="hidden sm:inline">WhatsApp Directo</span>
            </a>
          </div>
        </div>
      </header>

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

          <aside className="relative z-10 w-80 max-w-[88vw] bg-[#10102D] border-r border-[#3535D9]/50 h-full flex flex-col justify-between overflow-y-auto p-5 shadow-2xl">
            <div className="space-y-6">
              {/* Drawer Brand Header */}
              <div className="flex items-center justify-between gap-3 border-b border-white/10 pb-4">
                <div className="flex items-center gap-3">
                  <ServisoftLogoMark size={44} />
                  <div>
                    <div className="text-sm font-extrabold text-white">SERVISOFT GSM</div>
                    <div className="text-[11px] text-[#E5E7EB]/75 font-mono-tabular">
                      Compilación v0.1.0-beta.1
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setDrawerOpen(false)}
                  aria-label="Cerrar menú lateral"
                  className="p-1.5 text-[#E5E7EB]/75 hover:text-white rounded-lg cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Navigation Sections List with Icons */}
              <nav aria-label="Lista de apartados con iconos" className="space-y-1.5">
                <div className="text-[11px] font-bold uppercase tracking-wider text-[#E5E7EB]/60 px-2 pb-1">
                  Apartados de la Plataforma
                </div>
                {APP_SECTIONS.map((sec) => {
                  const IconComp = sec.icon;
                  const active = activeSection === sec.id;
                  return (
                    <button
                      key={sec.id}
                      type="button"
                      onClick={() => navigateToSection(sec.id)}
                      className={`w-full text-left px-3 py-2.5 rounded-xl transition-colors flex items-center justify-between gap-3 cursor-pointer ${
                        active
                          ? 'bg-[#3535D9] text-white font-bold'
                          : 'text-[#E5E7EB] hover:bg-white/5 hover:text-white font-medium'
                      }`}
                    >
                      <span className="flex items-center gap-3">
                        <IconComp className="w-4 h-4 shrink-0" />
                        <span className="text-sm">{sec.label}</span>
                      </span>
                      {sec.badge && (
                        <span className="px-2 py-0.5 text-[10px] font-mono-tabular font-bold rounded bg-[#080914] text-white border border-white/20">
                          {sec.badge}
                        </span>
                      )}
                    </button>
                  );
                })}
              </nav>

              {/* Quick Tools & Legal Links in Drawer */}
              <div className="pt-4 border-t border-white/10 space-y-2">
                <div className="text-[11px] font-bold uppercase tracking-wider text-[#E5E7EB]/60 px-2">
                  Utilidades y Legal Orión Store
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setDrawerOpen(false);
                    setIsTranslatorOpen(true);
                  }}
                  className="w-full text-left px-3 py-2 rounded-xl text-xs font-semibold text-[#E5E7EB] hover:bg-white/5 hover:text-white flex items-center gap-2.5 cursor-pointer"
                >
                  <Languages className="w-4 h-4 text-[#3535D9]" />
                  <span>Traductor de Voz GSM en Vivo</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setDrawerOpen(false);
                    setIsAdminOpen(true);
                  }}
                  className="w-full text-left px-3 py-2 rounded-xl text-xs font-semibold text-[#E5E7EB] hover:bg-white/5 hover:text-white flex items-center gap-2.5 cursor-pointer"
                >
                  <Sliders className="w-4 h-4 text-[#3535D9]" />
                  <span>Panel Admin (Editar Catálogo y Precios)</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setDrawerOpen(false);
                    setActiveLegalPageId('orion-eula');
                  }}
                  className="w-full text-left px-3 py-2 rounded-xl text-xs font-semibold text-[#E5E7EB] hover:bg-white/5 hover:text-white flex items-center gap-2.5 cursor-pointer"
                >
                  <FileText className="w-4 h-4 text-[#3535D9]" />
                  <span>Apartados Legales Orión Store (10 docs)</span>
                </button>
              </div>
            </div>

            <div className="pt-4 border-t border-white/10 text-[11px] text-[#E5E7EB]/60">
              Servisoft GSM · Android · PC · Mac · iPhone
            </div>
          </aside>
        </div>
      )}

      {/* SUB-HEADER / ACTIVE APARTADO INDICATOR BAR */}
      <div className="bg-[#10102D]/80 border-b border-white/10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-2.5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs text-[#E5E7EB]">
            <span className="text-[#E5E7EB]/60">Apartado activo:</span>
            <strong className="text-white font-semibold">{currentSectionObj.label}</strong>
            <span aria-hidden="true" className="hidden sm:inline text-[#E5E7EB]/40">
              ·
            </span>
            <span className="hidden sm:inline text-[#E5E7EB]/75">
              {currentSectionObj.description}
            </span>
          </div>

          <div className="flex items-center gap-2">
            {activeSection !== 'inicio' && (
              <button
                type="button"
                onClick={() => navigateToSection('inicio')}
                className="px-3 py-1 text-xs font-semibold bg-[#080914] hover:bg-[#3535D9] text-white border border-white/15 rounded-lg transition-colors cursor-pointer"
              >
                ← Volver a Inicio
              </button>
            )}
            <button
              type="button"
              onClick={() => setIsTranslatorOpen(true)}
              className="inline-flex items-center gap-1.5 px-3 py-1 text-xs font-semibold bg-[#080914] hover:bg-[#3535D9] text-white border border-[#3535D9]/50 rounded-lg transition-colors cursor-pointer"
            >
              <Languages className="w-3.5 h-3.5 text-[#3535D9]" />
              <span>Traductor Voz GSM</span>
            </button>
            <button
              type="button"
              onClick={() => setIsAdminOpen(true)}
              className="inline-flex items-center gap-1.5 px-3 py-1 text-xs font-semibold bg-[#080914] hover:bg-white/10 text-[#E5E7EB] border border-white/15 rounded-lg transition-colors cursor-pointer"
            >
              <Sliders className="w-3.5 h-3.5 text-[#3535D9]" />
              <span>Panel Admin (Editar Catálogo y Precios)</span>
            </button>
          </div>
        </div>
      </div>

      {/* MAIN VIEW AREA - Renders ONLY the active "Apartado" */}
      <main className="flex-1">
        {/* APARTADO 1: INICIO (HERO + ACCESO A APARTADOS + LOGOS OFICIALES + VENTAJAS) */}
        {activeSection === 'inicio' && (
          <>
            <section
              id="inicio"
              className="relative overflow-hidden border-b border-white/10 bg-gradient-to-b from-[#10102D] via-[#080914] to-[#080914] pt-10 pb-16 lg:py-16"
            >
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -top-36 left-1/4 w-[520px] h-[520px] rounded-full bg-[#3535D9]/15 blur-3xl"
              />

              <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-12">
                {/* Hero 2-Column Split */}
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-stretch">
                  <div className="lg:col-span-7 flex flex-col justify-center space-y-6">
                    <div className="inline-flex items-center gap-3">
                      <ServisoftLogoMark size={52} />
                      <div className="text-xs text-[#E5E7EB]/85">
                        <span className="font-bold text-white block">
                          SERVISOFT GSM · REMOTOS · DESBLOQUEO · LIBERACIÓN
                        </span>
                        <span>
                          App Nativa Multiplataforma v0.1.0-beta.1 · Android (.apk) · PC (.exe) ·
                          Mac (.dmg) · iPhone (.ipa)
                        </span>
                      </div>
                    </div>

                    <h1
                      className="font-extrabold tracking-tight text-white"
                      style={{ fontSize: 'clamp(2.25rem, 4vw, 3.75rem)', lineHeight: 1.08 }}
                    >
                      SERVISOFT GSM
                    </h1>

                    <p className="text-lg sm:text-xl font-semibold text-[#E5E7EB] max-w-2xl">
                      Tu centro de herramientas, soluciones y servicios profesionales para el mundo
                      GSM.
                    </p>

                    <p className="text-sm sm:text-base text-[#E5E7EB]/80 leading-relaxed max-w-2xl">
                      Encuentra herramientas especializadas, soluciones de software, licencias,
                      servicios de liberación y desbloqueo, recursos técnicos y todo lo que
                      necesitas para llevar tus trabajos de reparación y mantenimiento al siguiente
                      nivel.
                    </p>

                    <div className="flex flex-wrap items-center gap-3.5 pt-2">
                      <button
                        type="button"
                        onClick={() => navigateToSection('herramientas')}
                        className="inline-flex items-center gap-2 px-6 py-3.5 text-sm font-bold text-white bg-[#3535D9] hover:bg-[#2929B8] rounded-xl transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        <span>EXPLORAR HERRAMIENTAS</span>
                        <ArrowRight className="w-4 h-4" />
                      </button>

                      <button
                        type="button"
                        onClick={() => navigateToSection('orion-beta')}
                        className="inline-flex items-center gap-2 px-5 py-3.5 text-sm font-bold text-white bg-[#10102D] hover:bg-[#3535D9] border border-[#3535D9] rounded-xl transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        <Download className="w-4 h-4 text-[#3535D9]" />
                        <span>APPS NATIVAS BETA .1 (GITHUB / ORIÓN STORE)</span>
                      </button>

                      <a
                        href={buildWhatsAppLink(
                          siteConfig.whatsappNumber,
                          'Hola Servisoft GSM, necesito asesoramiento sobre herramientas y servicios GSM.'
                        )}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-2 px-5 py-3.5 text-sm font-bold text-white bg-[#10102D] hover:bg-white/10 border border-white/20 rounded-xl transition-colors whitespace-nowrap shrink-0"
                      >
                        <MessageCircle className="w-4 h-4 text-[#3535D9]" />
                        <span>CONTACTAR POR WHATSAPP</span>
                      </a>
                    </div>
                  </div>

                  {/* Right Column: Hero Workstation Carrier */}
                  <div className="lg:col-span-5 flex">
                    <div className="relative w-full rounded-2xl overflow-hidden border border-[#3535D9]/40 bg-[#10102D] flex flex-col justify-end min-h-[320px]">
                      {!heroImgFailed ? (
                        <img
                          src={HERO_IMAGE_PATH}
                          alt="Estación de trabajo Servisoft GSM"
                          referrerPolicy="no-referrer"
                          onError={() => setHeroImgFailed(true)}
                          className="absolute inset-0 w-full h-full object-cover"
                        />
                      ) : (
                        <div className="absolute inset-0 bg-gradient-to-br from-[#3535D9]/30 via-[#10102D] to-[#080914] flex items-center justify-center p-8">
                          <ServisoftLogoMark size={110} />
                        </div>
                      )}
                      <div className="relative z-10 bg-gradient-to-t from-[#080914] via-[#080914]/85 to-transparent p-6 space-y-2">
                        <div className="text-xs text-[#E5E7EB]/80 font-mono-tabular">
                          ARQUITECTURA GSM NATIVA · ANDROID, PC, MAC &amp; IPHONE
                        </div>
                        <p className="text-sm font-semibold text-white">
                          Navegación modular mediante barra inferior con iconos en Android y menú
                          superior izquierdo de 3 rayitas en PC.
                        </p>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Grid of Independent "Apartados" (Sections) */}
                <div className="space-y-4 pt-4 border-t border-white/10">
                  <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
                    <div>
                      <div className="text-xs text-[#3535D9] font-semibold">
                        NAVEGACIÓN MODULAR POR APARTADOS
                      </div>
                      <h2 className="text-xl sm:text-2xl font-bold text-white">
                        Selecciona el apartado que deseas abrir
                      </h2>
                    </div>
                    <p className="text-xs text-[#E5E7EB]/75">
                      Cada sección se abre de forma independiente sin recargar la página principal.
                    </p>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                    {APP_SECTIONS.filter((s) => s.id !== 'inicio').map((sec) => {
                      const SecIcon = sec.icon;
                      return (
                        <button
                          key={sec.id}
                          type="button"
                          onClick={() => navigateToSection(sec.id)}
                          className="text-left p-5 rounded-xl bg-[#10102D] border border-white/10 hover:border-[#3535D9] transition-all flex flex-col justify-between space-y-4 cursor-pointer group"
                        >
                          <div className="space-y-3">
                            <div className="flex items-center justify-between">
                              <div className="p-2.5 rounded-lg bg-[#080914] border border-[#3535D9]/40 text-[#3535D9] group-hover:bg-[#3535D9] group-hover:text-white transition-colors">
                                <SecIcon className="w-5 h-5" />
                              </div>
                              {sec.badge && (
                                <span className="px-2 py-0.5 text-[10px] font-mono-tabular font-bold bg-[#3535D9] text-white rounded">
                                  {sec.badge}
                                </span>
                              )}
                            </div>
                            <h3 className="text-base font-bold text-white">{sec.label}</h3>
                            <p className="text-xs text-[#E5E7EB]/80 leading-relaxed">
                              {sec.description}
                            </p>
                          </div>

                          <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#3535D9] group-hover:text-white">
                            <span>Abrir apartado</span>
                            <ArrowRight className="w-3.5 h-3.5" />
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            </section>

            {/* 8. SECCIÓN DE VENTAJAS: ¿POR QUÉ ELEGIR SERVISOFT GSM? */}
            <section className="py-14 lg:py-20 bg-[#080914]">
              <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-12">
                <div className="max-w-2xl space-y-3">
                  <div className="text-xs text-[#E5E7EB]/70">
                    <span>Ventajas Competitivas</span>
                    <span aria-hidden="true"> · </span>
                    <span>Estándar Profesional GSM</span>
                  </div>
                  <h2 className="text-2xl sm:text-3xl font-bold text-white">
                    ¿POR QUÉ ELEGIR SERVISOFT GSM?
                  </h2>
                  <p className="text-sm sm:text-base text-[#E5E7EB]/80">
                    Diseñamos nuestra plataforma pensando en la precisión, rapidez y seguridad
                    jurídica que requiere el técnico de telefonía móvil moderno.
                  </p>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                  {ADVANTAGES_LIST.map((adv) => {
                    const AdvIcon = adv.icon;
                    return (
                      <div
                        key={adv.number}
                        className="bg-[#10102D] border border-white/10 rounded-xl p-6 space-y-4"
                      >
                        <div className="flex items-center justify-between">
                          <div className="p-2.5 rounded-lg bg-[#080914] border border-[#3535D9]/40 text-[#3535D9]">
                            <AdvIcon className="w-5 h-5" />
                          </div>
                          <span className="text-xs font-mono-tabular text-[#E5E7EB]/60">
                            {adv.number}
                          </span>
                        </div>
                        <h3 className="text-base font-bold text-white">{adv.title}</h3>
                        <p className="text-sm text-[#E5E7EB]/80 leading-relaxed">
                          {adv.description}
                        </p>
                      </div>
                    );
                  })}
                </div>

                {/* Visual Showcase Strip */}
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch pt-2">
                  <div className="lg:col-span-7 relative rounded-xl overflow-hidden border border-white/10 bg-[#10102D] min-h-[240px] flex flex-col justify-end">
                    {!diagImgFailed ? (
                      <img
                        src={DIAG_IMAGE_PATH}
                        alt="Módulo de diagnóstico de placa base y flasheo de firmware"
                        referrerPolicy="no-referrer"
                        onError={() => setDiagImgFailed(true)}
                        className="absolute inset-0 w-full h-full object-cover"
                      />
                    ) : (
                      <div className="absolute inset-0 bg-gradient-to-r from-[#10102D] to-[#3535D9]/20" />
                    )}
                    <div className="relative z-10 bg-gradient-to-t from-[#080914] via-[#080914]/80 to-transparent p-6 space-y-1.5">
                      <div className="text-xs text-[#E5E7EB]/75">
                        <span>Ingeniería de Software y Firmware</span>
                        <span aria-hidden="true"> · </span>
                        <span>Protocolos JTAG / SWD / USB</span>
                      </div>
                      <h3 className="text-lg font-bold text-white">
                        Precisión en diagnóstico lógico y recuperación de sistemas móviles
                      </h3>
                    </div>
                  </div>

                  <div className="lg:col-span-5 relative rounded-xl overflow-hidden border border-white/10 bg-[#10102D] min-h-[240px] flex flex-col justify-end">
                    {!licImgFailed ? (
                      <img
                        src={LICENSE_IMAGE_PATH}
                        alt="Llave de seguridad y lector de tarjeta inteligente para licencias GSM"
                        referrerPolicy="no-referrer"
                        onError={() => setLicImgFailed(true)}
                        className="absolute inset-0 w-full h-full object-cover"
                      />
                    ) : (
                      <div className="absolute inset-0 bg-gradient-to-r from-[#10102D] to-[#2929B8]/20" />
                    )}
                    <div className="relative z-10 bg-gradient-to-t from-[#080914] via-[#080914]/80 to-transparent p-6 space-y-1.5">
                      <div className="text-xs text-[#E5E7EB]/75">
                        <span>Activaciones Digitales</span>
                        <span aria-hidden="true"> · </span>
                        <span>Smartcard &amp; Dongle Support</span>
                      </div>
                      <h3 className="text-lg font-bold text-white">
                        Gestión centralizada de licencias, renovaciones y créditos de servidor
                      </h3>
                    </div>
                  </div>
                </div>
              </div>
            </section>
          </>
        )}

        {/* APARTADO 2: HERRAMIENTAS */}
        {activeSection === 'herramientas' && (
          <section id="herramientas" className="py-12 lg:py-16 bg-[#080914]">
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
              <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
                <div className="space-y-3 max-w-2xl">
                  <div className="text-xs text-[#E5E7EB]/70">
                    <span>Apartado de Herramientas</span>
                    <span aria-hidden="true"> · </span>
                    <span>7 Categorías Especializadas</span>
                  </div>
                  <h1 className="text-2xl sm:text-3xl font-bold text-white">
                    Catálogo de Herramientas GSM y Software
                  </h1>
                  <p className="text-sm sm:text-base text-[#E5E7EB]/80">
                    Explora nuestras soluciones organizadas por especialidad técnica. Todas las
                    fichas están identificadas como contenido de demostración y pueden editarse
                    desde el Panel de Administración.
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
                      className="w-full pl-10 pr-4 py-2.5 text-sm bg-[#10102D] border border-white/15 focus:border-[#3535D9] rounded-lg text-white placeholder:text-[#E5E7EB]/50 outline-none"
                    />
                  </div>
                </div>
              </div>

              <div
                role="group"
                aria-label="Filtrar herramientas por categoría"
                className="flex items-center gap-1.5 p-1.5 bg-[#10102D] border border-white/10 rounded-xl overflow-x-auto"
              >
                {TOOL_CATEGORIES.map((cat) => {
                  const active = toolCategory === cat;
                  return (
                    <button
                      key={cat}
                      type="button"
                      aria-label={cat === 'Todas' ? 'Todas las herramientas' : cat}
                      onClick={() => setToolCategory(cat)}
                      className={`px-3 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        active
                          ? 'bg-[#3535D9] text-white'
                          : 'text-[#E5E7EB] hover:text-white hover:bg-white/5'
                      }`}
                    >
                      {cat === 'Todas' ? 'Todas las herramientas' : cat}
                    </button>
                  );
                })}
              </div>

              {filteredTools.length === 0 ? (
                <div className="p-10 rounded-xl bg-[#10102D] border border-white/10 text-center space-y-3">
                  <p className="text-base font-semibold text-white">
                    No se encontraron herramientas con ese criterio de búsqueda.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setToolCategory('Todas');
                      setToolSearch('');
                    }}
                    className="px-4 py-2 text-xs font-semibold bg-[#3535D9] text-white rounded-lg cursor-pointer"
                  >
                    Restablecer filtros de herramientas
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                  {filteredTools.map((tool) => {
                    const IconComponent = getToolIcon(tool.category);
                    return (
                      <article
                        key={tool.id}
                        className="bg-[#10102D] border border-white/10 hover:border-[#3535D9]/60 rounded-xl p-6 flex flex-col justify-between space-y-6 transition-colors"
                      >
                        <div className="space-y-4">
                          <div className="flex items-center justify-between gap-3">
                            <div className="p-2.5 rounded-lg bg-[#080914] border border-[#3535D9]/40 text-[#3535D9]">
                              <IconComponent className="w-5 h-5" />
                            </div>
                            <div className="text-xs text-[#E5E7EB]/70 text-right">
                              <span>{tool.category}</span>
                              <span aria-hidden="true"> · </span>
                              <span>{tool.isDemo ? 'Demo Editable' : 'Oficial'}</span>
                            </div>
                          </div>

                          <h3 className="text-lg font-bold text-white">{tool.title}</h3>
                          <p className="text-sm text-[#E5E7EB]/80 leading-relaxed">
                            {tool.description}
                          </p>

                          <div className="pt-2 border-t border-white/10 space-y-1.5">
                            <p className="text-xs font-semibold text-white">
                              Características principales:
                            </p>
                            <ul className="space-y-1 text-xs text-[#E5E7EB]/80 list-disc list-inside">
                              {tool.features.map((feat) => (
                                <li key={feat}>{feat}</li>
                              ))}
                            </ul>
                          </div>
                        </div>

                        <div className="pt-4 border-t border-white/10 space-y-3">
                          <div className="flex items-center justify-between text-xs text-[#E5E7EB]/75">
                            <span>{tool.durationLabel}</span>
                            <span className="font-mono-tabular text-white font-semibold">
                              {tool.priceLabel}
                            </span>
                          </div>

                          <div className="grid grid-cols-2 gap-2.5">
                            <button
                              type="button"
                              onClick={() => setSelectedDetailItem(tool)}
                              className="px-3 py-2 text-xs font-semibold text-[#E5E7EB] bg-[#080914] hover:bg-white/10 border border-white/15 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                            >
                              Ver detalles
                            </button>

                            {tool.ctaMode === 'license' ? (
                              <button
                                type="button"
                                onClick={() => {
                                  setCheckoutSubmitted(false);
                                  setCheckoutItem(tool);
                                }}
                                className="px-3 py-2 text-xs font-semibold text-white bg-[#3535D9] hover:bg-[#2929B8] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                              >
                                Comprar licencia
                              </button>
                            ) : (
                              <button
                                type="button"
                                onClick={() => {
                                  setSubject(`Solicitud de herramienta: ${tool.title}`);
                                  navigateToSection('contacto');
                                }}
                                className="px-3 py-2 text-xs font-semibold text-center text-white bg-[#3535D9] hover:bg-[#2929B8] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                              >
                                Solicitar servicio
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
          <section
            id="servicios"
            className="py-12 lg:py-16 bg-gradient-to-b from-[#080914] via-[#10102D]/50 to-[#080914]"
          >
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
              <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
                <div className="space-y-3 max-w-2xl">
                  <div className="text-xs text-[#E5E7EB]/70">
                    <span>Apartado de Servicios</span>
                    <span aria-hidden="true"> · </span>
                    <span>9 Especialidades Técnicas</span>
                  </div>
                  <h1 className="text-2xl sm:text-3xl font-bold text-white">
                    Servicios Técnicos Especializados GSM
                  </h1>
                  <p className="text-sm sm:text-base text-[#E5E7EB]/80">
                    Asistencia profesional para talleres y particulares en liberación, desbloqueo,
                    restauración de sistema operativo, actualización de firmware y diagnóstico.
                  </p>
                </div>

                <div className="p-4 rounded-xl bg-[#10102D] border border-[#3535D9]/50 max-w-md text-xs text-[#E5E7EB] space-y-1">
                  <div className="flex items-center gap-2 text-white font-semibold">
                    <ShieldCheck className="w-4 h-4 text-[#3535D9] shrink-0" />
                    <span>Compromiso de Cumplimiento y Titularidad</span>
                  </div>
                  <p className="text-[#E5E7EB]/80 leading-relaxed">
                    Todos los servicios se realizan exclusivamente sobre dispositivos cuya propiedad
                    o autorización legítima pueda verificarse, respetando las restricciones legales
                    y de los fabricantes.
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {filteredServices.map((srv, idx) => (
                  <article
                    key={srv.id}
                    className="bg-[#10102D] border border-white/10 hover:border-[#3535D9]/60 rounded-xl p-6 flex flex-col justify-between space-y-5 transition-colors"
                  >
                    <div className="space-y-3">
                      <div className="text-xs text-[#E5E7EB]/70 font-mono-tabular">
                        <span>
                          0{idx + 1}. {srv.category}
                        </span>
                        <span aria-hidden="true"> · </span>
                        <span>Requiere autorización verificada</span>
                      </div>

                      <h3 className="text-lg font-bold text-white">{srv.title}</h3>
                      <p className="text-sm text-[#E5E7EB]/80 leading-relaxed">{srv.description}</p>
                    </div>

                    <div className="pt-4 border-t border-white/10 space-y-3">
                      <div className="flex items-center justify-between text-xs text-[#E5E7EB]/75">
                        <span>{srv.durationLabel}</span>
                        <span className="font-mono-tabular text-white">{srv.priceLabel}</span>
                      </div>

                      <a
                        href={buildWhatsAppLink(
                          siteConfig.whatsappNumber,
                          `Hola Servisoft GSM, solicito información sobre el servicio: ${srv.title}. Confirmo contar con la propiedad o autorización del dispositivo.`
                        )}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold text-white bg-[#3535D9] hover:bg-[#2929B8] rounded-lg transition-colors whitespace-nowrap shrink-0"
                      >
                        <MessageCircle className="w-4 h-4" />
                        <span>Solicitar información por WhatsApp</span>
                      </a>
                    </div>
                  </article>
                ))}
              </div>
            </div>
          </section>
        )}

        {/* APARTADO 4: LICENCIAS */}
        {activeSection === 'licencias' && (
          <section id="licencias" className="py-12 lg:py-16 bg-[#080914]">
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
              <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
                <div className="space-y-3 max-w-2xl">
                  <div className="text-xs text-[#E5E7EB]/70">
                    <span>Apartado de Licencias</span>
                    <span aria-hidden="true"> · </span>
                    <span>Precios Editables</span>
                  </div>
                  <h1 className="text-2xl sm:text-3xl font-bold text-white">
                    Licencias de Software y Servicios Digitales
                  </h1>
                  <p className="text-sm sm:text-base text-[#E5E7EB]/80">
                    Adquiere o renueva licencias originales, activaciones para cajas y dongles,
                    créditos de servidor y suscripciones a esquemáticos. Estructura lista para
                    pasarela de pagos online.
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => setIsAdminOpen(true)}
                  className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold text-white bg-[#10102D] hover:bg-[#3535D9] border border-[#3535D9]/60 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <CreditCard className="w-4 h-4 text-[#3535D9]" />
                  <span>Editar precios de demostración en Panel Admin</span>
                </button>
              </div>

              <div
                role="group"
                aria-label="Filtrar licencias por tipo"
                className="flex items-center gap-1.5 p-1.5 bg-[#10102D] border border-white/10 rounded-xl overflow-x-auto"
              >
                {LICENSE_CATEGORIES.map((cat) => {
                  const active = licenseCategory === cat;
                  return (
                    <button
                      key={cat}
                      type="button"
                      aria-label={cat === 'Todas' ? 'Todas las licencias' : cat}
                      onClick={() => setLicenseCategory(cat)}
                      className={`px-3.5 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        active
                          ? 'bg-[#3535D9] text-white'
                          : 'text-[#E5E7EB] hover:text-white hover:bg-white/5'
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
                    className="bg-[#10102D] border border-white/10 hover:border-[#3535D9]/60 rounded-xl p-6 flex flex-col justify-between space-y-6 transition-colors"
                  >
                    <div className="space-y-3">
                      <div className="text-xs text-[#E5E7EB]/70">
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

                      <h3 className="text-lg font-bold text-white">{lic.title}</h3>
                      <p className="text-sm text-[#E5E7EB]/80 leading-relaxed">{lic.description}</p>
                    </div>

                    <div className="pt-4 border-t border-white/10 space-y-4">
                      <div className="grid grid-cols-2 gap-2 p-3 rounded-lg bg-[#080914] border border-white/10 text-xs">
                        <div>
                          <span className="text-[#E5E7EB]/60 block">Duración</span>
                          <strong className="text-white font-medium">{lic.durationLabel}</strong>
                        </div>
                        <div>
                          <span className="text-[#E5E7EB]/60 block">Precio (Editable)</span>
                          <strong className="text-white font-mono-tabular">{lic.priceLabel}</strong>
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-2.5">
                        <button
                          type="button"
                          onClick={() => {
                            setCheckoutSubmitted(false);
                            setCheckoutItem(lic);
                          }}
                          className="px-3 py-2.5 text-xs font-semibold text-white bg-[#3535D9] hover:bg-[#2929B8] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                        >
                          Comprar o Solicitar
                        </button>
                        <button
                          type="button"
                          onClick={() => setIsAdminOpen(true)}
                          className="px-3 py-2.5 text-xs font-semibold text-[#E5E7EB] bg-[#080914] hover:bg-white/10 border border-white/15 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                        >
                          Editar precio
                        </button>
                      </div>
                    </div>
                  </article>
                ))}
              </div>
            </div>
          </section>
        )}

        {/* APARTADO 5: TUTORIALES */}
        {activeSection === 'tutoriales' && (
          <section
            id="tutoriales"
            className="py-12 lg:py-16 bg-gradient-to-b from-[#080914] via-[#10102D]/40 to-[#080914]"
          >
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
              <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
                <div className="space-y-3 max-w-2xl">
                  <div className="text-xs text-[#E5E7EB]/70">
                    <span>Apartado de Tutoriales</span>
                    <span aria-hidden="true"> · </span>
                    <span>Biblioteca de Contenido Técnico</span>
                  </div>
                  <h1 className="text-2xl sm:text-3xl font-bold text-white">
                    Tutoriales y Recursos para Técnicos GSM
                  </h1>
                  <p className="text-sm sm:text-base text-[#E5E7EB]/80">
                    Consulta procedimientos de instalación de herramientas, configuración de
                    drivers, diagnóstico de errores de comunicación y boletines de actualización.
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
                      className="w-full pl-10 pr-4 py-2.5 text-sm bg-[#10102D] border border-white/15 focus:border-[#3535D9] rounded-lg text-white placeholder:text-[#E5E7EB]/50 outline-none"
                    />
                  </div>
                </div>
              </div>

              <div
                role="group"
                aria-label="Filtrar tutoriales por categoría"
                className="flex flex-wrap items-center gap-1.5 p-1.5 bg-[#10102D] border border-white/10 rounded-xl"
              >
                {TUTORIAL_CATEGORIES.map((cat) => {
                  const active = tutorialCategory === cat;
                  return (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setTutorialCategory(cat)}
                      className={`px-3.5 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        active
                          ? 'bg-[#3535D9] text-white'
                          : 'text-[#E5E7EB] hover:text-white hover:bg-white/5'
                      }`}
                    >
                      {cat}
                    </button>
                  );
                })}
              </div>

              {filteredTutorials.length === 0 ? (
                <div className="p-8 rounded-xl bg-[#10102D] border border-white/10 text-center space-y-3">
                  <p className="text-sm font-semibold text-white">
                    No se encontraron tutoriales para esta búsqueda.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setTutorialCategory('Todos');
                      setTutorialSearch('');
                    }}
                    className="px-4 py-2 text-xs font-semibold bg-[#3535D9] text-white rounded-lg cursor-pointer"
                  >
                    Mostrar todos los recursos
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                  {filteredTutorials.map((tut) => (
                    <article
                      key={tut.id}
                      className="bg-[#10102D] border border-white/10 hover:border-[#3535D9]/60 rounded-xl p-6 flex flex-col justify-between space-y-5 transition-colors"
                    >
                      <div className="space-y-3">
                        <div className="flex items-center justify-between text-xs text-[#E5E7EB]/70">
                          <span>{tut.category}</span>
                          <span>{tut.durationLabel}</span>
                        </div>

                        <h3 className="text-lg font-bold text-white">{tut.title}</h3>
                        <p className="text-sm text-[#E5E7EB]/80 leading-relaxed">
                          {tut.description}
                        </p>

                        <div className="text-xs text-[#E5E7EB]/70 pt-2">
                          {tut.features.join(' · ')}
                        </div>
                      </div>

                      <div className="pt-4 border-t border-white/10">
                        <button
                          type="button"
                          onClick={() => setSelectedDetailItem(tut)}
                          className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold text-white bg-[#080914] hover:bg-[#3535D9] border border-[#3535D9]/50 rounded-lg transition-colors cursor-pointer"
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

        {/* APARTADO 6: APP BETA .1 / ORIÓN STORE (ANDROID .APK, PC .EXE, MAC .DMG, IPHONE .IPA) */}
        {activeSection === 'orion-beta' && (
          <OrionStoreBetaView
            onOpenLegalPage={(pageId) => {
              setActiveLegalPageId(pageId);
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
          />
        )}

        {/* APARTADO 7: PREGUNTAS FRECUENTES (FAQ) */}
        {activeSection === 'faq' && (
          <section
            id="faq"
            className="py-12 lg:py-16 bg-gradient-to-b from-[#080914] via-[#10102D]/30 to-[#080914]"
          >
            <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
              <div className="space-y-3 text-center">
                <div className="text-xs text-[#E5E7EB]/70">
                  <span>Apartado de Preguntas Frecuentes</span>
                  <span aria-hidden="true"> · </span>
                  <span>Soporte al Técnico</span>
                </div>
                <h1 className="text-2xl sm:text-3xl font-bold text-white">
                  Preguntas Frecuentes (FAQ)
                </h1>
                <p className="text-sm sm:text-base text-[#E5E7EB]/80">
                  Resolvemos las dudas más habituales sobre adquisición de licencias, descargas Beta
                  .1, requisitos de liberación y canales de soporte.
                </p>
              </div>

              <div className="space-y-3">
                {FAQ_ITEMS.map((item) => {
                  const isOpen = openFaqId === item.id;
                  return (
                    <div
                      key={item.id}
                      className="bg-[#10102D] border border-white/10 rounded-xl overflow-hidden"
                    >
                      <button
                        type="button"
                        onClick={() => setOpenFaqId(isOpen ? '' : item.id)}
                        aria-expanded={isOpen}
                        className="w-full px-6 py-4 text-left flex items-center justify-between gap-4 hover:bg-white/5 transition-colors cursor-pointer"
                      >
                        <span className="text-sm sm:text-base font-semibold text-white">
                          {item.question}
                        </span>
                        <ChevronDown
                          className={`w-5 h-5 text-[#3535D9] shrink-0 transition-transform duration-150 ${
                            isOpen ? 'rotate-180' : ''
                          }`}
                        />
                      </button>
                      {isOpen && (
                        <div className="px-6 pb-5 pt-1 text-sm text-[#E5E7EB]/85 leading-relaxed border-t border-white/5">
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
          <section id="contacto" className="py-12 lg:py-16 bg-[#080914]">
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
                <div className="lg:col-span-5 space-y-6">
                  <div className="space-y-3">
                    <div className="text-xs text-[#E5E7EB]/70">
                      <span>Apartado de Contacto</span>
                      <span aria-hidden="true"> · </span>
                      <span>Datos Editables en Panel Admin</span>
                    </div>
                    <h1 className="text-2xl sm:text-3xl font-bold text-white">
                      Contacto y Soporte Técnico
                    </h1>
                    <p className="text-sm text-[#E5E7EB]/80 leading-relaxed">
                      ¿Necesitas verificar disponibilidad de una licencia, consultar por un servicio
                      autorizado o recibir asistencia técnica? Escríbenos por WhatsApp o completa el
                      formulario validado.
                    </p>
                  </div>

                  <div className="p-6 rounded-xl bg-[#10102D] border border-white/10 space-y-5">
                    <div className="flex items-start gap-3.5">
                      <MessageCircle className="w-5 h-5 text-[#3535D9] shrink-0 mt-0.5" />
                      <div className="space-y-1">
                        <h3 className="text-sm font-semibold text-white">
                          Atención Directa WhatsApp
                        </h3>
                        <p className="text-xs text-[#E5E7EB]/75 font-mono-tabular">
                          +{siteConfig.whatsappNumber} [Número Demo Editable]
                        </p>
                        <a
                          href={buildWhatsAppLink(
                            siteConfig.whatsappNumber,
                            'Hola Servisoft GSM, me comunico desde la sección de contacto de la web.'
                          )}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#3535D9] hover:underline pt-1"
                        >
                          <span>Iniciar conversación en WhatsApp</span>
                          <ArrowRight className="w-3.5 h-3.5" />
                        </a>
                      </div>
                    </div>

                    <div className="flex items-start gap-3.5 pt-4 border-t border-white/10">
                      <Mail className="w-5 h-5 text-[#3535D9] shrink-0 mt-0.5" />
                      <div className="space-y-1">
                        <h3 className="text-sm font-semibold text-white">Correo Electrónico</h3>
                        <p className="text-xs text-[#E5E7EB]/80">{siteConfig.contactEmail}</p>
                      </div>
                    </div>

                    <div className="flex items-start gap-3.5 pt-4 border-t border-white/10">
                      <Clock className="w-5 h-5 text-[#3535D9] shrink-0 mt-0.5" />
                      <div className="space-y-1">
                        <h3 className="text-sm font-semibold text-white">Horario de Atención</h3>
                        <p className="text-xs text-[#E5E7EB]/80">{siteConfig.businessHours}</p>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="lg:col-span-7">
                  <form
                    onSubmit={handleContactSubmit}
                    noValidate
                    className="bg-[#10102D] border border-white/10 rounded-xl p-6 sm:p-8 space-y-5"
                  >
                    <div className="border-b border-white/10 pb-4">
                      <h2 className="text-lg font-bold text-white">
                        Formulario de Consulta Técnica y Solicitud de Servicios
                      </h2>
                      <p className="text-xs text-[#E5E7EB]/75 mt-1">
                        Completa todos los campos. Si has iniciado sesión con Google, tu consulta
                        queda respaldada de forma segura en Firestore.
                      </p>
                    </div>

                    {formSuccess && (
                      <div className="p-4 rounded-lg bg-emerald-950/60 border border-emerald-500/40 flex items-start gap-3 text-xs sm:text-sm text-emerald-200">
                        <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5" />
                        <span>{formSuccess}</span>
                      </div>
                    )}

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label
                          htmlFor="contact-name"
                          className="block text-xs font-medium text-[#E5E7EB] mb-1.5"
                        >
                          Nombre completo o taller
                        </label>
                        <input
                          id="contact-name"
                          type="text"
                          value={senderName}
                          onChange={(e) => setSenderName(e.target.value)}
                          placeholder="Ej. Laboratorio Técnico GSM"
                          className="w-full px-3.5 py-2.5 text-sm bg-[#080914] border border-white/15 focus:border-[#3535D9] rounded-lg text-white outline-none"
                        />
                        {formErrors.senderName && (
                          <p className="text-xs text-red-400 mt-1">{formErrors.senderName}</p>
                        )}
                      </div>

                      <div>
                        <label
                          htmlFor="contact-email"
                          className="block text-xs font-medium text-[#E5E7EB] mb-1.5"
                        >
                          Correo electrónico
                        </label>
                        <input
                          id="contact-email"
                          type="email"
                          value={senderEmail}
                          onChange={(e) => setSenderEmail(e.target.value)}
                          placeholder="tecnico@ejemplo.com"
                          className="w-full px-3.5 py-2.5 text-sm bg-[#080914] border border-white/15 focus:border-[#3535D9] rounded-lg text-white outline-none"
                        />
                        {formErrors.senderEmail && (
                          <p className="text-xs text-red-400 mt-1">{formErrors.senderEmail}</p>
                        )}
                      </div>
                    </div>

                    <div>
                      <label
                        htmlFor="contact-subject"
                        className="block text-xs font-medium text-[#E5E7EB] mb-1.5"
                      >
                        Asunto (Herramienta, Licencia o Servicio)
                      </label>
                      <input
                        id="contact-subject"
                        type="text"
                        value={subject}
                        onChange={(e) => setSubject(e.target.value)}
                        placeholder="Ej. Consulta de licencia anual o servicio de liberación"
                        className="w-full px-3.5 py-2.5 text-sm bg-[#080914] border border-white/15 focus:border-[#3535D9] rounded-lg text-white outline-none"
                      />
                      {formErrors.subject && (
                        <p className="text-xs text-red-400 mt-1">{formErrors.subject}</p>
                      )}
                    </div>

                    <div>
                      <label
                        htmlFor="contact-message"
                        className="block text-xs font-medium text-[#E5E7EB] mb-1.5"
                      >
                        Mensaje y detalles técnicos
                      </label>
                      <textarea
                        id="contact-message"
                        rows={4}
                        value={message}
                        onChange={(e) => setMessage(e.target.value)}
                        placeholder="Describe el modelo, herramienta, número de serie (S/N) o consulta técnica..."
                        className="w-full px-3.5 py-2.5 text-sm bg-[#080914] border border-white/15 focus:border-[#3535D9] rounded-lg text-white outline-none"
                      />
                      {formErrors.message && (
                        <p className="text-xs text-red-400 mt-1">{formErrors.message}</p>
                      )}
                    </div>

                    <div>
                      <label className="flex items-start gap-2.5 text-xs text-[#E5E7EB]/85 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={ownershipConfirmed}
                          onChange={(e) => setOwnershipConfirmed(e.target.checked)}
                          className="mt-0.5 h-4 w-4 accent-[#3535D9]"
                        />
                        <span>
                          Confirmo que cualquier servicio técnico solicitado se realizará sobre
                          dispositivos cuya propiedad o autorización legítima puede verificarse, y
                          acepto la{' '}
                          <button
                            type="button"
                            onClick={() => setActiveLegalPageId('privacidad')}
                            className="underline text-white hover:text-[#3535D9] cursor-pointer"
                          >
                            Política de privacidad
                          </button>
                          .
                        </span>
                      </label>
                      {formErrors.ownershipConfirmed && (
                        <p className="text-xs text-red-400 mt-1">{formErrors.ownershipConfirmed}</p>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center justify-end gap-3 pt-2">
                      <button
                        type="submit"
                        className="px-6 py-3 text-xs font-bold text-white bg-[#3535D9] hover:bg-[#2929B8] rounded-lg transition-colors cursor-pointer"
                      >
                        Enviar consulta validada
                      </button>
                    </div>
                  </form>
                </div>
              </div>
            </div>
          </section>
        )}
      </main>

      {/* PIE DE PÁGINA (FOOTER) */}
      <footer className="bg-[#10102D] border-t border-white/10 text-[#E5E7EB] pt-12 pb-10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 gap-10">
            <div className="lg:col-span-4 space-y-4">
              <div className="flex items-center gap-3">
                <ServisoftLogoMark size={38} />
                <span className="text-lg font-extrabold text-white tracking-tight">
                  SERVISOFT GSM
                </span>
              </div>
              <p className="text-xs sm:text-sm text-[#E5E7EB]/80 leading-relaxed">
                Centro profesional de herramientas de software, licencias digitales, recursos
                técnicos y servicios especializados de liberación, desbloqueo y mantenimiento para
                técnicos de telefonía móvil (Beta .1 Android, PC, Mac y iPhone).
              </p>
              <div className="text-xs text-[#E5E7EB]/70 space-y-1">
                <p>Soporte: {siteConfig.contactEmail}</p>
                <p>WhatsApp: +{siteConfig.whatsappNumber} [Demo Editable]</p>
                <p>
                  Cookies Analíticas:{' '}
                  {activeCookieState.analyticsActive ? 'Autorizadas' : 'Bloqueadas'}
                </p>
              </div>
            </div>

            <div className="lg:col-span-3 space-y-3">
              <h3 className="text-xs font-bold text-white tracking-wider">
                Apartados de la Plataforma
              </h3>
              <ul className="space-y-2 text-xs text-[#E5E7EB]/80">
                {APP_SECTIONS.map((sec) => (
                  <li key={sec.id}>
                    <button
                      type="button"
                      onClick={() => navigateToSection(sec.id)}
                      className="hover:text-white hover:underline transition-colors cursor-pointer"
                    >
                      {sec.label}
                    </button>
                  </li>
                ))}
              </ul>
            </div>

            <div className="lg:col-span-5 space-y-3">
              <h3 className="text-xs font-bold text-white tracking-wider">
                10 Apartados Legales (Web + Requisitos Orión Store)
              </h3>
              <ul className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs text-[#E5E7EB]/80">
                {LEGAL_DOCUMENTS.map((docItem) => (
                  <li key={docItem.id}>
                    <button
                      type="button"
                      onClick={() => {
                        setActiveLegalPageId(docItem.id);
                        window.scrollTo({ top: 0, behavior: 'smooth' });
                      }}
                      className="text-left hover:text-white hover:underline transition-colors cursor-pointer"
                    >
                      {docItem.number}. {docItem.title}
                    </button>
                  </li>
                ))}
              </ul>
              <div className="pt-2">
                <button
                  type="button"
                  onClick={() => setIsCookieModalOpen(true)}
                  className="inline-flex items-center gap-1.5 text-xs text-white font-semibold hover:text-[#3535D9] underline cursor-pointer"
                >
                  <Sliders className="w-3.5 h-3.5" />
                  <span>Modificar preferencias de cookies</span>
                </button>
              </div>
            </div>
          </div>

          <div className="pt-6 border-t border-white/10 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-[#E5E7EB]/70">
            <p>© 2026 Servisoft GSM · Release v0.1.0-beta.1. Todos los derechos reservados.</p>
            <div className="flex flex-wrap items-center gap-4">
              <a
                href={siteConfig.socialLinks.telegram}
                target="_blank"
                rel="noopener noreferrer"
                className="hover:text-white"
              >
                Telegram
              </a>
              <a
                href={siteConfig.socialLinks.youtube}
                target="_blank"
                rel="noopener noreferrer"
                className="hover:text-white"
              >
                YouTube
              </a>
              <a
                href={siteConfig.socialLinks.instagram}
                target="_blank"
                rel="noopener noreferrer"
                className="hover:text-white"
              >
                Instagram
              </a>
            </div>
          </div>
        </div>
      </footer>

      {/* BARRA INFERIOR DE NAVEGACIÓN CON ICONOS PARA ANDROID / MÓVIL (Y ACCESO RÁPIDO) */}
      <nav
        aria-label="Barra inferior de navegación Android"
        className="fixed bottom-0 inset-x-0 z-40 bg-[#080914]/95 backdrop-blur-md border-t border-[#3535D9]/50 shadow-2xl"
      >
        <div className="max-w-3xl mx-auto grid grid-cols-6 h-16 px-1">
          {[
            { id: 'inicio' as AppSectionId, label: 'Inicio', icon: Home },
            { id: 'herramientas' as AppSectionId, label: 'Herramientas', icon: Wrench },
            { id: 'servicios' as AppSectionId, label: 'Servicios', icon: ShieldCheck },
            { id: 'licencias' as AppSectionId, label: 'Licencias', icon: CreditCard },
            { id: 'orion-beta' as AppSectionId, label: 'Beta .1', icon: Download },
          ].map((tab) => {
            const TabIcon = tab.icon;
            const active = activeSection === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => navigateToSection(tab.id)}
                className={`flex flex-col items-center justify-center gap-1 rounded-lg transition-colors cursor-pointer ${
                  active
                    ? 'text-white font-bold bg-[#3535D9]/25'
                    : 'text-[#E5E7EB]/70 hover:text-white'
                }`}
              >
                <TabIcon className={`w-5 h-5 ${active ? 'text-[#3535D9]' : ''}`} />
                <span className="text-[11px] leading-none truncate max-w-full px-1">
                  {tab.label}
                </span>
              </button>
            );
          })}

          <button
            type="button"
            onClick={() => setDrawerOpen(true)}
            aria-label="Abrir todos los apartados desde la barra inferior"
            className="flex flex-col items-center justify-center gap-1 rounded-lg text-[#E5E7EB]/70 hover:text-white transition-colors cursor-pointer"
          >
            <Menu className="w-5 h-5" />
            <span className="text-[11px] leading-none">Más</span>
          </button>
        </div>
      </nav>

      {/* Detail Modal for Tool or Tutorial */}
      {selectedDetailItem && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="item-detail-title"
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <div className="bg-[#10102D] border border-[#3535D9]/60 rounded-xl max-w-xl w-full p-6 space-y-5 shadow-2xl">
            <div className="flex items-start justify-between gap-4 border-b border-white/10 pb-4">
              <div>
                <div className="text-xs text-[#E5E7EB]/70">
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
                className="p-1.5 text-[#E5E7EB]/70 hover:text-white rounded-lg cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <p className="text-sm text-[#E5E7EB]/85 leading-relaxed">
              {selectedDetailItem.description}
            </p>

            <div className="p-4 rounded-lg bg-[#080914] border border-white/10 space-y-2">
              <h3 className="text-xs font-semibold text-white">
                Especificaciones y puntos clave:
              </h3>
              <ul className="space-y-1.5 text-xs text-[#E5E7EB]/85 list-disc list-inside">
                {selectedDetailItem.features.map((f) => (
                  <li key={f}>{f}</li>
                ))}
              </ul>
            </div>

            <div className="p-3.5 rounded-lg bg-[#080914] border border-[#3535D9]/40 text-xs text-[#E5E7EB]/80">
              Nota: Esta ficha corresponde a contenido de demostración editable. Todos los
              procedimientos y herramientas deben emplearse exclusivamente en dispositivos con
              propiedad o autorización verificada.
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-white/10">
              <span className="text-sm font-mono-tabular font-bold text-white">
                {selectedDetailItem.priceLabel}
              </span>
              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => setSelectedDetailItem(null)}
                  className="px-4 py-2 text-xs font-semibold text-[#E5E7EB] bg-[#080914] hover:bg-white/10 border border-white/15 rounded-lg cursor-pointer"
                >
                  Cerrar
                </button>
                <a
                  href={buildWhatsAppLink(
                    siteConfig.whatsappNumber,
                    `Hola Servisoft GSM, deseo más detalles sobre: ${selectedDetailItem.title}`
                  )}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#3535D9] hover:bg-[#2929B8] rounded-lg"
                >
                  <MessageCircle className="w-4 h-4" />
                  <span>Consultar por WhatsApp</span>
                </a>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Payment Gateway Readiness & License Order Modal */}
      {checkoutItem && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="checkout-modal-title"
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <div className="bg-[#10102D] border border-[#3535D9]/60 rounded-xl max-w-lg w-full p-6 space-y-5 shadow-2xl">
            <div className="flex items-center justify-between border-b border-white/10 pb-4">
              <div className="flex items-center gap-2.5">
                <CreditCard className="w-5 h-5 text-[#3535D9]" />
                <h2 id="checkout-modal-title" className="text-lg font-bold text-white">
                  Solicitud de Licencia / Módulo de Pago
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setCheckoutItem(null)}
                aria-label="Cerrar módulo de solicitud de licencia"
                className="p-1.5 text-[#E5E7EB]/70 hover:text-white rounded-lg cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-4 rounded-lg bg-[#080914] border border-white/10 space-y-1">
              <div className="text-xs text-[#E5E7EB]/70">{checkoutItem.category}</div>
              <div className="text-base font-bold text-white">{checkoutItem.title}</div>
              <div className="text-xs text-[#E5E7EB]/80 flex items-center justify-between pt-2">
                <span>Vigencia: {checkoutItem.durationLabel}</span>
                <strong className="font-mono-tabular text-white">{checkoutItem.priceLabel}</strong>
              </div>
            </div>

            {checkoutSubmitted ? (
              <div className="p-4 rounded-lg bg-emerald-950/60 border border-emerald-500/40 space-y-3 text-xs text-emerald-200">
                <div className="flex items-center gap-2 font-semibold text-white">
                  <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                  <span>Orden de licencia pre-registrada</span>
                </div>
                <p>
                  La estructura de orden está lista para conectar con pasarela de pagos (Stripe /
                  MercadoPago / PayPal) o finalizarse directamente con un asesor por WhatsApp.
                </p>
                <a
                  href={buildWhatsAppLink(
                    siteConfig.whatsappNumber,
                    `Hola Servisoft GSM, deseo activar la licencia: ${checkoutItem.title} (${checkoutItem.priceLabel}). S/N o Usuario: ${checkoutSerial}. Correo: ${checkoutEmail}`
                  )}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 px-4 py-2 bg-[#3535D9] text-white font-semibold rounded-lg"
                >
                  <MessageCircle className="w-4 h-4" />
                  <span>Enviar orden a WhatsApp para activación</span>
                </a>
              </div>
            ) : (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  setCheckoutSubmitted(true);
                }}
                className="space-y-4"
              >
                <div>
                  <label className="block text-xs text-[#E5E7EB] mb-1">
                    Usuario de la herramienta o Número de Serie (S/N de Box / Dongle)
                  </label>
                  <input
                    type="text"
                    required
                    value={checkoutSerial}
                    onChange={(e) => setCheckoutSerial(e.target.value)}
                    placeholder="Ej. SN-4829104 o usuario registrado"
                    className="w-full px-3.5 py-2 text-sm bg-[#080914] border border-white/20 rounded-lg text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs text-[#E5E7EB] mb-1">
                    Correo electrónico para recepción de licencia
                  </label>
                  <input
                    type="email"
                    required
                    value={checkoutEmail}
                    onChange={(e) => setCheckoutEmail(e.target.value)}
                    placeholder="tu-correo@taller.com"
                    className="w-full px-3.5 py-2 text-sm bg-[#080914] border border-white/20 rounded-lg text-white"
                  />
                </div>
                <div className="flex justify-end gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => setCheckoutItem(null)}
                    className="px-4 py-2 text-xs font-semibold text-[#E5E7EB] bg-[#080914] border border-white/15 rounded-lg cursor-pointer"
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    className="px-5 py-2 text-xs font-semibold text-white bg-[#3535D9] hover:bg-[#2929B8] rounded-lg cursor-pointer"
                  >
                    Continuar con la orden
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}

      {/* Live Speech-to-Speech Translation Modal (Gemini Live API) */}
      <LiveTranslatorModal
        isOpen={isTranslatorOpen}
        onClose={() => setIsTranslatorOpen(false)}
      />

      {/* Admin Panel Modal (Firestore CRUD for Tools, Services, Licenses, Tutorials & Config) */}
      <AdminPanelModal
        isOpen={isAdminOpen}
        onClose={() => setIsAdminOpen(false)}
        user={user}
        onSignIn={handleGoogleSignIn}
        onSignOut={handleGoogleSignOut}
        catalogItems={catalogItems}
        onSaveCatalogItem={handleSaveCatalogItem}
        onDeleteCatalogItem={handleDeleteCatalogItem}
        siteConfig={siteConfig}
        onSaveSiteConfig={handleSaveSiteConfig}
      />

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
