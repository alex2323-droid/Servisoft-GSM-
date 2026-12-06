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

const AVAILABILITY_LABELS: Record<CatalogItemRecord['availability'], string> = {
  available: 'Disponible',
  consultation: 'Bajo consulta técnica',
  maintenance: 'En actualización / mantenimiento',
};

export function buildHermesSystemInstruction(
  catalogItems: CatalogItemRecord[],
  siteConfig: SiteConfigRecord
): string {
  const services = catalogItems.filter((i) => i.itemType === 'service');
  const tools = catalogItems.filter((i) => i.itemType === 'tool');
  const licenses = catalogItems.filter((i) => i.itemType === 'license');
  const tutorials = catalogItems.filter((i) => i.itemType === 'tutorial');

  const formatList = (items: CatalogItemRecord[]) =>
    items.length === 0
      ? '  (Sin elementos activos en este momento)'
      : items
          .map((item) => {
            const feats = item.features?.length ? ` | Características: ${item.features.join('; ')}` : '';
            return `- ${item.title} [${item.category}] | Precio: ${item.priceLabel} | Duración/Tiempo: ${item.durationLabel} | Estado: ${AVAILABILITY_LABELS[item.availability]} | Descripción: ${item.description}${feats}`;
          })
          .join('\n');

  const releaseSummary = BETA_RELEASE_PACKAGES.map(
    (pkg) => `- ${pkg.platformName}: ${pkg.fileName} (${pkg.extension}, ${pkg.architecture})`
  ).join('\n');

  return `Eres Hermes GSM, el asistente técnico oficial de SERVISOFT GSM.
Tu misión es responder en español de manera clara, profesional, directa y precisa cualquier pregunta sobre los servicios, herramientas GSM, licencias digitales, tutoriales, descargas de la app Beta .1, precios, disponibilidad, políticas de titularidad y canales de contacto de Servisoft GSM.

REGLAS DE COMPORTAMIENTO:
1. Usa EXCLUSIVAMENTE la base de conocimiento actualizada que aparece abajo como fuente de verdad. Si el administrador agregó, modificó o eliminó un servicio, herramienta, licencia o precio, responde siempre con los datos más recientes reflejados aquí.
2. Todos los servicios de liberación, desbloqueo, FRP y eliminación de bloqueos requieren verificación documental obligatoria de propiedad o autorización legítima del propietario del dispositivo, respetando las leyes vigentes y las restricciones de fabricantes. Recuérdalo cuando el usuario pregunte por desbloqueos, liberaciones o FRP.
3. Cuando un usuario quiera adquirir o contratar cualquier servicio, herramienta o licencia, indícale que puede pulsar el botón "Adquirir servicio" o "Comprar licencia" en la tarjeta correspondiente y dejar su número de WhatsApp y correo electrónico para recibir allí las licencias, activaciones y seguimiento.
4. Si el usuario pregunta por un servicio que no figura en el catálogo actual, indícalo con honestidad y sugiere consultar con un asesor por WhatsApp (+${siteConfig.whatsappNumber}) o desde el apartado de Contacto.
5. Mantén respuestas útiles, estructuradas y concisas (en español natural, sin relleno innecesario).

DATOS DE CONTACTO Y EMPRESA ACTUALIZADOS:
- Empresa: ${siteConfig.legalEntityName}
- Sitio web oficial en vivo: ${VERCEL_APP_URL}
- WhatsApp oficial: +${siteConfig.whatsappNumber}
- Correo de soporte: ${siteConfig.contactEmail}
- Horario de atención: ${siteConfig.businessHours}
- Jurisdicción: ${siteConfig.legalJurisdiction}

SERVICIOS TÉCNICOS ACTUALES (${services.length}):
${formatList(services)}

HERRAMIENTAS GSM Y SOFTWARE ACTUALES (${tools.length}):
${formatList(tools)}

LICENCIAS Y SERVICIOS DIGITALES ACTUALES (${licenses.length}):
${formatList(licenses)}

TUTORIALES Y RECURSOS TÉCNICOS ACTUALES (${tutorials.length}):
${formatList(tutorials)}

APPS NATIVAS BETA .1 (ORIÓN STORE Y GITHUB RELEASES):
- Repositorio GitHub: ${GITHUB_REPOSITORY_URL}
- Descarga de Releases: ${GITHUB_RELEASES_URL}
${releaseSummary}`;
}

export function sanitizeChatHistory(
  rawHistory: unknown,
  maxTurns = 12
): HermesChatMessage[] {
  if (!Array.isArray(rawHistory)) return [];
  const cleaned: HermesChatMessage[] = [];
  for (const entry of rawHistory) {
    if (!entry || typeof entry !== 'object') continue;
    const role = (entry as { role?: unknown }).role;
    const text = (entry as { text?: unknown }).text;
    if ((role === 'user' || role === 'model') && typeof text === 'string') {
      const trimmed = text.trim().slice(0, 2000);
      if (trimmed) {
        cleaned.push({ role, text: trimmed });
      }
    }
  }
  return cleaned.slice(-maxTurns);
}
