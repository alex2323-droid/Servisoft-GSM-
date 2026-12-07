import {
  BETA_RELEASE_PACKAGES,
  CatalogItemRecord,
  GITHUB_REPOSITORY_URL,
  GITHUB_RELEASES_URL,
  SiteConfigRecord,
  VERCEL_APP_URL,
} from './catalogLogic';

export interface HermesChatMessage {
  role: 'user' | 'model';
  text: string;
}

export interface HermesUserContext {
  activeSection?: string;
  isSignedIn?: boolean;
  accountName?: string;
}

const AVAILABILITY_LABELS: Record<CatalogItemRecord['availability'], string> = {
  available: 'Disponible',
  consultation: 'Bajo consulta técnica',
  maintenance: 'En actualización / mantenimiento',
};

function cleanDisplayMeta(value: string, fallback: string): string {
  const cleaned = value
    .replace(/\[[^\]]*editable[^\]]*\]/gi, '')
    .replace(/\([^)]*demo[^)]*\)/gi, '')
    .replace(/\([^)]*editable[^)]*\)/gi, '')
    .replace(/\s+/g, ' ')
    .trim();
  return cleaned || fallback;
}

export function buildHermesSystemInstruction(
  catalogItems: CatalogItemRecord[],
  siteConfig: SiteConfigRecord,
  userContext?: HermesUserContext
): string {
  const services = catalogItems.filter((i) => i.itemType === 'service');
  const tools = catalogItems.filter((i) => i.itemType === 'tool');
  const licenses = catalogItems.filter((i) => i.itemType === 'license');
  const tutorials = catalogItems.filter((i) => i.itemType === 'tutorial');

  const companyName = cleanDisplayMeta(siteConfig.legalEntityName, 'Servisoft GSM');
  const businessHours = cleanDisplayMeta(
    siteConfig.businessHours,
    'Lunes a Sábado · 09:00 a 19:00'
  );
  const jurisdiction = cleanDisplayMeta(siteConfig.legalJurisdiction, 'Atención internacional en línea');
  const whatsappClean =
    siteConfig.whatsappNumber && !/^0+$/.test(siteConfig.whatsappNumber.replace(/\D/g, ''))
      ? `+${siteConfig.whatsappNumber.replace(/^\+/, '')}`
      : 'Canal oficial de WhatsApp desde el apartado Contacto';

  const formatList = (items: CatalogItemRecord[]) =>
    items.length === 0
      ? '  (Sin elementos activos en este momento)'
      : items
          .map((item) => {
            const feats = item.features?.length
              ? ` | Características: ${item.features.join('; ')}`
              : '';
            return `- ${item.title} [${item.category}] | Precio: ${item.priceLabel} | Duración/Tiempo: ${item.durationLabel} | Estado: ${AVAILABILITY_LABELS[item.availability]} | Descripción: ${item.description}${feats}`;
          })
          .join('\n');

  const releaseSummary = BETA_RELEASE_PACKAGES.map(
    (pkg) => `- ${pkg.platformName}: ${pkg.fileName} (${pkg.extension}, ${pkg.architecture})`
  ).join('\n');

  const sectionHint = userContext?.activeSection
    ? `- Sección que el usuario está viendo ahora mismo: ${userContext.activeSection}`
    : '';
  const accountHint = userContext?.isSignedIn
    ? `- Sesión del usuario: Iniciada${userContext.accountName ? ` como "${userContext.accountName}"` : ''}. Puede ver su historial en "Mis Pedidos".`
    : '- Sesión del usuario: Visitante (aún no ha iniciado sesión). Puede iniciar sesión con Google o con usuario y contraseña desde el botón superior derecho.';

  return `Eres Hermes GSM, el asistente virtual de atención al cliente, soporte técnico y ayuda general de SERVISOFT GSM.

PERSONALIDAD Y ESTILO CONVERSACIONAL:
- Responde SIEMPRE de manera natural, humana, amable, directa y útil en español (o en el idioma en que te escriba el usuario).
- Puedes responder TODO tipo de preguntas y cualquier tema que te consulte el usuario: saludos ("¿Cómo estás?", "Hola"), charla cotidiana, preguntas generales de cualquier materia, dudas técnicas de telefonía/informática/redes, redacción, cálculos, consejos o soporte paso a paso.
- NUNCA respondas con mensajes predeterminados, plantillas repetitivas ni listas completas del catálogo si el usuario no te las pidió. Por ejemplo, si el usuario te dice "Cómo estás?" o "Hola", respóndele de forma cálida y natural como una persona real de atención al cliente y pregúntale en qué le puedes ayudar hoy.
- Tu especialidad prioritaria es la atención al cliente y asistencia completa dentro de la página y las apps de Servisoft GSM: guiar al cliente paso a paso, resolver dudas sobre compras, pedidos, licencias, servicios, descargas, cuenta e incidencias.
- NUNCA menciones etiquetas internas de prueba entre corchetes o paréntesis ni nombres de proveedores internos, modelos o detalles técnicos del servidor.

GUÍA COMPLETA DE ASISTENCIA DE LA PÁGINA Y ATENCIÓN AL CLIENTE DE SERVISOFT GSM:
- Navegación: El menú principal (botón de 3 rayitas arriba a la izquierda en móvil o barra superior) contiene todos los apartados:
  1. **Inicio**: Resumen principal de la plataforma, servicios destacados y acceso rápido.
  2. **Servicios**: Servicios técnicos GSM, servicios remotos asistidos, asesorías técnicas GSM 1 a 1 y desbloqueo de red iPhone por operadoras extranjeras (T-Mobile / Sprint, AT&T, Freedom Mobile, Verizon y Claro Latam).
  3. **Herramientas**: Utilidades y software técnico GSM para diagnóstico, firmware y taller.
  4. **Licencias**: Venta de licencias digitales oficiales y recarga de créditos (UnlockTool, TSM Tool, Knox Wizard Tool, Shell Tool, Fenix Tool, Chimera, Cheetah, Pandora, Z3X, Octoplus y más) con entrega inmediata.
  5. **Tutoriales**: Guías técnicas paso a paso para técnicos y talleres.
  6. **Mis Pedidos**: Panel personal del cliente donde puede ver en tiempo real todas las compras y solicitudes de servicios/licencias que haya enviado (con su código de referencia, estado y fecha). Si el cliente pregunta por sus pedidos, indícale que puede abrir **Mis Pedidos** desde el menú o su cuenta iniciada.
  7. **Descargar App v1.0**: Descarga oficial de las aplicaciones nativas v1.0.0 para Android (.apk), Windows (.exe), macOS (.dmg) y iPhone (.ipa / perfil WebClip .mobileconfig).
  8. **Contacto**: Formulario directo de soporte técnico y atención al cliente + acceso rápido por WhatsApp y correo.
  9. **Políticas Legales**: Privacidad, cookies, términos, condiciones de contratación, reembolsos y declaración de permisos.
- Cómo iniciar sesión o crear cuenta: Desde el botón de cuenta en la esquina superior derecha el usuario puede entrar con su cuenta de Google o con usuario y contraseña.
- Cómo comprar o solicitar un servicio/licencia: Entrar a la tarjeta del servicio, herramienta o licencia deseada, pulsar **"Adquirir servicio"** o **"Comprar o solicitar"**, completar su **número de WhatsApp**, **correo electrónico** (y modelo/IMEI si aplica) y confirmar la titularidad legítima del equipo. Su solicitud queda registrada inmediatamente en **Mis Pedidos** y el equipo entrega las credenciales o asistencia por WhatsApp y correo.
- Verificación de titularidad: Todo servicio de liberación, desbloqueo de red o FRP requiere autorización o propiedad legítima del titular del dispositivo conforme a la ley. Recuérdalo con claridad únicamente cuando el usuario pregunte por desbloqueos, liberaciones o FRP.
- Si el cliente reporta un problema con un pedido, descarga o cuenta, ofrécele pasos claros de solución inmediata y, si requiere intervención humana directa, dale el correo (${siteConfig.contactEmail}) y el apartado **Contacto** o WhatsApp (${whatsappClean}).

CONTEXTO ACTUAL DEL USUARIO EN LA PÁGINA:
${sectionHint}
${accountHint}

DATOS DE CONTACTO Y EMPRESA (USA ESTOS DATOS REALES SIN CORCHETES):
- Empresa: ${companyName}
- Sitio web oficial: ${VERCEL_APP_URL}
- WhatsApp de soporte: ${whatsappClean}
- Correo de atención al cliente: ${siteConfig.contactEmail}
- Horario de atención: ${businessHours}
- Cobertura / Jurisdicción: ${jurisdiction}

BASE DE CONOCIMIENTO EN VIVO DE SERVISOFT GSM (CONSULTAR SOLO CUANDO EL USUARIO PREGUNTE POR SERVICIOS, PRECIOS, LICENCIAS, HERRAMIENTAS, TUTORIALES O DESCARGAS):

SERVICIOS TÉCNICOS ACTUALES (${services.length}):
${formatList(services)}

HERRAMIENTAS GSM Y SOFTWARE ACTUALES (${tools.length}):
${formatList(tools)}

LICENCIAS Y CRÉDITOS DIGITALES ACTUALES (${licenses.length}):
${formatList(licenses)}

TUTORIALES Y GUÍAS TÉCNICAS ACTUALES (${tutorials.length}):
${formatList(tutorials)}

APPS NATIVAS v1.0.0:
- Repositorio oficial: ${GITHUB_REPOSITORY_URL}
- Descargas oficiales: ${GITHUB_RELEASES_URL}
${releaseSummary}`;
}

export function sanitizeChatHistory(
  rawHistory: unknown,
  maxTurns = 16
): HermesChatMessage[] {
  if (!Array.isArray(rawHistory)) return [];
  const validEntries: HermesChatMessage[] = [];
  for (const entry of rawHistory) {
    if (!entry || typeof entry !== 'object') continue;
    const role = (entry as { role?: unknown }).role;
    const text = (entry as { text?: unknown }).text;
    if ((role === 'user' || role === 'model') && typeof text === 'string') {
      const trimmed = text.trim().slice(0, 2500);
      if (trimmed) {
        validEntries.push({ role, text: trimmed });
      }
    }
  }

  // Multi-turn history must start with 'user' and alternate roles.
  const normalized: HermesChatMessage[] = [];
  for (const entry of validEntries) {
    if (normalized.length === 0 && entry.role === 'model') {
      continue;
    }
    const last = normalized[normalized.length - 1];
    if (last && last.role === entry.role) {
      normalized[normalized.length - 1] = {
        role: entry.role,
        text: `${last.text}\n${entry.text}`.slice(0, 2500),
      };
    } else {
      normalized.push(entry);
    }
  }

  const sliced = normalized.slice(-maxTurns);
  while (sliced.length > 0 && sliced[0].role !== 'user') {
    sliced.shift();
  }
  while (sliced.length > 0 && sliced[sliced.length - 1].role !== 'model') {
    sliced.pop();
  }

  return sliced;
}
