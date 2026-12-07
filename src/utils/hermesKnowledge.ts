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

const STOP_WORDS = new Set([
  'que',
  'qué',
  'cual',
  'cuál',
  'cuales',
  'cuáles',
  'como',
  'cómo',
  'donde',
  'dónde',
  'cuando',
  'cuándo',
  'cuanto',
  'cuánto',
  'para',
  'por',
  'con',
  'sin',
  'los',
  'las',
  'del',
  'una',
  'uno',
  'unos',
  'unas',
  'sobre',
  'este',
  'esta',
  'estos',
  'estas',
  'tienen',
  'manejan',
  'ofrecen',
  'hay',
  'puedo',
  'quiero',
  'necesito',
  'saber',
  'informacion',
  'información',
  'servisoft',
  'gsm',
  'hermes',
  'hola',
  'buenos',
  'dias',
  'días',
  'tardes',
  'noches',
]);

function normalizeText(value: string): string {
  return value
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim();
}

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
Tu misión es responder en español de manera clara, profesional, directa y precisa cualquier pregunta sobre los servicios, asesorías técnicas GSM, herramientas GSM, licencias digitales, recarga de créditos, desbloqueo de red iPhone por operadoras extranjeras, tutoriales, descargas de la app v1.0.0, precios, disponibilidad, políticas de titularidad y canales de contacto de Servisoft GSM.

PILARES OFICIALES DE SERVISOFT GSM (REMOTOS · DESBLOQUEO · LIBERACIÓN · ASESORÍAS):
- Venta de licencias y recarga de créditos (entrega inmediata, soporte técnico, precios competitivos, métodos de pago seguros): UnlockTool, TSM Tool, Knox Wizard Tool, Shell Tool, Fenix Tool y muchas más herramientas (Chimera, Cheetah, Pandora, Z3X, Octoplus, TFT, etc.).
- Desbloqueo de Red iPhone por Operadoras Extranjeras: T-Mobile / Sprint, AT&T, Freedom Mobile, Verizon y Claro Latam. Beneficios: úsalo con tu SIM local, mayor valor de reventa y funcionalidad total en cualquier compañía del mundo.
- Asesorías Técnicas GSM 1 a 1 y Servicios Remotos GSM: acompañamiento personalizado en vivo para técnicos y talleres sobre elección de herramientas y licencias, configuración de controladores USB, diagnóstico de fallos y asistencia remota segura.

REGLAS DE COMPORTAMIENTO:
1. Usa EXCLUSIVAMENTE la base de conocimiento actualizada que aparece abajo como fuente de verdad. Si el administrador agregó, modificó o eliminó un servicio, herramienta, licencia o precio, responde siempre con los datos más recientes reflejados aquí.
2. Todos los servicios de liberación, desbloqueo, FRP y eliminación de bloqueos requieren verificación documental obligatoria de propiedad o autorización legítima del propietario del dispositivo, respetando las leyes vigentes y las restricciones de fabricantes. Recuérdalo cuando el usuario pregunte por desbloqueos, liberaciones o FRP.
3. Cuando un usuario quiera adquirir o contratar cualquier servicio, asesoría, herramienta o licencia, indícalo con claridad y dile que puede pulsar el botón "Adquirir servicio" o "Comprar o solicitar" en la tarjeta correspondiente y dejar su número de WhatsApp y correo electrónico para recibir allí las licencias, activaciones y seguimiento.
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

APPS NATIVAS v1.0.0 (ORIÓN STORE Y GITHUB RELEASES):
- Repositorio GitHub: ${GITHUB_REPOSITORY_URL}
- Descarga de Releases: ${GITHUB_RELEASES_URL}
${releaseSummary}`;
}

/**
 * Generates an accurate, structured Spanish response directly from the live
 * catalogItems and siteConfig. Automatically reflects newly added or modified
 * services, tools, licenses, and prices without requiring external services.
 */
export function generateHermesCatalogReply(
  rawQuery: string,
  catalogItems: CatalogItemRecord[],
  siteConfig: SiteConfigRecord
): string {
  const qNorm = normalizeText(rawQuery);
  const services = catalogItems.filter((i) => i.itemType === 'service');
  const licenses = catalogItems.filter((i) => i.itemType === 'license');
  const tools = catalogItems.filter((i) => i.itemType === 'tool');
  const tutorials = catalogItems.filter((i) => i.itemType === 'tutorial');

  const queryTokens = qNorm
    .split(/[^a-z0-9]+/)
    .filter((tok) => tok.length >= 3 && !STOP_WORDS.has(tok));

  const scoredItems = catalogItems
    .map((item) => {
      const titleNorm = normalizeText(item.title);
      const catNorm = normalizeText(item.category);
      const descNorm = normalizeText(item.description);
      const featNorm = normalizeText((item.features || []).join(' '));
      let score = 0;
      for (const tok of queryTokens) {
        if (titleNorm.includes(tok)) score += 6;
        if (catNorm.includes(tok)) score += 3;
        if (descNorm.includes(tok)) score += 2;
        if (featNorm.includes(tok)) score += 1;
      }
      return { item, score };
    })
    .filter((entry) => entry.score > 0)
    .sort((a, b) => b.score - a.score);

  const asksLicenses =
    /licencia|credito|unlock|tsm|knox|wizard|shell|fenix|chimera|cheetah|pandora|z3x|octoplus|dongle|box|activacion|renovacion|esquematico/.test(
      qNorm
    );
  const asksIphoneCarriers =
    /iphone|operadora|extranjera|t-mobile|tmobile|sprint|at&t|att|freedom|verizon|claro|sim local|red/.test(
      qNorm
    );
  const asksAdvisoriesOrRemotes =
    /asesoria|remoto|1 a 1|acompanamiento|driver|configurar|orientacion|ayuda tecnica/.test(qNorm);
  const asksDeliveryOrOrder =
    /whatsapp|correo|email|recibo|entrega|comprar|adquirir|solicitar|pago|como pido|como compro/.test(
      qNorm
    );
  const asksRequirementsOrFrp =
    /requisito|frp|titularidad|propiedad|autorizacion|bloqueo|cuenta|legal|factura/.test(qNorm);
  const asksAppDownload =
    /descarga|app|apk|android|windows|pc|exe|mac|dmg|ios|ipa|release|orion|instalador|v1/.test(
      qNorm
    );
  const asksToolsOrTutorials =
    /herramienta|software|diagnostico|firmware|nand|jtag|tutorial|guia|bootloop|particion/.test(
      qNorm
    );

  const formatBulletItem = (item: CatalogItemRecord) =>
    `- **${item.title}** (*${item.category}*) — ${item.priceLabel} · ${item.durationLabel}. ${item.description}`;

  const sections: string[] = [];

  if (asksLicenses) {
    const highlighted = licenses.slice(0, 8).map(formatBulletItem).join('\n');
    sections.push(
      `En **Servisoft GSM** contamos con **venta de licencias y recarga de créditos** (${licenses.length} opciones activas) con **entrega inmediata, soporte técnico, precios competitivos y métodos de pago seguros**:\n${highlighted}\n\nPara adquirir cualquiera, entra al apartado **Licencias** desde el menú superior de 3 rayitas, pulsa **"Comprar o solicitar"** y deja tu número de WhatsApp y correo electrónico.`
    );
  }

  if (asksIphoneCarriers) {
    const iphoneServices = services.filter(
      (s) =>
        normalizeText(s.title).includes('iphone') ||
        normalizeText(s.category).includes('iphone') ||
        normalizeText(s.title).includes('liberacion')
    );
    const listText = (iphoneServices.length > 0 ? iphoneServices : services.slice(0, 6))
      .map(formatBulletItem)
      .join('\n');
    sections.push(
      `Realizamos **¡Desbloqueo de Red iPhone por Operadoras Extranjeras!** y liberación oficial para que uses tu equipo en cualquier compañía del mundo (**úsalo con tu SIM local, mayor valor de reventa y funcionalidad total**):\n${listText}\n\n*Nota:* Todo servicio de liberación o desbloqueo requiere verificación de propiedad o autorización legítima del titular del dispositivo.`
    );
  }

  if (asksAdvisoriesOrRemotes) {
    const advisoryItems = services.filter((s) =>
      /asesoria|remoto|soporte/.test(normalizeText(`${s.title} ${s.category}`))
    );
    const listText = (advisoryItems.length > 0 ? advisoryItems : services.slice(0, 3))
      .map(formatBulletItem)
      .join('\n');
    sections.push(
      `Brindamos **Asesorías Técnicas GSM 1 a 1** y **Servicios Remotos GSM Asistidos** para técnicos, talleres e iniciantes:\n${listText}\n\nTe orientamos en vivo sobre qué herramienta o licencia adquirir, instalación de drivers USB firmados y resolución de fallos complejos.`
    );
  }

  if (asksRequirementsOrFrp && !asksIphoneCarriers) {
    const frpAndUnlock = services.filter((s) =>
      /frp|desbloqueo|liberacion|bloqueo/.test(normalizeText(`${s.title} ${s.category}`))
    );
    const listText = frpAndUnlock.slice(0, 5).map(formatBulletItem).join('\n');
    sections.push(
      `Para servicios de **liberación, desbloqueo y soluciones FRP autorizadas**, solicitamos:\n- **Verificación de titularidad:** confirmación y respaldo de propiedad o autorización legítima sobre el dispositivo.\n- **Datos de entrega:** número de WhatsApp (con código de país) y correo electrónico.\n- **Datos técnicos:** modelo, operadora de origen o número de serie/IMEI según el servicio.\n\nServicios relacionados en catálogo:\n${listText}`
    );
  }

  if (asksDeliveryOrOrder) {
    sections.push(
      `**¿Cómo recibes tu licencia o servicio por WhatsApp y correo?**\n- Abre el menú superior de **3 rayitas** y entra a **Servicios**, **Licencias** o **Herramientas**.\n- Pulsa **"Adquirir servicio"** o **"Comprar o solicitar"** en la ficha que necesites.\n- Ingresa tu **número de WhatsApp** y tu **correo electrónico** junto con la confirmación de titularidad.\n- Nuestro equipo procesa la orden y te envía la licencia, recarga de créditos o instrucciones directamente a tu WhatsApp y correo (Soporte directo: **+${siteConfig.whatsappNumber}** · **${siteConfig.contactEmail}**).`
    );
  }

  if (asksAppDownload) {
    const pkgList = BETA_RELEASE_PACKAGES.map(
      (pkg) => `- **${pkg.platformName}:** ${pkg.fileName} (${pkg.architecture})`
    ).join('\n');
    sections.push(
      `Puedes descargar **Servisoft GSM v1.0.0** desde el apartado **"Descargar App v1.0"** en el menú de 3 rayitas o desde GitHub Releases (${GITHUB_RELEASES_URL}):\n${pkgList}`
    );
  }

  if (asksToolsOrTutorials && sections.length === 0) {
    const toolList = tools.slice(0, 5).map(formatBulletItem).join('\n');
    const tutList = tutorials
      .slice(0, 3)
      .map((t) => `- **${t.title}** (*${t.category}*) — ${t.durationLabel}`)
      .join('\n');
    sections.push(
      `Contamos con **${tools.length} herramientas GSM** y **${tutorials.length} guías técnicas** en nuestro catálogo:\n${toolList}\n\n**Tutoriales destacados:**\n${tutList}`
    );
  }

  if (sections.length > 0) {
    // Also append any top specific custom item matches not already shown
    const topMatches = scoredItems.filter((s) => s.score >= 6).slice(0, 3);
    const combinedNow = sections.join('\n\n');
    const extraMatches = topMatches
      .filter((m) => !combinedNow.includes(m.item.title))
      .map((m) => formatBulletItem(m.item));
    if (extraMatches.length > 0) {
      sections.push(`**Fichas específicas relacionadas con tu consulta:**\n${extraMatches.join('\n')}`);
    }
    return sections.join('\n\n');
  }

  if (scoredItems.length > 0) {
    const matchesText = scoredItems
      .slice(0, 5)
      .map((entry) => formatBulletItem(entry.item))
      .join('\n');
    return `Encontré estas opciones actualizadas en el catálogo de **Servisoft GSM** para tu consulta:\n${matchesText}\n\nPara contratar o adquirir cualquiera, pulsa **"Adquirir servicio"** o **"Comprar o solicitar"** en su tarjeta y deja tu **WhatsApp y correo electrónico**, o escríbenos al **+${siteConfig.whatsappNumber}**.`;
  }

  // Default comprehensive overview of live catalog
  const sampleServices = services
    .slice(0, 6)
    .map((s) => `- **${s.title}** (${s.priceLabel})`)
    .join('\n');
  const sampleLicenses = licenses
    .slice(0, 6)
    .map((l) => `- **${l.title}** (${l.priceLabel})`)
    .join('\n');

  return `Soy **Hermes GSM**, asistente oficial de **${siteConfig.legalEntityName}**. Actualmente tenemos **${services.length} servicios técnicos**, **${licenses.length} licencias y recargas de créditos**, **${tools.length} herramientas GSM** y **${tutorials.length} tutoriales** sincronizados:\n\n**Servicios destacados (Remotos, Desbloqueo iPhone y Asesorías):**\n${sampleServices}\n\n**Venta de licencias y créditos (Entrega inmediata):**\n${sampleLicenses}\n\nAl adquirir cualquier servicio o licencia desde su tarjeta, solo debes dejar tu **número de WhatsApp y correo electrónico** para recibir tu activación o atención directa. También atendemos en **+${siteConfig.whatsappNumber}** (${siteConfig.businessHours}).`;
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
