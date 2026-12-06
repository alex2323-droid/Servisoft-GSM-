import React, { useState } from 'react';
import { FileText, ArrowLeft, Edit3, Check } from 'lucide-react';
import { SiteConfigRecord } from '../utils/catalogLogic';

export interface LegalDocumentItem {
  id: string;
  number: string;
  title: string;
  summary: string;
  sections: { heading: string; body: string }[];
}

export const LEGAL_DOCUMENTS: LegalDocumentItem[] = [
  {
    id: 'privacidad',
    number: '01',
    title: 'Política de privacidad',
    summary:
      'Plantilla editable sobre el tratamiento de datos personales, formularios de soporte y derechos de los usuarios conforme a la jurisdicción aplicable.',
    sections: [
      {
        heading: '1. Responsable del Tratamiento (Campos Editables)',
        body: 'El responsable del tratamiento de los datos recabados a través de este sitio web es la entidad identificada en la configuración de Servisoft GSM. Este texto constituye una estructura base editable que debe adaptarse a la normativa vigente en la jurisdicción donde opere la empresa (por ejemplo, RGPD en Europa, LFPDPPP, Ley 1581 u homólogas locales).',
      },
      {
        heading: '2. Finalidad y Legitimación',
        body: 'Los datos suministrados en los formularios de contacto, solicitud de licencias y verificación de autorización de servicios técnicos se utilizan exclusivamente para atender consultas técnicas, gestionar pedidos de licencias de software y verificar la titularidad legítima de los dispositivos intervenidos.',
      },
      {
        heading: '3. Conservación y Derechos del Titular',
        body: 'Los datos se conservarán únicamente durante el tiempo necesario para cumplir con la finalidad técnica y las obligaciones legales aplicables. El titular puede ejercer sus derechos de acceso, rectificación, supresión, oposición y portabilidad escribiendo al correo de contacto oficial indicado en esta plataforma.',
      },
    ],
  },
  {
    id: 'cookies',
    number: '02',
    title: 'Política de cookies',
    summary:
      'Información transparente sobre el uso de cookies técnicas necesarias, estadísticas y de marketing, con control granular previo.',
    sections: [
      {
        heading: '1. ¿Qué son las cookies y cómo las empleamos?',
        body: 'Las cookies y tecnologías de almacenamiento local permiten recordar tus preferencias de privacidad y mantener la sesión segura cuando accedes al panel de administración o realizas consultas.',
      },
      {
        heading: '2. Categorías sujetas a consentimiento',
        body: 'Servisoft GSM clasifica las cookies en tres grupos independientes: (a) Necesarias: activas por defecto para el funcionamiento básico; (b) Estadísticas: desactivadas por defecto hasta obtener consentimiento; (c) Marketing: desactivadas por defecto hasta obtener consentimiento.',
      },
      {
        heading: '3. Revocación y modificación permanente',
        body: 'Puedes modificar o revocar tu consentimiento en cualquier momento utilizando el enlace permanente "Preferencias de cookies" disponible en el pie de página.',
      },
    ],
  },
  {
    id: 'aviso-legal',
    number: '03',
    title: 'Aviso legal',
    summary:
      'Datos identificativos del titular del sitio web, condiciones de acceso y marco de responsabilidad técnica.',
    sections: [
      {
        heading: '1. Identificación del Titular (Editable)',
        body: 'En cumplimiento de las disposiciones sobre servicios de la sociedad de la información y comercio electrónico de la jurisdicción correspondiente, se informa que este portal pertenece a la entidad cuyos datos fiscales, domicilio y correo de contacto figuran en el bloque de identificación superior y son editables desde el Panel de Administración.',
      },
      {
        heading: '2. Naturaleza del Contenido de Demostración',
        body: 'Los elementos marcados como [DEMO / Editable] representan muestras estructurales diseñadas para ser personalizadas por el administrador con datos reales antes de su puesta en producción comercial definitiva.',
      },
    ],
  },
  {
    id: 'terminos-uso',
    number: '04',
    title: 'Términos y condiciones de uso',
    summary:
      'Reglas de uso legítimo de la plataforma, herramientas de software, tutoriales y recursos para técnicos GSM.',
    sections: [
      {
        heading: '1. Uso Profesional y Autorizado',
        body: 'El acceso al catálogo de herramientas, guías técnicas y servicios de Servisoft GSM está dirigido a técnicos en telefonía móvil, laboratorios de reparación y propietarios legítimos de dispositivos.',
      },
      {
        heading: '2. Cumplimiento Legal y Restricciones de Fabricantes',
        body: 'Todos los servicios, herramientas de diagnóstico, restauración de firmware y soluciones FRP deben ejecutarse exclusivamente sobre dispositivos cuya propiedad o autorización expresa pueda verificarse documentalmente, respetando la legislación vigente y las políticas aplicables.',
      },
    ],
  },
  {
    id: 'contratacion',
    number: '05',
    title: 'Condiciones de contratación y servicios',
    summary:
      'Términos aplicables a la adquisición de licencias digitales, activaciones, créditos de servidor y servicios técnicos.',
    sections: [
      {
        heading: '1. Proceso de Solicitud y Verificación',
        body: 'Antes de procesar cualquier servicio de liberación, desbloqueo o activación de licencia vinculada a número de serie (S/N), el cliente debe confirmar los datos técnicos exactos del equipo o cuenta y acreditar la autorización correspondiente.',
      },
      {
        heading: '2. Precios, Impuestos y Pasarela de Pago',
        body: 'Los precios mostrados en modo demostración son editables por el administrador. Antes de confirmar cualquier transacción mediante pasarela de pago o transferencia asistida, se informará al cliente el importe total final, impuestos aplicables en su jurisdicción y plazo estimado de activación.',
      },
    ],
  },
  {
    id: 'devoluciones',
    number: '06',
    title: 'Política de devoluciones, cancelaciones y reembolsos',
    summary:
      'Criterios aplicables a productos digitales, activaciones en servidor, créditos y servicios de reparación.',
    sections: [
      {
        heading: '1. Licencias Digitales y Créditos Consumidos',
        body: 'Dado el carácter digital e irrepetible de los códigos de activación y créditos asignados a un número de serie o servidor externo, una vez emitida y activada la licencia no procede su cancelación salvo fallo técnico imputable al proveedor.',
      },
      {
        heading: '2. Servicios No Completados por Causas Técnicas',
        body: 'Si un servicio remoto o de servidor no pudiera completarse por indisponibilidad técnica ajena al usuario y habiendo aportado datos veraces, se procederá al reembolso íntegro o abono según las condiciones pactadas en la orden de servicio.',
      },
    ],
  },
  {
    id: 'propiedad-intelectual',
    number: '07',
    title: 'Política de propiedad intelectual',
    summary:
      'Derechos sobre la marca Servisoft GSM, manuales propios y respeto a las marcas registradas de terceros.',
    sections: [
      {
        heading: '1. Derechos de Servisoft GSM',
        body: 'El diseño visual, logotipo de Servisoft GSM, estructura de la plataforma, tutoriales propios y compilaciones técnicas están protegidos por la normativa de propiedad intelectual e industrial.',
      },
      {
        heading: '2. Marcas y Software de Terceros',
        body: 'Las denominaciones de fabricantes, sistemas operativos o herramientas de terceros que pudieran citarse con fines descriptivos de compatibilidad pertenecen a sus respectivos titulares legales.',
      },
    ],
  },
  {
    id: 'orion-eula',
    number: '08',
    title: 'EULA y Licencia de Distribución Beta 0.1 (Orión Store)',
    summary:
      'Acuerdo de Licencia de Usuario Final exigido para la publicación de paquetes ejecutables (.apk, .exe, .dmg, .ipa) en Orión Store y repositorios GitHub Releases.',
    sections: [
      {
        heading: '1. Concesión de Licencia para la Versión Beta 0.1 (v0.1.0-beta.1)',
        body: 'Servisoft GSM otorga una licencia revocable, no exclusiva e intransferible para instalar y ejecutar la compilación v0.1.0-beta.1 en dispositivos Android (.apk), Windows PC (.exe), macOS (.dmg) y iPhone/iOS (.ipa / WebClip), destinada exclusivamente a fines de diagnóstico técnico, consulta de catálogo y gestión legítima de servicios GSM.',
      },
      {
        heading: '2. Naturaleza del Software Beta y Limitación de Garantía',
        body: 'El usuario reconoce que la versión v0.1.0-beta.1 corresponde a una edición preliminar de lanzamiento ("Beta .1"). Aunque cada binario es verificado mediante suma criptográfica SHA-256 antes de su publicación en GitHub Releases y Orión Store, el software se distribuye "tal cual" (AS-IS) y las operaciones críticas de firmware deben contar siempre con respaldo previo de NVRAM/datos.',
      },
      {
        heading: '3. Prohibición de Uso Ilícito o Sin Autorización del Titular',
        body: 'Queda estrictamente prohibido emplear la aplicación, sus módulos remotos o servicios asociados para vulnerar dispositivos reportados, sustraídos o carentes de autorización documental verificable de su legítimo propietario.',
      },
    ],
  },
  {
    id: 'orion-cumplimiento',
    number: '09',
    title: 'Cumplimiento Orión Store, GitHub Releases e Integridad SHA-256',
    summary:
      'Declaración de transparencia, verificación de firmas criptográficas, ausencia de código malicioso y cumplimiento con la arquitectura Repo-as-a-Backend de Orión Store.',
    sections: [
      {
        heading: '1. Arquitectura de Distribución Transparente en GitHub',
        body: 'Conforme a los requisitos técnicos y legales de Orión Store (RookieEnough/Orion-Store y Orion-Data), todos los paquetes distribuidos a través del manifiesto apps.json provienen directamente de lanzamientos oficiales (GitHub Releases) asociados al identificador de paquete único com.servisoftgsm.app y al filtro releaseKeyword oficial.',
      },
      {
        heading: '2. Verificación Criptográfica SHA-256 y Auditoría Antimalware',
        body: 'Cada archivo .apk, .exe, .dmg e .ipa publicado en la versión v0.1.0-beta.1 incluye su huella criptográfica SHA-256 pública para que tanto el cliente de Orión Store como el usuario final puedan comprobar que el paquete no ha sido alterado por terceros. El software no contiene adware oculto, mineros ni telemetría no consentida.',
      },
      {
        heading: '3. Descargo de Responsabilidad frente a Tiendas de Terceros',
        body: 'Orión Store actúa como índice descentralizado conectado a GitHub API. Servisoft GSM es el único responsable editorial del contenido técnico, soporte y cumplimiento legal de su aplicación frente a los usuarios finales.',
      },
    ],
  },
  {
    id: 'orion-permisos',
    number: '10',
    title: 'Declaración de Permisos Multiplataforma (Android, PC, Mac y iPhone)',
    summary:
      'Detalle obligatorio para Orión Store sobre los permisos del sistema operativo solicitados por la app en Android, Windows, macOS e iOS.',
    sections: [
      {
        heading: '1. Permisos en Android (AndroidManifest.xml · SDK 26–35)',
        body: 'La compilación Android (.apk) solicita únicamente permisos mínimos de red: (a) android.permission.INTERNET para conectar con la plataforma oficial https://servisoft-gsm.vercel.app/, sincronizar el catálogo y consultar al asistente Hermes GSM; (b) android.permission.ACCESS_NETWORK_STATE para detectar conectividad de red antes de enviar pedidos o abrir enlaces de soporte. No solicita acceso a micrófono, cámara, contactos ni ubicación.',
      },
      {
        heading: '2. Permisos en Windows PC (.exe) y macOS (.dmg)',
        body: 'Los paquetes de escritorio operan en entorno aislado (sandbox) con acceso exclusivo de red HTTPS hacia https://servisoft-gsm.vercel.app/ y los enlaces oficiales de GitHub Releases, sin recolección de archivos locales ni telemetría oculta.',
      },
      {
        heading: '3. Permisos y Perfil WebClip en iPhone / iOS (.ipa y .mobileconfig)',
        body: 'En dispositivos iPhone, el paquete .ipa y el perfil .mobileconfig configuran un acceso directo WebClip de pantalla completa apuntando a https://servisoft-gsm.vercel.app/, sin acceso a datos privados del dispositivo ni seguimiento entre aplicaciones.',
      },
    ],
  },
];

interface LegalPagesViewProps {
  activePageId: string;
  siteConfig: SiteConfigRecord;
  onSelectPage: (pageId: string) => void;
  onBackToMain: () => void;
  onUpdateSiteConfig?: (updated: SiteConfigRecord) => void | Promise<void>;
}

export const LegalPagesView: React.FC<LegalPagesViewProps> = ({
  activePageId,
  siteConfig,
  onSelectPage,
  onBackToMain,
  onUpdateSiteConfig,
}) => {
  const currentDoc =
    LEGAL_DOCUMENTS.find((d) => d.id === activePageId) || LEGAL_DOCUMENTS[0];

  const [isEditingJurisdiction, setIsEditingJurisdiction] = useState(false);
  const [draftConfig, setDraftConfig] = useState<SiteConfigRecord>(siteConfig);
  const [customSectionNote, setCustomSectionNote] = useState<string>(
    'Texto legal base editable. Adapte las cláusulas específicas con su asesor jurídico según el país de operación.'
  );

  const handleSaveLegalMeta = (e: React.FormEvent) => {
    e.preventDefault();
    if (!onUpdateSiteConfig) return;
    void onUpdateSiteConfig(draftConfig);
    setIsEditingJurisdiction(false);
  };

  return (
    <div className="min-h-screen bg-[#080914] text-white py-12 px-4 sm:px-6 lg:px-8">
      <div className="max-w-6xl mx-auto space-y-8">
        {/* Top return bar */}
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 pb-6">
          <button
            type="button"
            onClick={onBackToMain}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold bg-[#10102D] hover:bg-[#3535D9] text-white border border-[#3535D9]/50 rounded-lg transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            Volver a la página principal
          </button>

          {onUpdateSiteConfig && (
            <button
              type="button"
              onClick={() => {
                setDraftConfig(siteConfig);
                setIsEditingJurisdiction(!isEditingJurisdiction);
              }}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold bg-[#3535D9] hover:bg-[#2929B8] text-white rounded-lg transition-colors cursor-pointer"
            >
              <Edit3 className="w-4 h-4" />
              {isEditingJurisdiction
                ? 'Ocultar editor jurisdiccional'
                : 'Editar datos de empresa y jurisdicción'}
            </button>
          )}
        </div>

        {/* Notice about editable legal template */}
        <div className="p-4 rounded-xl bg-[#10102D] border border-[#3535D9]/40 text-xs sm:text-sm text-[#E5E7EB] space-y-2">
          <p className="font-semibold text-white">
            Aviso sobre Documentación Legal Editable (No constituye asesoramiento jurídico definitivo)
          </p>
          <p className="text-[#E5E7EB]/85">
            Entidad configurada: <strong className="text-white">{siteConfig.legalEntityName}</strong> ·
            Identificación fiscal: <strong className="text-white">{siteConfig.legalTaxId}</strong> ·
            Jurisdicción aplicable: <strong className="text-white">{siteConfig.legalJurisdiction}</strong> ·
            Domicilio: <strong className="text-white">{siteConfig.legalAddress}</strong>
          </p>
        </div>

        {/* Inline Jurisdiction & Legal Header Editor */}
        {isEditingJurisdiction && (
          <form
            onSubmit={handleSaveLegalMeta}
            className="p-6 rounded-xl bg-[#10102D] border border-[#3535D9] space-y-4"
          >
            <h2 className="text-base font-bold text-white">
              Personalizar Datos Legales y Jurisdicción de la Empresa
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs text-[#E5E7EB] mb-1">
                  Denominación Social / Titular
                </label>
                <input
                  type="text"
                  value={draftConfig.legalEntityName}
                  onChange={(e) =>
                    setDraftConfig({ ...draftConfig, legalEntityName: e.target.value })
                  }
                  className="w-full px-3 py-2 text-sm bg-[#080914] border border-white/20 rounded-lg text-white"
                />
              </div>
              <div>
                <label className="block text-xs text-[#E5E7EB] mb-1">
                  País / Jurisdicción Aplicable
                </label>
                <input
                  type="text"
                  value={draftConfig.legalJurisdiction}
                  onChange={(e) =>
                    setDraftConfig({ ...draftConfig, legalJurisdiction: e.target.value })
                  }
                  className="w-full px-3 py-2 text-sm bg-[#080914] border border-white/20 rounded-lg text-white"
                />
              </div>
              <div>
                <label className="block text-xs text-[#E5E7EB] mb-1">
                  Identificación Fiscal (NIF / CIF / NIT / RFC)
                </label>
                <input
                  type="text"
                  value={draftConfig.legalTaxId}
                  onChange={(e) =>
                    setDraftConfig({ ...draftConfig, legalTaxId: e.target.value })
                  }
                  className="w-full px-3 py-2 text-sm bg-[#080914] border border-white/20 rounded-lg text-white"
                />
              </div>
              <div>
                <label className="block text-xs text-[#E5E7EB] mb-1">
                  Domicilio Legal / Fiscal
                </label>
                <input
                  type="text"
                  value={draftConfig.legalAddress}
                  onChange={(e) =>
                    setDraftConfig({ ...draftConfig, legalAddress: e.target.value })
                  }
                  className="w-full px-3 py-2 text-sm bg-[#080914] border border-white/20 rounded-lg text-white"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs text-[#E5E7EB] mb-1">
                Cláusula Adicional / Nota Jurisdiccional Editable
              </label>
              <textarea
                rows={2}
                value={customSectionNote}
                onChange={(e) => setCustomSectionNote(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-[#080914] border border-white/20 rounded-lg text-white"
              />
            </div>
            <div className="flex justify-end">
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold bg-[#3535D9] hover:bg-[#2929B8] text-white rounded-lg cursor-pointer"
              >
                <Check className="w-4 h-4" />
                Aplicar cambios a los documentos legales
              </button>
            </div>
          </form>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Sidebar with all 7 independent legal documents */}
          <nav
            aria-label="Apartados legales"
            className="lg:col-span-4 bg-[#10102D] border border-white/10 rounded-xl p-4 space-y-1.5"
          >
            <p className="text-xs font-semibold text-[#E5E7EB]/70 px-3 py-2">
              10 Apartados Legales (Web + Requisitos Orión Store)
            </p>
            {LEGAL_DOCUMENTS.map((doc) => {
              const active = doc.id === currentDoc.id;
              return (
                <button
                  key={doc.id}
                  type="button"
                  onClick={() => onSelectPage(doc.id)}
                  className={`w-full text-left px-3 py-2.5 rounded-lg text-sm font-medium transition-colors flex items-center gap-2.5 cursor-pointer ${
                    active
                      ? 'bg-[#3535D9] text-white'
                      : 'text-[#E5E7EB] hover:bg-white/5 hover:text-white'
                  }`}
                >
                  <FileText className="w-4 h-4 shrink-0" />
                  <span>
                    {doc.number}. {doc.title}
                  </span>
                </button>
              );
            })}
          </nav>

          {/* Active Legal Document Content */}
          <article className="lg:col-span-8 bg-[#10102D] border border-white/10 rounded-xl p-6 sm:p-8 space-y-6">
            <div className="border-b border-white/10 pb-5 space-y-2">
              <div className="text-xs text-[#E5E7EB]/70">
                <span>Documento Legal {currentDoc.number}</span>
                <span aria-hidden="true"> · </span>
                <span>Plantilla Editable</span>
                <span aria-hidden="true"> · </span>
                <span>{siteConfig.legalJurisdiction}</span>
              </div>
              <h1 className="text-2xl sm:text-3xl font-bold text-white">{currentDoc.title}</h1>
              <p className="text-sm text-[#E5E7EB]/85">{currentDoc.summary}</p>
            </div>

            <div className="space-y-6">
              {currentDoc.sections.map((sec) => (
                <section key={sec.heading} className="space-y-2">
                  <h2 className="text-base sm:text-lg font-semibold text-white">{sec.heading}</h2>
                  <p className="text-sm text-[#E5E7EB]/85 leading-relaxed">{sec.body}</p>
                </section>
              ))}

              <section className="pt-4 border-t border-white/10 space-y-2">
                <h2 className="text-base font-semibold text-white">
                  Disposición Jurisdiccional Personalizada
                </h2>
                <p className="text-sm text-[#E5E7EB]/85 leading-relaxed">{customSectionNote}</p>
                <p className="text-xs text-[#E5E7EB]/70">
                  Contacto oficial para asuntos legales y privacidad: {siteConfig.contactEmail}
                </p>
              </section>
            </div>
          </article>
        </div>
      </div>
    </div>
  );
};
