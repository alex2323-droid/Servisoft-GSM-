/**
 * Pure domain logic, validation constraints (synced with firebase-blueprint.json),
 * and demonstration catalog seed data for Servisoft GSM.
 */

export type CatalogItemType = 'tool' | 'service' | 'license' | 'tutorial';
export type AvailabilityStatus = 'available' | 'consultation' | 'maintenance';

export interface CatalogItemRecord {
  id: string;
  itemType: CatalogItemType;
  title: string;
  category: string;
  description: string;
  features: string[];
  priceLabel: string;
  durationLabel: string;
  availability: AvailabilityStatus;
  ctaMode: 'license' | 'service' | 'guide';
  isDemo: boolean;
  isPublic: boolean;
  authorId: string;
}

export interface SiteConfigRecord {
  whatsappNumber: string;
  contactEmail: string;
  businessHours: string;
  legalEntityName: string;
  legalJurisdiction: string;
  legalTaxId: string;
  legalAddress: string;
  socialLinks: {
    telegram: string;
    youtube: string;
    instagram: string;
  };
}

export interface ContactFormInput {
  senderName: string;
  senderEmail: string;
  subject: string;
  message: string;
  ownershipConfirmed: boolean;
}

export interface ContactValidationResult {
  valid: boolean;
  errors: {
    senderName?: string;
    senderEmail?: string;
    subject?: string;
    message?: string;
    ownershipConfirmed?: string;
  };
}

export interface CookiePreferences {
  decided: boolean;
  necessary: true;
  statistics: boolean;
  marketing: boolean;
  updatedAt: string;
}

// Validation constants synchronized verbatim with firebase-blueprint.json
export const BLUEPRINT_CONSTRAINTS = {
  ID_PATTERN: /^[a-zA-Z0-9_\-]+$/,
  ID_MAX_LEN: 128,
  TITLE_MIN_LEN: 2,
  TITLE_MAX_LEN: 120,
  CATEGORY_MIN_LEN: 2,
  CATEGORY_MAX_LEN: 80,
  DESCRIPTION_MIN_LEN: 5,
  DESCRIPTION_MAX_LEN: 600,
  PRICE_MIN_LEN: 1,
  PRICE_MAX_LEN: 60,
  DURATION_MIN_LEN: 1,
  DURATION_MAX_LEN: 60,
  SENDER_NAME_MIN: 2,
  SENDER_NAME_MAX: 100,
  SENDER_EMAIL_MIN: 5,
  SENDER_EMAIL_MAX: 120,
  SUBJECT_MIN: 3,
  SUBJECT_MAX: 140,
  MESSAGE_MIN: 10,
  MESSAGE_MAX: 1200,
} as const;

export const TOOL_CATEGORIES = [
  'Todas',
  'Herramientas GSM',
  'Herramientas FRP',
  'Herramientas de diagnóstico',
  'Herramientas de reparación de software',
  'Herramientas de firmware',
  'Herramientas de gestión de dispositivos',
  'Herramientas de servicio técnico',
] as const;

export const TUTORIAL_CATEGORIES = [
  'Todos',
  'Tutoriales GSM',
  'Guías de software',
  'Instalación de herramientas',
  'Solución de errores',
  'Actualizaciones',
  'Consejos para técnicos',
] as const;

export const LICENSE_CATEGORIES = [
  'Todas',
  'Licencias originales',
  'Activaciones de herramientas',
  'Renovaciones',
  'Créditos para plataformas',
  'Suscripciones',
  'Servicios digitales',
] as const;

export const INITIAL_SITE_CONFIG: SiteConfigRecord = {
  whatsappNumber: '00000000000',
  contactEmail: 'contacto@servisoftgsm.demo',
  businessHours: 'Lunes a Sábado · 09:00 a 19:00 (Horario Demo Editable)',
  legalEntityName: 'SERVISOFT GSM [Denominación Social Editable]',
  legalJurisdiction: 'Jurisdicción / País Editable en Panel Admin',
  legalTaxId: 'ID-FISCAL-DEMO-0000',
  legalAddress: 'Dirección Fiscal de Demostración · Editable en Panel de Administración',
  socialLinks: {
    telegram: 'https://t.me/servisoftgsm_demo',
    youtube: 'https://youtube.com/@servisoftgsm_demo',
    instagram: 'https://instagram.com/servisoftgsm_demo',
  },
};

export const INITIAL_CATALOG_ITEMS: CatalogItemRecord[] = [
  // 1. HERRAMIENTAS (7 categories)
  {
    id: 'tool-gsm-core',
    itemType: 'tool',
    title: 'Módulo Multimarca GSM [DEMO]',
    category: 'Herramientas GSM',
    description:
      'Ficha de demostración editable: plataforma técnica para lectura de información de banda base, respaldo de calibración RF y mantenimiento multimarca.',
    features: [
      'Lectura de parámetros de red y calibración',
      'Soporte para arquitecturas ARM modernas',
      'Registro detallado de operaciones de taller',
    ],
    priceLabel: 'Precio Demo (Editable)',
    durationLabel: 'Licencia 12 Meses [Demo]',
    availability: 'available',
    ctaMode: 'license',
    isDemo: true,
    isPublic: true,
    authorId: 'demo_seed',
  },
  {
    id: 'tool-frp-auth',
    itemType: 'tool',
    title: 'Utilidad de Restablecimiento Autorizado FRP [DEMO]',
    category: 'Herramientas FRP',
    description:
      'Ficha de demostración editable: asistente de servicio técnico para gestión de protección de restablecimiento de fábrica en equipos con propiedad verificada.',
    features: [
      'Protocolo de verificación documental previo',
      'Modo ADB, Fastboot y MTP diagnóstico',
      'Generación de acta de servicio para el cliente',
    ],
    priceLabel: 'Precio Demo (Editable)',
    durationLabel: 'Suscripción 6 Meses [Demo]',
    availability: 'available',
    ctaMode: 'license',
    isDemo: true,
    isPublic: true,
    authorId: 'demo_seed',
  },
  {
    id: 'tool-diag-bench',
    itemType: 'tool',
    title: 'Analizador de Diagnóstico de Placa y Consumo [DEMO]',
    category: 'Herramientas de diagnóstico',
    description:
      'Ficha de demostración editable: software de telemetría para inspección de secuencias de arranque, líneas PMIC, estado de memoria NAND/UFS y registros de kernel.',
    features: [
      'Monitoreo de ciclos de encendido y voltaje',
      'Verificación de salud de almacenamiento UFS/eMMC',
      'Exportación de informes técnicos en PDF',
    ],
    priceLabel: 'Precio Demo (Editable)',
    durationLabel: 'Licencia Anual [Demo]',
    availability: 'available',
    ctaMode: 'license',
    isDemo: true,
    isPublic: true,
    authorId: 'demo_seed',
  },
  {
    id: 'tool-soft-repair',
    itemType: 'tool',
    title: 'Suite de Recuperación de Sistema Operativo [DEMO]',
    category: 'Herramientas de reparación de software',
    description:
      'Ficha de demostración editable: entorno de restauración para dispositivos en bucle de reinicio (bootloop), particiones dañadas o errores críticos tras actualización.',
    features: [
      'Reparación de tabla de particiones sin pérdida de datos',
      'Comprobación criptográfica de paquetes de sistema',
      'Recuperación asistida en modo descarga',
    ],
    priceLabel: 'Precio Demo (Editable)',
    durationLabel: 'Servicio / Licencia [Demo]',
    availability: 'available',
    ctaMode: 'service',
    isDemo: true,
    isPublic: true,
    authorId: 'demo_seed',
  },
  {
    id: 'tool-fw-manager',
    itemType: 'tool',
    title: 'Gestor y Verificador de Firmware Oficial [DEMO]',
    category: 'Herramientas de firmware',
    description:
      'Ficha de demostración editable: catálogo e instalador de paquetes de firmware firmados con verificación de suma hash SHA-256 y control de versión de binario.',
    features: [
      'Validación automática de nivel de binario y región',
      'Descarga segmentada de alta velocidad',
      'Prevención de degradación incompatible',
    ],
    priceLabel: 'Precio Demo (Editable)',
    durationLabel: 'Acceso 12 Meses [Demo]',
    availability: 'available',
    ctaMode: 'license',
    isDemo: true,
    isPublic: true,
    authorId: 'demo_seed',
  },
  {
    id: 'tool-mdm-device',
    itemType: 'tool',
    title: 'Consola de Gestión y Aprovisionamiento de Dispositivos [DEMO]',
    category: 'Herramientas de gestión de dispositivos',
    description:
      'Ficha de demostración editable: herramienta para talleres y flotas corporativas que permite inventariar terminales, respaldar configuraciones y auditar estado.',
    features: [
      'Inventario automatizado por número de serie',
      'Copia de seguridad cifrada para laboratorio',
      'Control de perfiles de configuración',
    ],
    priceLabel: 'Precio Demo (Editable)',
    durationLabel: 'Suscripción Anual [Demo]',
    availability: 'consultation',
    ctaMode: 'service',
    isDemo: true,
    isPublic: true,
    authorId: 'demo_seed',
  },
  {
    id: 'tool-tech-service',
    itemType: 'tool',
    title: 'Plataforma de Gestión de Órdenes para Servicio Técnico [DEMO]',
    category: 'Herramientas de servicio técnico',
    description:
      'Ficha de demostración editable: sistema para control de recepción de equipos, resguardo de autorización firmada del propietario y seguimiento de reparaciones.',
    features: [
      'Registro fotográfico y comprobante de titularidad',
      'Notificaciones de estado por WhatsApp y correo',
      'Historial clínico por dispositivo en taller',
    ],
    priceLabel: 'Precio Demo (Editable)',
    durationLabel: 'Mensual / Anual [Demo]',
    availability: 'available',
    ctaMode: 'license',
    isDemo: true,
    isPublic: true,
    authorId: 'demo_seed',
  },

  // 2. SERVICIOS (9 required services)
  {
    id: 'srv-liberacion',
    itemType: 'service',
    title: 'Liberación de teléfonos móviles',
    category: 'Liberación de red',
    description:
      'Servicio de demostración editable: liberación oficial de banda para uso con cualquier operador nacional o internacional, sujeta a verificación de titularidad.',
    features: ['Verificación de estado de red', 'Proceso permanente por servidor oficial'],
    priceLabel: 'Consultar tarifa [Demo]',
    durationLabel: 'Tiempo estimado editable',
    availability: 'available',
    ctaMode: 'service',
    isDemo: true,
    isPublic: true,
    authorId: 'demo_seed',
  },
  {
    id: 'srv-desbloqueo',
    itemType: 'service',
    title: 'Desbloqueo de dispositivos',
    category: 'Acceso autorizado',
    description:
      'Servicio de demostración editable: recuperación de acceso en terminales cuyos propietarios acrediten documentalmente la titularidad legal del dispositivo.',
    features: ['Validación obligatoria de propiedad', 'Cumplimiento normativo y técnico'],
    priceLabel: 'Consultar tarifa [Demo]',
    durationLabel: 'Bajo evaluación técnica',
    availability: 'available',
    ctaMode: 'service',
    isDemo: true,
    isPublic: true,
    authorId: 'demo_seed',
  },
  {
    id: 'srv-software',
    itemType: 'service',
    title: 'Servicios de software',
    category: 'Mantenimiento lógico',
    description:
      'Servicio de demostración editable: optimización, limpieza de particiones, reinstalación limpia de sistema y corrección de fallos de aplicaciones críticas.',
    features: ['Respaldo previo de información', 'Estabilidad certificada en laboratorio'],
    priceLabel: 'Consultar tarifa [Demo]',
    durationLabel: 'Entrega en el día [Demo]',
    availability: 'available',
    ctaMode: 'service',
    isDemo: true,
    isPublic: true,
    authorId: 'demo_seed',
  },
  {
    id: 'srv-frp-auth',
    itemType: 'service',
    title: 'Soluciones FRP autorizadas',
    category: 'Recuperación de cuenta',
    description:
      'Servicio de demostración editable: desvinculación asistida tras restablecimiento de fábrica exclusivamente para propietarios legítimos con comprobante o factura.',
    features: ['Protocolo de seguridad antifraude', 'Soporte multimarca para talleres'],
    priceLabel: 'Consultar tarifa [Demo]',
    durationLabel: '1 a 24 horas [Demo]',
    availability: 'available',
    ctaMode: 'service',
    isDemo: true,
    isPublic: true,
    authorId: 'demo_seed',
  },
  {
    id: 'srv-os-repair',
    itemType: 'service',
    title: 'Reparación de sistema operativo',
    category: 'Recuperación de arranque',
    description:
      'Servicio de demostración editable: solución a errores de inicio, pantalla de recuperación fija, corrupción de arranque y fallos de actualización OTA.',
    features: ['Diagnóstico de log de arranque', 'Restauración con paquetes firmados'],
    priceLabel: 'Consultar tarifa [Demo]',
    durationLabel: 'Tiempo estimado editable',
    availability: 'available',
    ctaMode: 'service',
    isDemo: true,
    isPublic: true,
    authorId: 'demo_seed',
  },
  {
    id: 'srv-fw-update',
    itemType: 'service',
    title: 'Actualización de firmware',
    category: 'Firmware oficial',
    description:
      'Servicio de demostración editable: instalación de parches de seguridad y versiones estables de firmware oficial verificando compatibilidad de binario.',
    features: ['Verificación de integridad SHA-256', 'Calibración post-instalación'],
    priceLabel: 'Consultar tarifa [Demo]',
    durationLabel: '1 a 2 horas [Demo]',
    availability: 'available',
    ctaMode: 'service',
    isDemo: true,
    isPublic: true,
    authorId: 'demo_seed',
  },
  {
    id: 'srv-lock-removal',
    itemType: 'service',
    title: 'Eliminación de bloqueos con autorización',
    category: 'Gestión corporativa',
    description:
      'Servicio de demostración editable: levantamiento de restricciones de perfil en dispositivos empresariales o personales con autorización expresa del titular.',
    features: ['Revisión de documentación legal', 'Soporte remoto o presencial'],
    priceLabel: 'Consultar tarifa [Demo]',
    durationLabel: 'Bajo validación [Demo]',
    availability: 'consultation',
    ctaMode: 'service',
    isDemo: true,
    isPublic: true,
    authorId: 'demo_seed',
  },
  {
    id: 'srv-tech-support',
    itemType: 'service',
    title: 'Soporte técnico especializado',
    category: 'Asistencia a técnicos',
    description:
      'Servicio de demostración editable: acompañamiento remoto para laboratorios y técnicos en configuración de cajas, dongles, controladores USB y servidores.',
    features: ['Conexión remota asistida', 'Configuración de controladores firmados'],
    priceLabel: 'Consultar tarifa [Demo]',
    durationLabel: 'Sesión técnica [Demo]',
    availability: 'available',
    ctaMode: 'service',
    isDemo: true,
    isPublic: true,
    authorId: 'demo_seed',
  },
  {
    id: 'srv-device-diag',
    itemType: 'service',
    title: 'Diagnóstico de dispositivos',
    category: 'Evaluación integral',
    description:
      'Servicio de demostración editable: análisis completo de hardware y software para determinar el origen exacto de fallos de señal, carga, memoria o sistema.',
    features: ['Informe técnico detallado', 'Presupuesto transparente sin compromiso'],
    priceLabel: 'Consultar tarifa [Demo]',
    durationLabel: 'Evaluación en laboratorio',
    availability: 'available',
    ctaMode: 'service',
    isDemo: true,
    isPublic: true,
    authorId: 'demo_seed',
  },

  // 3. LICENCIAS (6 required categories)
  {
    id: 'lic-original',
    itemType: 'license',
    title: 'Licencia Original Suite Profesional GSM [DEMO]',
    category: 'Licencias originales',
    description:
      'Producto de demostración editable: licencia digital individual para software técnico multimarca con acceso a actualizaciones oficiales y soporte.',
    features: ['Activación vinculada a cuenta', 'Soporte de actualizaciones incluido'],
    priceLabel: '00.00 USD [Demo Editable]',
    durationLabel: '12 Meses [Demo]',
    availability: 'available',
    ctaMode: 'license',
    isDemo: true,
    isPublic: true,
    authorId: 'demo_seed',
  },
  {
    id: 'lic-activation',
    itemType: 'license',
    title: 'Activación de Módulo para Dongle / Box [DEMO]',
    category: 'Activaciones de herramientas',
    description:
      'Producto de demostración editable: habilitación de módulo adicional sobre tarjeta inteligente o llave física existente del técnico.',
    features: ['Procesamiento por número de serie (S/N)', 'Confirmación rápida'],
    priceLabel: '00.00 USD [Demo Editable]',
    durationLabel: 'Permanente / Anual [Demo]',
    availability: 'available',
    ctaMode: 'license',
    isDemo: true,
    isPublic: true,
    authorId: 'demo_seed',
  },
  {
    id: 'lic-renewal',
    itemType: 'license',
    title: 'Renovación Anual de Acceso a Soporte y Módulos [DEMO]',
    category: 'Renovaciones',
    description:
      'Producto de demostración editable: extensión de vigencia para cuentas o llaves vencidas sin necesidad de adquirir nuevo hardware.',
    features: ['Conserva historial de usuario', 'Reactivación inmediata tras validación'],
    priceLabel: '00.00 USD [Demo Editable]',
    durationLabel: '3 / 6 / 12 Meses [Demo]',
    availability: 'available',
    ctaMode: 'license',
    isDemo: true,
    isPublic: true,
    authorId: 'demo_seed',
  },
  {
    id: 'lic-credits',
    itemType: 'license',
    title: 'Paquete de Créditos para Plataforma de Servidor [DEMO]',
    category: 'Créditos para plataformas',
    description:
      'Producto de demostración editable: recarga de saldo o créditos de servidor para operaciones puntuales por demanda en herramientas compatibles.',
    features: ['Cantidad de créditos personalizable', 'Asignación directa al usuario'],
    priceLabel: '00.00 USD [Demo Editable]',
    durationLabel: 'Sin caducidad [Demo]',
    availability: 'available',
    ctaMode: 'license',
    isDemo: true,
    isPublic: true,
    authorId: 'demo_seed',
  },
  {
    id: 'lic-subscription',
    itemType: 'license',
    title: 'Suscripción a Esquemas y Diagramas Técnicos [DEMO]',
    category: 'Suscripciones',
    description:
      'Producto de demostración editable: acceso a biblioteca de esquemáticos, vistas de placa (boardview), valores de caída de tensión y líneas de datos.',
    features: ['Acceso para 1 o más puestos de trabajo', 'Actualización continua de modelos'],
    priceLabel: '00.00 USD [Demo Editable]',
    durationLabel: '6 o 12 Meses [Demo]',
    availability: 'available',
    ctaMode: 'license',
    isDemo: true,
    isPublic: true,
    authorId: 'demo_seed',
  },
  {
    id: 'lic-digital-service',
    itemType: 'license',
    title: 'Pase de Servicio Digital y Descarga de Firmware [DEMO]',
    category: 'Servicios digitales',
    description:
      'Producto de demostración editable: membresía de ancho de banda prioritario para descarga de repositorios de firmware verificados.',
    features: ['Servidores de alta disponibilidad', 'Verificación de suma de control'],
    priceLabel: '00.00 USD [Demo Editable]',
    durationLabel: 'Mensual / Anual [Demo]',
    availability: 'consultation',
    ctaMode: 'license',
    isDemo: true,
    isPublic: true,
    authorId: 'demo_seed',
  },

  // 4. TUTORIALES Y RECURSOS (6 required categories)
  {
    id: 'tut-gsm-basics',
    itemType: 'tutorial',
    title: 'Protocolo de Verificación de Banda Base y NVRAM [DEMO]',
    category: 'Tutoriales GSM',
    description:
      'Recurso técnico de demostración editable: guía paso a paso para respaldar particiones críticas de radiofrecuencia antes de realizar mantenimiento lógico.',
    features: ['Nivel: Intermedio', 'Lectura: 6 min', 'Incluye lista de comprobación'],
    priceLabel: 'Acceso Libre [Demo]',
    durationLabel: 'Guía Técnica',
    availability: 'available',
    ctaMode: 'guide',
    isDemo: true,
    isPublic: true,
    authorId: 'demo_seed',
  },
  {
    id: 'tut-software-guide',
    itemType: 'tutorial',
    title: 'Estructuras de Partición A/B y Dynamic Partitions [DEMO]',
    category: 'Guías de software',
    description:
      'Recurso técnico de demostración editable: explicación detallada sobre cómo funcionan las particiones super, boot, vendor_boot y cómo flashear de forma segura.',
    features: ['Nivel: Avanzado', 'Lectura: 8 min', 'Arquitectura moderna'],
    priceLabel: 'Acceso Libre [Demo]',
    durationLabel: 'Documentación',
    availability: 'available',
    ctaMode: 'guide',
    isDemo: true,
    isPublic: true,
    authorId: 'demo_seed',
  },
  {
    id: 'tut-tool-install',
    itemType: 'tutorial',
    title: 'Configuración de Controladores USB Firmados en Windows 10/11 [DEMO]',
    category: 'Instalación de herramientas',
    description:
      'Recurso técnico de demostración editable: procedimiento para instalar drivers ADB, Fastboot, MediaTek VCOM y Qualcomm QDLoader sin conflictos de puertos.',
    features: ['Nivel: Básico', 'Lectura: 5 min', 'Configuración de taller'],
    priceLabel: 'Acceso Libre [Demo]',
    durationLabel: 'Manual de Instalación',
    availability: 'available',
    ctaMode: 'guide',
    isDemo: true,
    isPublic: true,
    authorId: 'demo_seed',
  },
  {
    id: 'tut-error-fix',
    itemType: 'tutorial',
    title: 'Diagnóstico de Errores de Comunicación SAHARA y BROM [DEMO]',
    category: 'Solución de errores',
    description:
      'Recurso técnico de demostración editable: causas frecuentes de desconexión durante la carga del loader y cómo comprobar cables, puertos y líneas de datos.',
    features: ['Nivel: Avanzado', 'Lectura: 7 min', 'Resolución de fallos'],
    priceLabel: 'Acceso Libre [Demo]',
    durationLabel: 'Ficha de Solución',
    availability: 'available',
    ctaMode: 'guide',
    isDemo: true,
    isPublic: true,
    authorId: 'demo_seed',
  },
  {
    id: 'tut-updates',
    itemType: 'tutorial',
    title: 'Notas de Compatibilidad de Parches de Seguridad y Binarios [DEMO]',
    category: 'Actualizaciones',
    description:
      'Recurso técnico de demostración editable: resumen de cambios en políticas de rollback protection (anti-rollback) en lanzamientos recientes de firmware.',
    features: ['Nivel: Todos', 'Lectura: 4 min', 'Boletín técnico'],
    priceLabel: 'Acceso Libre [Demo]',
    durationLabel: 'Boletín de Actualización',
    availability: 'available',
    ctaMode: 'guide',
    isDemo: true,
    isPublic: true,
    authorId: 'demo_seed',
  },
  {
    id: 'tut-tech-tips',
    itemType: 'tutorial',
    title: 'Buenas Prácticas de Recepción y Verificación Legal en Taller [DEMO]',
    category: 'Consejos para técnicos',
    description:
      'Recurso técnico de demostración editable: recomendaciones para documentar la orden de trabajo, verificar la titularidad del cliente y resguardar garantías.',
    features: ['Nivel: Gestión', 'Lectura: 5 min', 'Seguridad jurídica'],
    priceLabel: 'Acceso Libre [Demo]',
    durationLabel: 'Guía Profesional',
    availability: 'available',
    ctaMode: 'guide',
    isDemo: true,
    isPublic: true,
    authorId: 'demo_seed',
  },
];

export function filterCatalogItems(
  items: CatalogItemRecord[],
  itemType: CatalogItemType,
  categoryFilter: string,
  searchQuery: string
): CatalogItemRecord[] {
  const normalizedQuery = searchQuery.trim().toLowerCase();
  const isAllCategory =
    categoryFilter === 'Todas' || categoryFilter === 'Todos' || categoryFilter.trim() === '';

  return items.filter((item) => {
    if (item.itemType !== itemType) return false;
    if (!isAllCategory && item.category !== categoryFilter) return false;
    if (!normalizedQuery) return true;

    const haystack = [
      item.title,
      item.category,
      item.description,
      ...item.features,
      item.priceLabel,
    ]
      .join(' ')
      .toLowerCase();

    return haystack.includes(normalizedQuery);
  });
}

export function validateContactForm(input: ContactFormInput): ContactValidationResult {
  const errors: ContactValidationResult['errors'] = {};
  const name = input.senderName.trim();
  const email = input.senderEmail.trim();
  const subject = input.subject.trim();
  const message = input.message.trim();

  if (
    name.length < BLUEPRINT_CONSTRAINTS.SENDER_NAME_MIN ||
    name.length > BLUEPRINT_CONSTRAINTS.SENDER_NAME_MAX
  ) {
    errors.senderName = `El nombre debe tener entre ${BLUEPRINT_CONSTRAINTS.SENDER_NAME_MIN} y ${BLUEPRINT_CONSTRAINTS.SENDER_NAME_MAX} caracteres.`;
  }

  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (
    email.length < BLUEPRINT_CONSTRAINTS.SENDER_EMAIL_MIN ||
    email.length > BLUEPRINT_CONSTRAINTS.SENDER_EMAIL_MAX ||
    !emailRegex.test(email)
  ) {
    errors.senderEmail = 'Introduce un correo electrónico válido.';
  }

  if (
    subject.length < BLUEPRINT_CONSTRAINTS.SUBJECT_MIN ||
    subject.length > BLUEPRINT_CONSTRAINTS.SUBJECT_MAX
  ) {
    errors.subject = `El asunto debe tener entre ${BLUEPRINT_CONSTRAINTS.SUBJECT_MIN} y ${BLUEPRINT_CONSTRAINTS.SUBJECT_MAX} caracteres.`;
  }

  if (
    message.length < BLUEPRINT_CONSTRAINTS.MESSAGE_MIN ||
    message.length > BLUEPRINT_CONSTRAINTS.MESSAGE_MAX
  ) {
    errors.message = `El mensaje debe tener entre ${BLUEPRINT_CONSTRAINTS.MESSAGE_MIN} y ${BLUEPRINT_CONSTRAINTS.MESSAGE_MAX} caracteres.`;
  }

  if (!input.ownershipConfirmed) {
    errors.ownershipConfirmed =
      'Debes confirmar que cuentas con la propiedad o autorización legítima sobre el dispositivo.';
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
  };
}

export function sanitizeCatalogPayload(
  raw: Partial<CatalogItemRecord> & { authorId: string }
): {
  valid: boolean;
  error?: string;
  sanitized?: Omit<CatalogItemRecord, 'id' | 'features' | 'ctaMode'>;
} {
  const itemType = raw.itemType ?? 'tool';
  const title = (raw.title ?? '').trim().slice(0, BLUEPRINT_CONSTRAINTS.TITLE_MAX_LEN);
  const category = (raw.category ?? '').trim().slice(0, BLUEPRINT_CONSTRAINTS.CATEGORY_MAX_LEN);
  const description = (raw.description ?? '')
    .trim()
    .slice(0, BLUEPRINT_CONSTRAINTS.DESCRIPTION_MAX_LEN);
  const priceLabel = (raw.priceLabel ?? 'Demo / Editable')
    .trim()
    .slice(0, BLUEPRINT_CONSTRAINTS.PRICE_MAX_LEN);
  const durationLabel = (raw.durationLabel ?? '12 Meses [Demo]')
    .trim()
    .slice(0, BLUEPRINT_CONSTRAINTS.DURATION_MAX_LEN);
  const availability = raw.availability ?? 'available';
  const authorId = (raw.authorId ?? '').trim();

  if (title.length < BLUEPRINT_CONSTRAINTS.TITLE_MIN_LEN) {
    return { valid: false, error: 'El nombre debe tener al menos 2 caracteres.' };
  }
  if (category.length < BLUEPRINT_CONSTRAINTS.CATEGORY_MIN_LEN) {
    return { valid: false, error: 'La categoría debe tener al menos 2 caracteres.' };
  }
  if (description.length < BLUEPRINT_CONSTRAINTS.DESCRIPTION_MIN_LEN) {
    return { valid: false, error: 'La descripción debe tener al menos 5 caracteres.' };
  }
  if (
    !BLUEPRINT_CONSTRAINTS.ID_PATTERN.test(authorId) ||
    authorId.length > BLUEPRINT_CONSTRAINTS.ID_MAX_LEN
  ) {
    return { valid: false, error: 'Identificador de autor inválido.' };
  }

  return {
    valid: true,
    sanitized: {
      itemType,
      title,
      category,
      description,
      priceLabel,
      durationLabel,
      availability,
      isDemo: raw.isDemo ?? true,
      isPublic: raw.isPublic ?? true,
      authorId,
    },
  };
}

export function buildWhatsAppLink(phone: string, text: string): string {
  const digitsOnly = phone.replace(/[^0-9]/g, '') || '00000000000';
  return `https://wa.me/${digitsOnly}?text=${encodeURIComponent(text)}`;
}

export function evaluateActiveCookieScripts(prefs: CookiePreferences | null): {
  necessaryActive: true;
  analyticsActive: boolean;
  marketingActive: boolean;
} {
  if (!prefs || !prefs.decided) {
    // CRITICAL REQUIREMENT: Never activate analytical or advertising cookies before consent
    return {
      necessaryActive: true,
      analyticsActive: false,
      marketingActive: false,
    };
  }
  return {
    necessaryActive: true,
    analyticsActive: Boolean(prefs.statistics),
    marketingActive: Boolean(prefs.marketing),
  };
}

export const VERCEL_APP_URL = 'https://servisoft-gsm.vercel.app/';
export const GITHUB_REPOSITORY_SLUG = 'alex2323-droid/Servisoft-GSM-';
export const GITHUB_REPOSITORY_URL = 'https://github.com/alex2323-droid/Servisoft-GSM-';
export const GITHUB_RELEASES_URL = 'https://github.com/alex2323-droid/Servisoft-GSM-/releases';

export interface BetaReleasePackage {
  id: 'android' | 'windows' | 'mac' | 'iphone';
  platformName: string;
  badge: string;
  fileName: string;
  extension: '.apk' | '.exe' | '.dmg' | '.ipa';
  version: string;
  architecture: string;
  sizeLabel: string;
  sha256: string;
  downloadEndpoint: string;
  githubReleaseUrl: string;
  secondaryEndpoint?: string;
  secondaryLabel?: string;
  requirements: string[];
}

export interface OrionStoreAppManifest {
  id: string;
  name: string;
  packageName: string;
  version: string;
  versionCode: number;
  category: 'Utility';
  platform: 'Android' | 'PC' | 'Multiplatform';
  website: string;
  githubRepo: string;
  releaseKeyword: string;
  minSdkVersion: number;
  targetSdkVersion: number;
  sha256: string;
  screenshots: string[];
  legalComplianceReady: boolean;
}

export const BETA_RELEASE_PACKAGES: BetaReleasePackage[] = [
  {
    id: 'android',
    platformName: 'Android (Orión Store & Sideload)',
    badge: 'APK Universal · Beta .1',
    fileName: 'Servisoft-GSM-v0.1.0-beta.1-universal.apk',
    extension: '.apk',
    version: '0.1.0-beta.1',
    architecture: 'arm64-v8a / armeabi-v7a / x86_64 (Android 8.0+ SDK 26–35)',
    sizeLabel: '18.4 MB (Empaquetado Nativo Capacitor / WebView)',
    sha256: 'f10a20dd141aa6ea2327e78f5b770a7b573935ea23868399245052c271e3a3ab',
    downloadEndpoint: '/api/releases/download/android',
    githubReleaseUrl:
      'https://github.com/alex2323-droid/Servisoft-GSM-/releases/download/v0.1.0-beta.1/Servisoft-GSM-v0.1.0-beta.1-universal.apk',
    requirements: [
      'Compatible con Orión Store (RookieEnough/Orion-Store)',
      'Firma v2/v3 APK Signature Scheme y verificación SHA-256',
      'Menú superior desplegable (3 rayitas) y asistente Hermes GSM',
    ],
  },
  {
    id: 'windows',
    platformName: 'Windows PC (Laboratorio Técnico)',
    badge: 'Instalador .EXE · Beta .1',
    fileName: 'Servisoft-GSM-v0.1.0-beta.1-win64-setup.exe',
    extension: '.exe',
    version: '0.1.0-beta.1',
    architecture: 'Windows 10 / 11 (64-bit x64)',
    sizeLabel: '42.8 MB (Instalador Desktop)',
    sha256: '1db9b35fc1e7d3c6f1c986bc39cf558d095658c97045c780e6bdf88fd9fe1bcb',
    downloadEndpoint: '/api/releases/download/windows',
    githubReleaseUrl:
      'https://github.com/alex2323-droid/Servisoft-GSM-/releases/download/v0.1.0-beta.1/Servisoft-GSM-v0.1.0-beta.1-win64-setup.exe',
    requirements: [
      'Menú superior izquierdo (3 rayitas) optimizado para PC',
      'Conectado a https://servisoft-gsm.vercel.app/ con Hermes GSM en vivo',
      'Ejecutable verificable con hash SHA-256 para Orión Store PC',
    ],
  },
  {
    id: 'mac',
    platformName: 'macOS (Apple Silicon & Intel)',
    badge: 'Imagen .DMG · Beta .1',
    fileName: 'Servisoft-GSM-v0.1.0-beta.1-macos-universal.dmg',
    extension: '.dmg',
    version: '0.1.0-beta.1',
    architecture: 'macOS 12+ Universal (Apple M1/M2/M3/M4 & Intel x64)',
    sizeLabel: '39.2 MB (Universal DMG)',
    sha256: '93c713f7b1811d2e92385e571a72dcdce8a718c5f3e18163ea037e3d598e5b61',
    downloadEndpoint: '/api/releases/download/mac',
    githubReleaseUrl:
      'https://github.com/alex2323-droid/Servisoft-GSM-/releases/download/v0.1.0-beta.1/Servisoft-GSM-v0.1.0-beta.1-macos-universal.dmg',
    requirements: [
      'Binario Universal para chips Apple Silicon e Intel',
      'Acceso completo al catálogo GSM, licencias y Hermes GSM',
      'Soporte de instalación directa como aplicación de escritorio',
    ],
  },
  {
    id: 'iphone',
    platformName: 'iPhone & iPad (iOS / iPadOS)',
    badge: 'Paquete .IPA + Perfil iOS · Beta .1',
    fileName: 'Servisoft-GSM-v0.1.0-beta.1-ios.ipa',
    extension: '.ipa',
    version: '0.1.0-beta.1',
    architecture: 'iOS 16.0+ arm64 (AltStore / Sideloadly) + Perfil WebClip Nativo',
    sizeLabel: '16.9 MB (.ipa) / 4 KB (.mobileconfig)',
    sha256: 'c94c9e996e5fdebbb93546b166c6ec830b69ed280d20f489e895bcd59e54249b',
    downloadEndpoint: '/api/releases/download/iphone',
    githubReleaseUrl:
      'https://github.com/alex2323-droid/Servisoft-GSM-/releases/download/v0.1.0-beta.1/Servisoft-GSM-v0.1.0-beta.1-ios.ipa',
    secondaryEndpoint: '/api/releases/download/mobileconfig',
    secondaryLabel: 'Instalar Perfil WebClip iPhone (.mobileconfig)',
    requirements: [
      'Descarga directa de paquete .IPA para instalación por Sideload',
      'Perfil .mobileconfig conectado a https://servisoft-gsm.vercel.app/',
      'Optimizado para Safe Area de iOS y navegación por menú superior',
    ],
  },
];

export const ORION_STORE_MANIFEST: OrionStoreAppManifest = {
  id: 'servisoft-gsm',
  name: 'Servisoft GSM',
  packageName: 'com.servisoftgsm.app',
  version: '0.1.0-beta.1',
  versionCode: 100,
  category: 'Utility',
  platform: 'Multiplatform',
  website: VERCEL_APP_URL,
  githubRepo: GITHUB_REPOSITORY_SLUG,
  releaseKeyword: 'Servisoft-GSM-v0.1.0-beta.1',
  minSdkVersion: 26,
  targetSdkVersion: 35,
  sha256: 'f10a20dd141aa6ea2327e78f5b770a7b573935ea23868399245052c271e3a3ab',
  screenshots: [
    '/orion-store/screenshots/orion_store_captura_1_inicio.png',
    '/orion-store/screenshots/orion_store_captura_2_herramientas.png',
    '/orion-store/screenshots/orion_store_captura_3_beta_descargas.png',
  ],
  legalComplianceReady: true,
};

export function validateOrionStoreManifest(manifest: OrionStoreAppManifest): {
  valid: boolean;
  errors: string[];
} {
  const errors: string[] = [];
  if (!manifest.id || !/^[a-z0-9-]+$/.test(manifest.id)) {
    errors.push('El campo id debe usar formato kebab-case válido.');
  }
  if (!manifest.packageName || !/^[a-z]+(\.[a-z0-9_]+)+$/i.test(manifest.packageName)) {
    errors.push('El packageName debe ser un identificador reverse-DNS válido.');
  }
  if (!manifest.version.includes('beta.1') && !manifest.version.includes('0.1')) {
    errors.push('La versión debe corresponder a la compilación Beta .1 (0.1.0-beta.1).');
  }
  if (!manifest.githubRepo || !manifest.githubRepo.includes('/')) {
    errors.push('El campo githubRepo debe tener formato propietario/repositorio.');
  }
  if (!manifest.releaseKeyword || manifest.releaseKeyword.trim().length < 3) {
    errors.push('El campo releaseKeyword es obligatorio para que Orión Store detecte el activo.');
  }
  if (!Array.isArray(manifest.screenshots) || manifest.screenshots.length !== 3) {
    errors.push('Se requieren exactamente 3 capturas oficiales para subir a Orión Store.');
  }
  return {
    valid: errors.length === 0,
    errors,
  };
}

