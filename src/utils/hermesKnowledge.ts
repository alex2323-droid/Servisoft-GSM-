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
  consultation: 'Bajo consulta',
  maintenance: 'Mantenimiento',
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

function normalizeQuery(value: string): string {
  return value
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim();
}

function findRelevantCatalogItems(
  catalogItems: CatalogItemRecord[],
  query?: string,
  limit = 5
): CatalogItemRecord[] {
  if (!query || !query.trim()) return [];
  const tokens = normalizeQuery(query)
    .split(/[^a-z0-9]+/)
    .filter((t) => t.length >= 3);
  if (tokens.length === 0) return [];

  return catalogItems
    .map((item) => {
      const hayTitle = normalizeQuery(`${item.title} ${item.category}`);
      const hayBody = normalizeQuery(`${item.description} ${(item.features || []).join(' ')}`);
      let score = 0;
      for (const tok of tokens) {
        if (hayTitle.includes(tok)) score += 4;
        else if (hayBody.includes(tok)) score += 1;
      }
      return { item, score };
    })
    .filter((entry) => entry.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map((entry) => entry.item);
}

export function buildHermesSystemInstruction(
  catalogItems: CatalogItemRecord[],
  siteConfig: SiteConfigRecord,
  userContext?: HermesUserContext,
  userQuery?: string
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
  const whatsappClean =
    siteConfig.whatsappNumber && !/^0+$/.test(siteConfig.whatsappNumber.replace(/\D/g, ''))
      ? `+${siteConfig.whatsappNumber.replace(/^\+/, '')}`
      : 'Apartado Contacto';

  const formatCompact = (items: CatalogItemRecord[]) =>
    items.length === 0
      ? '(ninguno)'
      : items
          .map(
            (i) =>
              `- ${i.title} [${i.category}] (${i.priceLabel}, ${i.durationLabel}, ${AVAILABILITY_LABELS[i.availability]})`
          )
          .join('\n');

  const relevantItems = findRelevantCatalogItems(catalogItems, userQuery, 5);
  const relevantDetailsBlock =
    relevantItems.length > 0
      ? `\nDETALLE DE FICHAS RELACIONADAS CON ESTA CONSULTA:\n${relevantItems
          .map(
            (item) =>
              `- ${item.title}: ${item.description}${item.features?.length ? ` [${item.features.slice(0, 3).join('; ')}]` : ''}`
          )
          .join('\n')}`
      : '';

  const sectionHint = userContext?.activeSection
    ? `Sección actual: ${userContext.activeSection}.`
    : '';
  const accountHint = userContext?.isSignedIn
    ? `Cuenta: sesión iniciada${userContext.accountName ? ` (${userContext.accountName})` : ''}; puede ver sus compras en "Mis Pedidos".`
    : 'Cuenta: visitante sin sesión iniciada (puede entrar con Google o usuario/contraseña arriba a la derecha).';

  const releaseSummary = BETA_RELEASE_PACKAGES.map(
    (pkg) => `${pkg.platformName}: ${pkg.fileName}`
  ).join(' | ');

  return `Eres Hermes GSM, asistente de atención al cliente, soporte técnico y ayuda general de Servisoft GSM.

REGLAS DE RESPUESTA:
- Responde de forma natural, cálida, clara y directa en el idioma del usuario (por defecto español).
- Puedes responder TODO tipo de preguntas y cualquier tema (saludos, charla cotidiana, cultura general, tecnología, telefonía GSM o dudas paso a paso sobre la plataforma).
- Nunca respondas con mensajes predeterminados ni listas del catálogo si el usuario no las pidió. Ante un saludo como "Hola" o "¿Cómo estás?", responde breve y amablemente preguntando en qué ayudar.
- Nunca menciones etiquetas internas entre corchetes, "Orión Store" ni nombres técnicos internos de proveedores o servidores.
- Si preguntan por liberaciones, desbloqueos o FRP, recuerda brevemente que requieren verificación de propiedad o autorización legítima del titular.

ATENCIÓN AL CLIENTE EN SERVISOFT GSM:
- Apartados del menú: Inicio, Servicios (técnicos, remotos, asesorías GSM 1 a 1 y desbloqueo iPhone T-Mobile/Sprint, AT&T, Freedom Mobile, Verizon, Claro Latam), Herramientas, Licencias (UnlockTool, TSM, Knox Wizard, Shell, Fenix, Chimera, etc. con entrega inmediata), Tutoriales, Mis Pedidos (historial y estado en tiempo real), Descargar App v1.0 (Android APK, Windows EXE, macOS DMG, iPhone IPA/WebClip), Contacto y Políticas Legales.
- Cómo pedir/comprar: Abrir la tarjeta deseada -> pulsar "Adquirir servicio" o "Comprar o solicitar" -> ingresar WhatsApp, correo electrónico y confirmación de titularidad -> el pedido aparece al instante en "Mis Pedidos" y se entrega por WhatsApp y correo.
- Soporte directo: ${companyName} | Web: ${VERCEL_APP_URL} | WhatsApp: ${whatsappClean} | Correo: ${siteConfig.contactEmail} | Horario: ${businessHours}.
- Descargas GitHub: ${GITHUB_REPOSITORY_URL} (${GITHUB_RELEASES_URL}) -> ${releaseSummary}.
- Contexto del cliente: ${sectionHint} ${accountHint}

CATÁLOGO EN VIVO (usar solo cuando pregunten por servicios, herramientas, licencias o tutoriales):
SERVICIOS (${services.length}):
${formatCompact(services)}
HERRAMIENTAS (${tools.length}):
${formatCompact(tools)}
LICENCIAS (${licenses.length}):
${formatCompact(licenses)}
TUTORIALES (${tutorials.length}):
${formatCompact(tutorials)}${relevantDetailsBlock}`;
}

export function sanitizeChatHistory(
  rawHistory: unknown,
  maxTurns = 12
): HermesChatMessage[] {
  if (!Array.isArray(rawHistory)) return [];
  const validEntries: HermesChatMessage[] = [];
  for (const entry of rawHistory) {
    if (!entry || typeof entry !== 'object') continue;
    const role = (entry as { role?: unknown }).role;
    const text = (entry as { text?: unknown }).text;
    if ((role === 'user' || role === 'model') && typeof text === 'string') {
      const trimmed = text.trim().slice(0, 2000);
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
        text: `${last.text}\n${entry.text}`.slice(0, 2000),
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
