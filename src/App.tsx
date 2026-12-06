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
  Sparkles,
  FileCode,
  HelpCircle,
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
      'Selecciona la licencia, activación o paquete de créditos en la sección de Licencias, pulsa en "Solicitar o Comprar Licencia" e introduce los datos de tu cuenta o número de serie (S/N) del dongle/box. Puedes completar la solicitud mediante nuestro módulo preparado para pasarela de pago o directamente con un asesor por WhatsApp.',
  },
  {
    id: 'faq-3',
    question: '¿Cómo solicito un servicio de liberación?',
    answer:
      'En la sección de Servicios, elige "Liberación de teléfonos móviles" o el servicio técnico requerido y pulsa "Solicitar información por WhatsApp" o utiliza el formulario de contacto. Deberás indicar modelo, operador de origen y confirmar documentalmente la propiedad o autorización legítima sobre el dispositivo.',
  },
  {
    id: 'faq-4',
    question: '¿Qué métodos de pago están disponibles?',
    answer:
      'La plataforma cuenta con estructura preparada para pasarelas de pago online (tarjeta bancaria, transferencias locales y billeteras digitales según jurisdicción). Los métodos específicos y divisas son configurables desde el Panel de Administración.',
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
      'Puedes comunicarte de forma inmediata pulsando cualquiera de los botones destacados de WhatsApp en la página, enviando un mensaje desde el Formulario de Contacto validado o escribiendo a nuestro correo electrónico oficial dentro del horario de atención.',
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

  // Filters & Search
  const [toolCategory, setToolCategory] = useState<string>('Todas');
  const [toolSearch, setToolSearch] = useState<string>('');
  const [licenseCategory, setLicenseCategory] = useState<string>('Todas');
  const [tutorialCategory, setTutorialCategory] = useState<string>('Todos');
  const [tutorialSearch, setTutorialSearch] = useState<string>('');

  // Navigation & Modals
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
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

  // If user is viewing one of the 7 independent legal pages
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
    <div className="min-h-screen bg-[#080914] text-white flex flex-col selection:bg-[#3535D9] selection:text-white">
      {/* 2. ENCABEZADO (HEADER) - Strict 3-Zone Top Bar Contract */}
      <header className="sticky top-0 z-30 bg-[#080914]/90 backdrop-blur-md border-b border-white/10">
        <div className="max-w-7xl mx-auto flex items-center justify-between gap-8 px-4 sm:px-6 lg:px-8 h-16">
          {/* Zone 1: Single Brand Lockup */}
          <a
            href="#inicio"
            className="inline-flex items-center gap-2.5 text-lg font-extrabold tracking-tight text-white whitespace-nowrap shrink-0"
          >
            <ServisoftLogoMark size={32} />
            <span>SERVISOFT GSM</span>
          </a>

          {/* Zone 2: Concise single-line navigation links */}
          <nav
            aria-label="Navegación principal"
            className="hidden md:flex items-center gap-6 text-sm font-medium text-[#E5E7EB]"
          >
            <a
              href="#herramientas"
              className="hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              Herramientas
            </a>
            <a
              href="#servicios"
              className="hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              Servicios
            </a>
            <a
              href="#licencias"
              className="hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              Licencias
            </a>
            <a
              href="#tutoriales"
              className="hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              Tutoriales
            </a>
            <a
              href="#faq"
              className="hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              Preguntas frecuentes
            </a>
            <a
              href="#contacto"
              className="hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              Contacto
            </a>
          </nav>

          {/* Zone 3: 1 Primary Action (WhatsApp CTA) + Mobile Hamburger */}
          <div className="flex items-center gap-3 shrink-0">
            <a
              href={buildWhatsAppLink(
                siteConfig.whatsappNumber,
                'Hola Servisoft GSM, deseo consultar sobre herramientas, licencias y servicios técnicos.'
              )}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-[#3535D9] hover:bg-[#2929B8] rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              <MessageCircle className="w-4 h-4" />
              <span>WhatsApp Directo</span>
            </a>

            <button
              type="button"
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              aria-label={mobileMenuOpen ? 'Cerrar menú móvil' : 'Abrir menú móvil'}
              aria-expanded={mobileMenuOpen}
              className="md:hidden p-2 text-[#E5E7EB] hover:text-white rounded-lg cursor-pointer"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {/* Mobile Navigation Menu */}
        {mobileMenuOpen && (
          <nav
            aria-label="Navegación móvil"
            className="md:hidden bg-[#10102D] border-b border-white/10 px-4 py-4 space-y-2"
          >
            {[
              { href: '#inicio', label: 'Inicio' },
              { href: '#herramientas', label: 'Herramientas' },
              { href: '#servicios', label: 'Servicios' },
              { href: '#licencias', label: 'Licencias' },
              { href: '#tutoriales', label: 'Tutoriales' },
              { href: '#faq', label: 'Preguntas frecuentes' },
              { href: '#contacto', label: 'Contacto' },
            ].map((link) => (
              <a
                key={link.href}
                href={link.href}
                onClick={() => setMobileMenuOpen(false)}
                className="block px-3 py-2 text-sm font-medium text-[#E5E7EB] hover:text-white hover:bg-white/5 rounded-lg"
              >
                {link.label}
              </a>
            ))}
          </nav>
        )}
      </header>

      <main className="flex-1">
        {/* 3. SECCIÓN PRINCIPAL (HERO) */}
        <section
          id="inicio"
          className="relative overflow-hidden border-b border-white/10 bg-gradient-to-b from-[#10102D] via-[#080914] to-[#080914] pt-10 pb-16 lg:py-20"
        >
          {/* Subtle Electric Blue Ambient Radial Illumination */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-36 left-1/4 w-[520px] h-[520px] rounded-full bg-[#3535D9]/15 blur-3xl"
          />

          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
            {/* Workspace Utility Strip (Admin CRUD, Live Speech Translation & Demo Notice) */}
            <div className="flex flex-wrap items-center justify-between gap-4 pb-6 border-b border-white/10">
              <div className="flex items-center gap-2 text-xs text-[#E5E7EB]/80">
                <span>Identidad Visual Oficial Servisoft GSM</span>
                <span aria-hidden="true">·</span>
                <span>Contenido Demo Editable</span>
                <span aria-hidden="true">·</span>
                <span>
                  Cookies Analíticas:{' '}
                  {activeCookieState.analyticsActive ? 'Autorizadas' : 'Bloqueadas'}
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => setIsTranslatorOpen(true)}
                  className="inline-flex items-center gap-2 px-3.5 py-1.5 text-xs font-semibold bg-[#10102D] hover:bg-[#3535D9] text-white border border-[#3535D9]/60 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Languages className="w-4 h-4 text-[#3535D9]" />
                  <span>Traductor de Voz GSM en Vivo</span>
                </button>

                <button
                  type="button"
                  onClick={() => setIsAdminOpen(true)}
                  className="inline-flex items-center gap-2 px-3.5 py-1.5 text-xs font-semibold bg-[#10102D] hover:bg-white/10 text-[#E5E7EB] border border-white/20 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Sliders className="w-4 h-4 text-[#3535D9]" />
                  <span>Panel Admin (Editar Catálogo y Precios)</span>
                </button>
              </div>
            </div>

            {/* Hero 2-Column Split */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-stretch">
              <div className="lg:col-span-7 flex flex-col justify-center space-y-6">
                <div className="inline-flex items-center gap-3">
                  <ServisoftLogoMark size={48} />
                  <div className="text-xs text-[#E5E7EB]/80">
                    <span>Soluciones Profesionales para Laboratorios y Técnicos</span>
                    <span aria-hidden="true"> · </span>
                    <span>Software, Firmware y Licencias</span>
                  </div>
                </div>

                <h1
                  className="font-extrabold tracking-tight text-white"
                  style={{ fontSize: 'clamp(2.25rem, 4vw, 3.75rem)', lineHeight: 1.08 }}
                >
                  SERVISOFT GSM
                </h1>

                <p className="text-lg sm:text-xl font-semibold text-[#E5E7EB] max-w-2xl">
                  Tu centro de herramientas, soluciones y servicios profesionales para el mundo GSM.
                </p>

                <p className="text-sm sm:text-base text-[#E5E7EB]/80 leading-relaxed max-w-2xl">
                  Encuentra herramientas especializadas, soluciones de software, licencias,
                  servicios de liberación y desbloqueo, recursos técnicos y todo lo que necesitas
                  para llevar tus trabajos de reparación y mantenimiento al siguiente nivel.
                </p>

                <div className="flex flex-wrap items-center gap-4 pt-2">
                  <a
                    href="#herramientas"
                    className="inline-flex items-center gap-2 px-6 py-3.5 text-sm font-bold text-white bg-[#3535D9] hover:bg-[#2929B8] rounded-lg transition-colors whitespace-nowrap shrink-0"
                  >
                    <span>EXPLORAR HERRAMIENTAS</span>
                    <ArrowRight className="w-4 h-4" />
                  </a>

                  <a
                    href={buildWhatsAppLink(
                      siteConfig.whatsappNumber,
                      'Hola Servisoft GSM, necesito asesoramiento sobre herramientas y servicios GSM.'
                    )}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 px-6 py-3.5 text-sm font-bold text-white bg-[#10102D] hover:bg-white/10 border border-[#3535D9]/60 rounded-lg transition-colors whitespace-nowrap shrink-0"
                  >
                    <MessageCircle className="w-4 h-4 text-[#3535D9]" />
                    <span>CONTACTAR POR WHATSAPP</span>
                  </a>
                </div>

                <div className="pt-4 border-t border-white/10 flex flex-wrap items-center gap-3 text-xs text-[#E5E7EB]/75">
                  <span>7 Categorías de Herramientas</span>
                  <span aria-hidden="true">·</span>
                  <span>9 Servicios con Verificación Legal</span>
                  <span aria-hidden="true">·</span>
                  <span>Licencias y Créditos Digitales</span>
                  <span aria-hidden="true">·</span>
                  <span>Biblioteca Técnica</span>
                </div>
              </div>

              {/* Hero Visual Carrier (16:9 / Stretch Card with Resilient Fallback) */}
              <div className="lg:col-span-5 flex">
                <div className="relative w-full rounded-xl overflow-hidden border border-[#3535D9]/40 bg-[#10102D] flex flex-col justify-end min-h-[320px]">
                  {!heroImgFailed ? (
                    <img
                      src={HERO_IMAGE_PATH}
                      alt="Laboratorio de diagnóstico GSM y programación de firmware Servisoft GSM"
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
                      <span>ARQUITECTURA GSM</span>
                      <span aria-hidden="true"> · </span>
                      <span>FIRMWARE &amp; DIAGNÓSTICO</span>
                    </div>
                    <p className="text-sm font-semibold text-white">
                      Infraestructura técnica para diagnóstico de placa, mantenimiento de software y
                      gestión de licencias oficiales.
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 4. SECCIÓN DE HERRAMIENTAS */}
        <section id="herramientas" className="py-16 lg:py-24 border-b border-white/10 bg-[#080914]">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
            <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
              <div className="space-y-3 max-w-2xl">
                <div className="text-xs text-[#E5E7EB]/70">
                  <span>Catálogo Técnico Especializado</span>
                  <span aria-hidden="true"> · </span>
                  <span>Contenido de Demostración Editable</span>
                </div>
                <h2 className="text-2xl sm:text-3xl font-bold text-white">
                  Catálogo de Herramientas GSM y Software
                </h2>
                <p className="text-sm sm:text-base text-[#E5E7EB]/80">
                  Explora nuestras soluciones organizadas por especialidad técnica. Todas las fichas
                  están identificadas como contenido de demostración y pueden editarse desde el
                  Panel de Administración.
                </p>
              </div>

              {/* Functional Search Bar for Tools */}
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

            {/* Interactive Category Filter Controls (7 Required Categories) */}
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

            {/* Tools Grid */}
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
                            <a
                              href="#contacto"
                              onClick={() => {
                                setSubject(`Solicitud de herramienta: ${tool.title}`);
                              }}
                              className="px-3 py-2 text-xs font-semibold text-center text-white bg-[#3535D9] hover:bg-[#2929B8] rounded-lg transition-colors whitespace-nowrap shrink-0"
                            >
                              Solicitar servicio
                            </a>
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

        {/* 5. SECCIÓN DE SERVICIOS */}
        <section
          id="servicios"
          className="py-16 lg:py-24 border-b border-white/10 bg-gradient-to-b from-[#080914] via-[#10102D]/50 to-[#080914]"
        >
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
            <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
              <div className="space-y-3 max-w-2xl">
                <div className="text-xs text-[#E5E7EB]/70">
                  <span>Soluciones de Laboratorio y Servidor</span>
                  <span aria-hidden="true"> · </span>
                  <span>9 Especialidades</span>
                </div>
                <h2 className="text-2xl sm:text-3xl font-bold text-white">
                  Servicios Técnicos Especializados GSM
                </h2>
                <p className="text-sm sm:text-base text-[#E5E7EB]/80">
                  Asistencia profesional para talleres y particulares en liberación, desbloqueo,
                  restauración de sistema operativo, actualización de firmware y diagnóstico.
                </p>
              </div>

              {/* Mandatory Legal Verification Notice */}
              <div className="p-4 rounded-xl bg-[#10102D] border border-[#3535D9]/50 max-w-md text-xs text-[#E5E7EB] space-y-1">
                <div className="flex items-center gap-2 text-white font-semibold">
                  <ShieldCheck className="w-4 h-4 text-[#3535D9] shrink-0" />
                  <span>Compromiso de Cumplimiento y Titularidad</span>
                </div>
                <p className="text-[#E5E7EB]/80 leading-relaxed">
                  Todos los servicios se realizan exclusivamente sobre dispositivos cuya propiedad o
                  autorización legítima pueda verificarse, respetando las restricciones legales y de
                  los fabricantes.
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
                      <span>0{idx + 1}. {srv.category}</span>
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

        {/* 6. SECCIÓN DE LICENCIAS */}
        <section id="licencias" className="py-16 lg:py-24 border-b border-white/10 bg-[#080914]">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
            <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
              <div className="space-y-3 max-w-2xl">
                <div className="text-xs text-[#E5E7EB]/70">
                  <span>Activaciones, Renovaciones y Créditos</span>
                  <span aria-hidden="true"> · </span>
                  <span>Precios Editables</span>
                </div>
                <h2 className="text-2xl sm:text-3xl font-bold text-white">
                  Licencias de Software y Servicios Digitales
                </h2>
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

            {/* License Categories Filter */}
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

        {/* 7. SECCIÓN DE TUTORIALES Y RECURSOS */}
        <section
          id="tutoriales"
          className="py-16 lg:py-24 border-b border-white/10 bg-gradient-to-b from-[#080914] via-[#10102D]/40 to-[#080914]"
        >
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
            <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
              <div className="space-y-3 max-w-2xl">
                <div className="text-xs text-[#E5E7EB]/70">
                  <span>Biblioteca de Contenido Técnico</span>
                  <span aria-hidden="true"> · </span>
                  <span>Guías y Documentación</span>
                </div>
                <h2 className="text-2xl sm:text-3xl font-bold text-white">
                  Tutoriales y Recursos para Técnicos GSM
                </h2>
                <p className="text-sm sm:text-base text-[#E5E7EB]/80">
                  Consulta procedimientos de instalación de herramientas, configuración de drivers,
                  diagnóstico de errores de comunicación y boletines de actualización.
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

            {/* Tutorial Category Filter */}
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
                      <p className="text-sm text-[#E5E7EB]/80 leading-relaxed">{tut.description}</p>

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

        {/* 8. SECCIÓN DE VENTAJAS: ¿POR QUÉ ELEGIR SERVISOFT GSM? */}
        <section className="py-16 lg:py-24 border-b border-white/10 bg-[#080914]">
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
                Diseñamos nuestra plataforma pensando en la precisión, rapidez y seguridad jurídica
                que requiere el técnico de telefonía móvil moderno.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
              {ADVANTAGES_LIST.map((adv) => {
                const AdvIcon = adv.icon;
                return (
                  <div
                    key={adv.number}
                    className="bg-[#10102D] border border-white/10 rounded-xl p-6 space-y-4 hover:-translate-y-0.5 transition-transform duration-150"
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
                    <p className="text-sm text-[#E5E7EB]/80 leading-relaxed">{adv.description}</p>
                  </div>
                );
              })}
            </div>

            {/* Asymmetric Visual Showcase Strip with Generated Hardware & Licensing Imagery */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch pt-4">
              <div className="lg:col-span-7 relative rounded-xl overflow-hidden border border-white/10 bg-[#10102D] min-h-[260px] flex flex-col justify-end">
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

              <div className="lg:col-span-5 relative rounded-xl overflow-hidden border border-white/10 bg-[#10102D] min-h-[260px] flex flex-col justify-end">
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

        {/* 10. PREGUNTAS FRECUENTES (FAQ) */}
        <section
          id="faq"
          className="py-16 lg:py-24 border-b border-white/10 bg-gradient-to-b from-[#080914] via-[#10102D]/30 to-[#080914]"
        >
          <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
            <div className="space-y-3 text-center">
              <div className="text-xs text-[#E5E7EB]/70">
                <span>Centro de Respuestas Rápidas</span>
                <span aria-hidden="true"> · </span>
                <span>Soporte al Técnico</span>
              </div>
              <h2 className="text-2xl sm:text-3xl font-bold text-white">
                Preguntas Frecuentes (FAQ)
              </h2>
              <p className="text-sm sm:text-base text-[#E5E7EB]/80">
                Resolvemos las dudas más habituales sobre adquisición de licencias, requisitos de
                liberación y canales de soporte.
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

        {/* 9. CONTACTO Y SOPORTE */}
        <section id="contacto" className="py-16 lg:py-24 bg-[#080914]">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
              {/* Left Column: Direct Channels & Schedule */}
              <div className="lg:col-span-5 space-y-6">
                <div className="space-y-3">
                  <div className="text-xs text-[#E5E7EB]/70">
                    <span>Canales de Atención</span>
                    <span aria-hidden="true"> · </span>
                    <span>Datos Editables en Panel Admin</span>
                  </div>
                  <h2 className="text-2xl sm:text-3xl font-bold text-white">
                    Contacto y Soporte Técnico
                  </h2>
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
                      <h3 className="text-sm font-semibold text-white">Atención Directa WhatsApp</h3>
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

                  <div className="pt-4 border-t border-white/10 space-y-2">
                    <h3 className="text-xs font-semibold text-white">
                      Redes Sociales y Canales Técnicos (Demo Editable)
                    </h3>
                    <div className="flex flex-wrap items-center gap-4 text-xs text-[#E5E7EB]/80">
                      <a
                        href={siteConfig.socialLinks.telegram}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="hover:text-white underline"
                      >
                        Canal Telegram
                      </a>
                      <a
                        href={siteConfig.socialLinks.youtube}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="hover:text-white underline"
                      >
                        YouTube Tutoriales
                      </a>
                      <a
                        href={siteConfig.socialLinks.instagram}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="hover:text-white underline"
                      >
                        Instagram Oficial
                      </a>
                    </div>
                  </div>
                </div>
              </div>

              {/* Right Column: Validated Contact & Request Form */}
              <div className="lg:col-span-7">
                <form
                  onSubmit={handleContactSubmit}
                  noValidate
                  className="bg-[#10102D] border border-white/10 rounded-xl p-6 sm:p-8 space-y-5"
                >
                  <div className="border-b border-white/10 pb-4">
                    <h3 className="text-lg font-bold text-white">
                      Formulario de Consulta Técnica y Solicitud de Servicios
                    </h3>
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
      </main>

      {/* 12. PIE DE PÁGINA (FOOTER) */}
      <footer className="bg-[#10102D] border-t border-white/10 text-[#E5E7EB] pt-14 pb-10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-12">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 gap-10">
            {/* Column 1: Brand & Description */}
            <div className="lg:col-span-4 space-y-4">
              <div className="flex items-center gap-3">
                <ServisoftLogoMark size={36} />
                <span className="text-lg font-extrabold text-white tracking-tight">
                  SERVISOFT GSM
                </span>
              </div>
              <p className="text-xs sm:text-sm text-[#E5E7EB]/80 leading-relaxed">
                Centro profesional de herramientas de software, licencias digitales, recursos
                técnicos y servicios especializados de liberación, desbloqueo y mantenimiento para
                técnicos de telefonía móvil.
              </p>
              <div className="text-xs text-[#E5E7EB]/70 space-y-1">
                <p>Soporte: {siteConfig.contactEmail}</p>
                <p>WhatsApp: +{siteConfig.whatsappNumber} [Demo Editable]</p>
              </div>
            </div>

            {/* Column 2: Navigation Links */}
            <div className="lg:col-span-2 space-y-3">
              <h3 className="text-xs font-bold text-white tracking-wider">Navegación</h3>
              <ul className="space-y-2 text-xs text-[#E5E7EB]/80">
                <li>
                  <a href="#inicio" className="hover:text-white transition-colors">
                    Inicio
                  </a>
                </li>
                <li>
                  <a href="#herramientas" className="hover:text-white transition-colors">
                    Herramientas
                  </a>
                </li>
                <li>
                  <a href="#servicios" className="hover:text-white transition-colors">
                    Servicios
                  </a>
                </li>
                <li>
                  <a href="#licencias" className="hover:text-white transition-colors">
                    Licencias
                  </a>
                </li>
                <li>
                  <a href="#tutoriales" className="hover:text-white transition-colors">
                    Tutoriales
                  </a>
                </li>
                <li>
                  <a href="#faq" className="hover:text-white transition-colors">
                    Preguntas frecuentes
                  </a>
                </li>
                <li>
                  <a href="#contacto" className="hover:text-white transition-colors">
                    Contacto
                  </a>
                </li>
              </ul>
            </div>

            {/* Column 3: Service Categories */}
            <div className="lg:col-span-3 space-y-3">
              <h3 className="text-xs font-bold text-white tracking-wider">
                Categorías de Servicios
              </h3>
              <ul className="space-y-2 text-xs text-[#E5E7EB]/80">
                <li>
                  <a href="#servicios" className="hover:text-white transition-colors">
                    Liberación de teléfonos móviles
                  </a>
                </li>
                <li>
                  <a href="#servicios" className="hover:text-white transition-colors">
                    Desbloqueo con verificación legal
                  </a>
                </li>
                <li>
                  <a href="#servicios" className="hover:text-white transition-colors">
                    Soluciones FRP autorizadas
                  </a>
                </li>
                <li>
                  <a href="#servicios" className="hover:text-white transition-colors">
                    Reparación de sistema operativo
                  </a>
                </li>
                <li>
                  <a href="#servicios" className="hover:text-white transition-colors">
                    Actualización de firmware
                  </a>
                </li>
                <li>
                  <a href="#servicios" className="hover:text-white transition-colors">
                    Diagnóstico y soporte técnico
                  </a>
                </li>
              </ul>
            </div>

            {/* Column 4: All 7 Independent Legal Pages + Cookie Preferences Link */}
            <div className="lg:col-span-3 space-y-3">
              <h3 className="text-xs font-bold text-white tracking-wider">
                Apartados Legales y Privacidad
              </h3>
              <ul className="space-y-2 text-xs text-[#E5E7EB]/80">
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
                      {docItem.title}
                    </button>
                  </li>
                ))}
                <li className="pt-1">
                  <button
                    type="button"
                    onClick={() => setIsCookieModalOpen(true)}
                    className="inline-flex items-center gap-1.5 text-white font-semibold hover:text-[#3535D9] underline cursor-pointer"
                  >
                    <Sliders className="w-3.5 h-3.5" />
                    <span>Modificar preferencias de cookies</span>
                  </button>
                </li>
              </ul>
            </div>
          </div>

          <div className="pt-8 border-t border-white/10 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-[#E5E7EB]/70">
            <p>© 2026 Servisoft GSM. Todos los derechos reservados.</p>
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
