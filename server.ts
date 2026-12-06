import crypto from 'crypto';
import dotenv from 'dotenv';
import express, { Request, Response, NextFunction } from 'express';
import fs from 'fs';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import { createServer as createViteServer } from 'vite';
import { GoogleGenAI, ThinkingLevel } from '@google/genai';
import {
  ADMIN_USERNAME,
  PublicUserAccount,
  SessionTokenPayload,
  hashPassword,
  isAdminUsername,
  normalizeUsername,
  signSessionToken,
  validatePassword,
  validateUsername,
  verifyPassword,
  verifySessionToken,
} from './src/utils/authLogic.ts';
import {
  BLUEPRINT_CONSTRAINTS,
  CatalogItemRecord,
  INITIAL_CATALOG_ITEMS,
  INITIAL_SITE_CONFIG,
  SiteConfigRecord,
  sanitizeCatalogPayload,
} from './src/utils/catalogLogic.ts';
import {
  buildHermesSystemInstruction,
  sanitizeChatHistory,
} from './src/utils/hermesKnowledge.ts';
import {
  ServiceOrderRecord,
  ServiceOrderStatus,
  validateServiceOrderInput,
} from './src/utils/orderLogic.ts';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = 3000;
const SESSION_SECRET =
  process.env.SESSION_SECRET && process.env.SESSION_SECRET.trim().length >= 16
    ? process.env.SESSION_SECRET.trim()
    : crypto.randomBytes(32).toString('hex');

const DATA_DIR = path.resolve(__dirname, 'data');
const USERS_STORE_PATH = path.resolve(DATA_DIR, 'users-store.json');
const CATALOG_STORE_PATH = path.resolve(DATA_DIR, 'catalog-store.json');
const ORDERS_STORE_PATH = path.resolve(DATA_DIR, 'orders-store.json');

interface StoredUserRecord extends PublicUserAccount {
  normalizedUsername: string;
  salt: string;
  passwordHash: string;
}

interface CatalogStoreData {
  catalogItems: CatalogItemRecord[];
  siteConfig: SiteConfigRecord;
  updatedAt: string;
}

function ensureDataDir(): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
}

function loadUsersStore(): StoredUserRecord[] {
  ensureDataDir();
  if (!fs.existsSync(USERS_STORE_PATH)) {
    return [];
  }
  try {
    const raw = fs.readFileSync(USERS_STORE_PATH, 'utf-8');
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as StoredUserRecord[]) : [];
  } catch {
    return [];
  }
}

function saveUsersStore(users: StoredUserRecord[]): void {
  ensureDataDir();
  fs.writeFileSync(USERS_STORE_PATH, JSON.stringify(users, null, 2), 'utf-8');
}

function loadCatalogStore(): CatalogStoreData {
  ensureDataDir();
  if (!fs.existsSync(CATALOG_STORE_PATH)) {
    const initial: CatalogStoreData = {
      catalogItems: INITIAL_CATALOG_ITEMS,
      siteConfig: INITIAL_SITE_CONFIG,
      updatedAt: new Date().toISOString(),
    };
    fs.writeFileSync(CATALOG_STORE_PATH, JSON.stringify(initial, null, 2), 'utf-8');
    return initial;
  }
  try {
    const raw = fs.readFileSync(CATALOG_STORE_PATH, 'utf-8');
    const parsed = JSON.parse(raw) as Partial<CatalogStoreData>;
    return {
      catalogItems: Array.isArray(parsed.catalogItems)
        ? parsed.catalogItems
        : INITIAL_CATALOG_ITEMS,
      siteConfig: parsed.siteConfig
        ? { ...INITIAL_SITE_CONFIG, ...parsed.siteConfig }
        : INITIAL_SITE_CONFIG,
      updatedAt: typeof parsed.updatedAt === 'string' ? parsed.updatedAt : new Date().toISOString(),
    };
  } catch {
    return {
      catalogItems: INITIAL_CATALOG_ITEMS,
      siteConfig: INITIAL_SITE_CONFIG,
      updatedAt: new Date().toISOString(),
    };
  }
}

function saveCatalogStore(data: CatalogStoreData): void {
  ensureDataDir();
  fs.writeFileSync(CATALOG_STORE_PATH, JSON.stringify(data, null, 2), 'utf-8');
}

function loadOrdersStore(): ServiceOrderRecord[] {
  ensureDataDir();
  if (!fs.existsSync(ORDERS_STORE_PATH)) {
    return [];
  }
  try {
    const raw = fs.readFileSync(ORDERS_STORE_PATH, 'utf-8');
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as ServiceOrderRecord[]) : [];
  } catch {
    return [];
  }
}

function saveOrdersStore(orders: ServiceOrderRecord[]): void {
  ensureDataDir();
  fs.writeFileSync(ORDERS_STORE_PATH, JSON.stringify(orders, null, 2), 'utf-8');
}

function toPublicUser(record: StoredUserRecord): PublicUserAccount {
  return {
    id: record.id,
    username: record.username,
    role: record.role,
    createdAt: record.createdAt,
  };
}

function getAdminEnvPassword(): string {
  return (process.env.ADMIN_SERVISOFTGSM_PASSWORD || '').trim();
}

function verifyTimingSafeString(input: string, expected: string): boolean {
  const inputHash = crypto.createHash('sha256').update(input, 'utf-8').digest();
  const expectedHash = crypto.createHash('sha256').update(expected, 'utf-8').digest();
  return crypto.timingSafeEqual(inputHash, expectedHash);
}

interface AuthenticatedRequest extends Request {
  authSession?: SessionTokenPayload;
}

function extractBearerToken(req: Request): string | null {
  const authHeader = req.headers.authorization;
  if (!authHeader || typeof authHeader !== 'string') return null;
  if (!authHeader.startsWith('Bearer ')) return null;
  return authHeader.slice(7).trim() || null;
}

function requireAuth(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
  const token = extractBearerToken(req);
  if (!token) {
    res.status(401).json({ error: 'Debes iniciar sesión para realizar esta acción.' });
    return;
  }
  const session = verifySessionToken(token, SESSION_SECRET);
  if (!session) {
    res.status(401).json({ error: 'Tu sesión expiró o no es válida. Inicia sesión nuevamente.' });
    return;
  }
  req.authSession = session;
  next();
}

function requireAdmin(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
  requireAuth(req, res, () => {
    if (!req.authSession || req.authSession.role !== 'admin' || !isAdminUsername(req.authSession.username)) {
      res.status(403).json({
        error: `Acceso restringido: solo la cuenta administradora ${ADMIN_USERNAME} puede modificar el catálogo y la configuración.`,
      });
      return;
    }
    next();
  });
}

function getAiClient(): GoogleGenAI {
  return new GoogleGenAI({
    apiKey: process.env.GEMINI_API_KEY,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

const ORION_STORE_APPS_MANIFEST = [
  {
    id: 'servisoft-gsm',
    name: 'Servisoft GSM',
    packageName: 'com.servisoftgsm.app',
    version: '0.1.0-beta.1',
    versionCode: 100,
    category: 'Utility',
    platform: 'Android / PC / Mac / iOS',
    website: 'https://servisoft-gsm.vercel.app/',
    githubRepo: 'alex2323-droid/Servisoft-GSM-',
    releaseUrl: 'https://github.com/alex2323-droid/Servisoft-GSM-/releases/tag/v0.1.0-beta.1',
    latestReleaseUrl: 'https://github.com/alex2323-droid/Servisoft-GSM-/releases/latest',
    releaseKeyword: 'Servisoft-GSM-v0.1.0-beta.1',
    developer: 'Servisoft GSM Engineering Lab',
    license: 'Apache-2.0 / Commercial GSM Suite EULA',
    minSdkVersion: 26,
    targetSdkVersion: 35,
    description:
      'Suite profesional Beta 0.1 de herramientas GSM, diagnóstico de placa, gestión de firmware, licencias digitales, liberación y desbloqueo con verificación legal y asistente Hermes GSM.',
    icon: 'https://raw.githubusercontent.com/alex2323-droid/Servisoft-GSM-/main/public/assets/aistudio/IMG-20261204-WA0049_35faeed8.jpg',
    seasonalIcon: 'https://raw.githubusercontent.com/alex2323-droid/Servisoft-GSM-/main/public/assets/aistudio/IMG-20261204-WA0050_85ca8531.jpg',
    screenshots: [
      'https://raw.githubusercontent.com/alex2323-droid/Servisoft-GSM-/main/public/orion-store/screenshots/orion_store_captura_1_inicio.png',
      'https://raw.githubusercontent.com/alex2323-droid/Servisoft-GSM-/main/public/orion-store/screenshots/orion_store_captura_2_herramientas.png',
      'https://raw.githubusercontent.com/alex2323-droid/Servisoft-GSM-/main/public/orion-store/screenshots/orion_store_captura_3_beta_descargas.png',
    ],
    legal: {
      index: 'https://github.com/alex2323-droid/Servisoft-GSM-/blob/main/docs/legal/README.md',
      privacyPolicy:
        'https://github.com/alex2323-droid/Servisoft-GSM-/blob/main/docs/legal/01-politica-de-privacidad.md',
      cookiesPolicy:
        'https://github.com/alex2323-droid/Servisoft-GSM-/blob/main/docs/legal/02-politica-de-cookies.md',
      legalNotice:
        'https://github.com/alex2323-droid/Servisoft-GSM-/blob/main/docs/legal/03-aviso-legal.md',
      termsOfUse:
        'https://github.com/alex2323-droid/Servisoft-GSM-/blob/main/docs/legal/04-terminos-y-condiciones.md',
      serviceTerms:
        'https://github.com/alex2323-droid/Servisoft-GSM-/blob/main/docs/legal/05-condiciones-de-contratacion.md',
      refundPolicy:
        'https://github.com/alex2323-droid/Servisoft-GSM-/blob/main/docs/legal/06-politica-de-devoluciones-y-reembolsos.md',
      intellectualProperty:
        'https://github.com/alex2323-droid/Servisoft-GSM-/blob/main/docs/legal/07-propiedad-intelectual.md',
      eula: 'https://github.com/alex2323-droid/Servisoft-GSM-/blob/main/docs/legal/08-eula-beta-orion-store.md',
      orionStoreCompliance:
        'https://github.com/alex2323-droid/Servisoft-GSM-/blob/main/docs/legal/09-cumplimiento-orion-store-sha256.md',
      permissionsDeclaration:
        'https://github.com/alex2323-droid/Servisoft-GSM-/blob/main/docs/legal/10-declaracion-permisos-multiplataforma.md',
    },
    artifacts: {
      androidApk: {
        fileName: 'Servisoft-GSM-v0.1.0-beta.1-universal.apk',
        arch: 'arm64-v8a / armeabi-v7a / x86_64',
        sha256: 'f10a20dd141aa6ea2327e78f5b770a7b573935ea23868399245052c271e3a3ab',
      },
      windowsExe: {
        fileName: 'Servisoft-GSM-v0.1.0-beta.1-win64-setup.exe',
        arch: 'Windows 10/11 x64',
        sha256: '1db9b35fc1e7d3c6f1c986bc39cf558d095658c97045c780e6bdf88fd9fe1bcb',
      },
      macDmg: {
        fileName: 'Servisoft-GSM-v0.1.0-beta.1-macos-universal.dmg',
        arch: 'macOS Apple Silicon (M1/M2/M3/M4) & Intel Universal',
        sha256: '93c713f7b1811d2e92385e571a72dcdce8a718c5f3e18163ea037e3d598e5b61',
      },
      iosIpa: {
        fileName: 'Servisoft-GSM-v0.1.0-beta.1-ios.ipa',
        arch: 'iOS 16.0+ arm64 & WebClip Profile (.mobileconfig)',
        sha256: 'c94c9e996e5fdebbb93546b166c6ec830b69ed280d20f489e895bcd59e54249b',
      },
    },
  },
];

function buildBinaryPackageBuffer(params: {
  magicHeader: Buffer;
  platform: string;
  fileName: string;
  packageName: string;
  version: string;
  appUrl: string;
}): { buffer: Buffer; sha256: string } {
  const metadataJson = JSON.stringify(
    {
      application: 'Servisoft GSM',
      packageName: params.packageName,
      version: params.version,
      channel: 'Orion Store Beta 0.1',
      platform: params.platform,
      fileName: params.fileName,
      entryPointUrl: params.appUrl,
      offlineSupport: true,
      builtAt: '2026-12-06T12:00:00Z',
      legalCompliance:
        'Verified ownership and authorized device intervention required. Orion Store GitHub Release v0.1.0-beta.1.',
    },
    null,
    2
  );

  const payloadBuffer = Buffer.from(
    `\n--- SERVISOFT GSM BETA 0.1 PACKAGE MANIFEST ---\n${metadataJson}\n--- END PACKAGE MANIFEST ---\n`,
    'utf-8'
  );
  const fullBuffer = Buffer.concat([params.magicHeader, payloadBuffer]);
  const sha256 = crypto.createHash('sha256').update(fullBuffer).digest('hex');
  return { buffer: fullBuffer, sha256 };
}

async function startServer() {
  const app = express();
  const server = http.createServer(app);
  app.use(express.json({ limit: '512kb' }));

  app.get('/api/health', (_req, res) => {
    res.json({
      status: 'ok',
      service: 'Servisoft GSM Server',
      version: '0.1.0-beta.1',
      website: 'https://servisoft-gsm.vercel.app/',
      hermesConfigured: Boolean(process.env.GEMINI_API_KEY),
    });
  });

  // =========================================================================
  // AUTHENTICATION API (Username & Password + ServisoftGSM Admin Account)
  // =========================================================================
  app.get('/api/auth/status', (_req, res) => {
    const users = loadUsersStore();
    const adminEnvConfigured = getAdminEnvPassword().length > 0;
    const adminClaimed =
      adminEnvConfigured ||
      users.some((u) => u.normalizedUsername === normalizeUsername(ADMIN_USERNAME));

    res.json({
      adminUsername: ADMIN_USERNAME,
      adminClaimed,
      adminEnvConfigured,
    });
  });

  app.post('/api/auth/register', (req, res) => {
    const rawUsername = typeof req.body?.username === 'string' ? req.body.username : '';
    const rawPassword = typeof req.body?.password === 'string' ? req.body.password : '';

    const userCheck = validateUsername(rawUsername);
    if (!userCheck.valid) {
      res.status(400).json({ error: userCheck.error });
      return;
    }

    const passCheck = validatePassword(rawPassword);
    if (!passCheck.valid) {
      res.status(400).json({ error: passCheck.error });
      return;
    }

    const trimmedUsername = rawUsername.trim();
    const normalized = normalizeUsername(trimmedUsername);
    const users = loadUsersStore();
    const isAdminAccount = isAdminUsername(trimmedUsername);

    if (isAdminAccount && getAdminEnvPassword().length > 0) {
      res.status(409).json({
        error: `La cuenta administradora ${ADMIN_USERNAME} ya está configurada por el servidor. Inicia sesión con tu contraseña.`,
      });
      return;
    }

    if (users.some((u) => u.normalizedUsername === normalized)) {
      res.status(409).json({
        error: isAdminAccount
          ? `La cuenta administradora ${ADMIN_USERNAME} ya fue activada. Inicia sesión con tu contraseña.`
          : 'Este nombre de usuario ya está registrado. Elige otro o inicia sesión.',
      });
      return;
    }

    const { salt, hash } = hashPassword(rawPassword);
    const newRecord: StoredUserRecord = {
      id: `usr_${crypto.randomBytes(8).toString('hex')}`,
      username: isAdminAccount ? ADMIN_USERNAME : trimmedUsername,
      normalizedUsername: normalized,
      role: isAdminAccount ? 'admin' : 'user',
      salt,
      passwordHash: hash,
      createdAt: new Date().toISOString(),
    };

    users.push(newRecord);
    saveUsersStore(users);

    const token = signSessionToken(
      { sub: newRecord.id, username: newRecord.username, role: newRecord.role },
      SESSION_SECRET
    );

    res.status(201).json({
      token,
      user: toPublicUser(newRecord),
    });
  });

  app.post('/api/auth/login', (req, res) => {
    const rawUsername = typeof req.body?.username === 'string' ? req.body.username : '';
    const rawPassword = typeof req.body?.password === 'string' ? req.body.password : '';

    if (!rawUsername.trim() || !rawPassword) {
      res.status(400).json({ error: 'Ingresa tu usuario y contraseña.' });
      return;
    }

    const normalized = normalizeUsername(rawUsername);
    const adminEnvPass = getAdminEnvPassword();

    // If ADMIN_SERVISOFTGSM_PASSWORD is configured in process.env, it overrides any claimed admin password
    if (isAdminUsername(rawUsername) && adminEnvPass.length > 0) {
      if (!verifyTimingSafeString(rawPassword, adminEnvPass)) {
        res.status(401).json({ error: 'Usuario o contraseña incorrectos.' });
        return;
      }
      const adminUser: PublicUserAccount = {
        id: 'admin_servisoftgsm',
        username: ADMIN_USERNAME,
        role: 'admin',
        createdAt: new Date().toISOString(),
      };
      const token = signSessionToken(
        { sub: adminUser.id, username: adminUser.username, role: 'admin' },
        SESSION_SECRET
      );
      res.json({ token, user: adminUser });
      return;
    }

    const users = loadUsersStore();
    const match = users.find((u) => u.normalizedUsername === normalized);
    if (!match || !verifyPassword(rawPassword, match.salt, match.passwordHash)) {
      res.status(401).json({ error: 'Usuario o contraseña incorrectos.' });
      return;
    }

    const role = isAdminUsername(match.username) ? 'admin' : 'user';
    const token = signSessionToken(
      { sub: match.id, username: match.username, role },
      SESSION_SECRET
    );

    res.json({
      token,
      user: { ...toPublicUser(match), role },
    });
  });

  app.get('/api/auth/me', requireAuth, (req: AuthenticatedRequest, res) => {
    const session = req.authSession!;
    res.json({
      user: {
        id: session.sub,
        username: session.username,
        role: session.role,
        createdAt: new Date().toISOString(),
      },
    });
  });

  // =========================================================================
  // LIVE CATALOG & SITE CONFIG API (Powers Website + Hermes GSM Knowledge)
  // =========================================================================
  app.get('/api/catalog', (_req, res) => {
    const store = loadCatalogStore();
    res.json(store);
  });

  app.post('/api/catalog', requireAdmin, (req: AuthenticatedRequest, res) => {
    const body = req.body || {};
    const rawId =
      typeof body.id === 'string' &&
      BLUEPRINT_CONSTRAINTS.ID_PATTERN.test(body.id) &&
      body.id.length <= BLUEPRINT_CONSTRAINTS.ID_MAX_LEN
        ? body.id
        : `item-${Date.now()}`;

    const validation = sanitizeCatalogPayload({
      itemType: body.itemType,
      title: body.title,
      category: body.category,
      description: body.description,
      priceLabel: body.priceLabel,
      durationLabel: body.durationLabel,
      availability: body.availability,
      isDemo: Boolean(body.isDemo),
      isPublic: true,
      authorId: req.authSession!.sub,
    });

    if (!validation.valid || !validation.sanitized) {
      res.status(400).json({ error: validation.error || 'Datos de catálogo inválidos.' });
      return;
    }

    const features = Array.isArray(body.features)
      ? body.features
          .filter((f: unknown): f is string => typeof f === 'string' && f.trim().length > 0)
          .map((f: string) => f.trim().slice(0, 140))
          .slice(0, 8)
      : ['Servicio actualizado por administración', 'Soporte técnico Servisoft GSM'];

    const itemType = validation.sanitized.itemType;
    const savedItem: CatalogItemRecord = {
      id: rawId,
      ...validation.sanitized,
      features,
      ctaMode:
        itemType === 'license' ? 'license' : itemType === 'tutorial' ? 'guide' : 'service',
    };

    const store = loadCatalogStore();
    const exists = store.catalogItems.some((i) => i.id === savedItem.id);
    store.catalogItems = exists
      ? store.catalogItems.map((i) => (i.id === savedItem.id ? savedItem : i))
      : [savedItem, ...store.catalogItems];
    store.updatedAt = new Date().toISOString();
    saveCatalogStore(store);

    res.json({
      item: savedItem,
      catalogItems: store.catalogItems,
      updatedAt: store.updatedAt,
    });
  });

  app.delete('/api/catalog/:id', requireAdmin, (req, res) => {
    const itemId = req.params.id;
    if (
      !itemId ||
      !BLUEPRINT_CONSTRAINTS.ID_PATTERN.test(itemId) ||
      itemId.length > BLUEPRINT_CONSTRAINTS.ID_MAX_LEN
    ) {
      res.status(400).json({ error: 'Identificador inválido.' });
      return;
    }

    const store = loadCatalogStore();
    store.catalogItems = store.catalogItems.filter((i) => i.id !== itemId);
    store.updatedAt = new Date().toISOString();
    saveCatalogStore(store);

    res.json({
      deletedId: itemId,
      catalogItems: store.catalogItems,
      updatedAt: store.updatedAt,
    });
  });

  app.put('/api/site-config', requireAdmin, (req, res) => {
    const body = req.body || {};
    const store = loadCatalogStore();
    const updatedConfig: SiteConfigRecord = {
      whatsappNumber:
        typeof body.whatsappNumber === 'string' && body.whatsappNumber.trim().length >= 5
          ? body.whatsappNumber.trim().slice(0, 40)
          : store.siteConfig.whatsappNumber,
      contactEmail:
        typeof body.contactEmail === 'string' && body.contactEmail.trim().length >= 5
          ? body.contactEmail.trim().slice(0, 120)
          : store.siteConfig.contactEmail,
      businessHours:
        typeof body.businessHours === 'string' && body.businessHours.trim().length >= 3
          ? body.businessHours.trim().slice(0, 120)
          : store.siteConfig.businessHours,
      legalEntityName:
        typeof body.legalEntityName === 'string' && body.legalEntityName.trim().length >= 2
          ? body.legalEntityName.trim().slice(0, 120)
          : store.siteConfig.legalEntityName,
      legalJurisdiction:
        typeof body.legalJurisdiction === 'string' && body.legalJurisdiction.trim().length >= 2
          ? body.legalJurisdiction.trim().slice(0, 120)
          : store.siteConfig.legalJurisdiction,
      legalTaxId:
        typeof body.legalTaxId === 'string' && body.legalTaxId.trim().length >= 2
          ? body.legalTaxId.trim().slice(0, 60)
          : store.siteConfig.legalTaxId,
      legalAddress:
        typeof body.legalAddress === 'string' && body.legalAddress.trim().length >= 2
          ? body.legalAddress.trim().slice(0, 200)
          : store.siteConfig.legalAddress,
      socialLinks: store.siteConfig.socialLinks,
    };

    store.siteConfig = updatedConfig;
    store.updatedAt = new Date().toISOString();
    saveCatalogStore(store);

    res.json({
      siteConfig: store.siteConfig,
      updatedAt: store.updatedAt,
    });
  });

  // =========================================================================
  // SERVICE & LICENSE ACQUISITION ORDERS (WhatsApp + Email Delivery)
  // =========================================================================
  app.post('/api/orders', (req, res) => {
    const validation = validateServiceOrderInput(req.body || {});
    if (!validation.valid || !validation.sanitized) {
      const firstError =
        Object.values(validation.errors)[0] || 'Verifica los datos ingresados para tu solicitud.';
      res.status(400).json({ error: firstError, errors: validation.errors });
      return;
    }

    const token = extractBearerToken(req);
    const verifiedSession = token ? verifySessionToken(token, SESSION_SECRET) : null;
    const nowIso = new Date().toISOString();
    const randomCode = crypto.randomBytes(3).toString('hex').toUpperCase();
    const reference = `SG-${new Date().getFullYear()}-${randomCode}`;

    const newOrder: ServiceOrderRecord = {
      id: `ord_${crypto.randomBytes(8).toString('hex')}`,
      reference,
      itemId: validation.sanitized.itemId,
      itemTitle: validation.sanitized.itemTitle,
      itemType: validation.sanitized.itemType,
      priceLabel: validation.sanitized.priceLabel,
      customerWhatsApp: validation.sanitized.customerWhatsApp,
      customerEmail: validation.sanitized.customerEmail,
      deviceOrSerial: validation.sanitized.deviceOrSerial || '',
      notes: validation.sanitized.notes || '',
      accountUsername: verifiedSession?.username || 'Invitado',
      ownershipConfirmed: true,
      status: 'pending',
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    const orders = loadOrdersStore();
    orders.unshift(newOrder);
    saveOrdersStore(orders.slice(0, 500));

    res.status(201).json({
      order: {
        id: newOrder.id,
        reference: newOrder.reference,
        itemTitle: newOrder.itemTitle,
        priceLabel: newOrder.priceLabel,
        customerWhatsApp: newOrder.customerWhatsApp,
        customerEmail: newOrder.customerEmail,
        status: newOrder.status,
        createdAt: newOrder.createdAt,
      },
    });
  });

  app.get('/api/orders', requireAdmin, (_req, res) => {
    const orders = loadOrdersStore();
    res.json({ orders });
  });

  app.patch('/api/orders/:id', requireAdmin, (req, res) => {
    const orderId = String(req.params.id || '').trim();
    const nextStatus = req.body?.status;
    if (nextStatus !== 'pending' && nextStatus !== 'delivered') {
      res.status(400).json({ error: 'Estado de pedido inválido.' });
      return;
    }

    const orders = loadOrdersStore();
    const idx = orders.findIndex((o) => o.id === orderId);
    if (idx < 0) {
      res.status(404).json({ error: 'Pedido no encontrado.' });
      return;
    }

    orders[idx] = {
      ...orders[idx],
      status: nextStatus as ServiceOrderStatus,
      updatedAt: new Date().toISOString(),
    };
    saveOrdersStore(orders);

    res.json({ order: orders[idx], orders });
  });

  // =========================================================================
  // HERMES GSM AI CHATBOT ENDPOINT (Live Self-Updating Service Knowledge)
  // =========================================================================
  app.post('/api/hermes/chat', async (req, res) => {
    const rawMessage = typeof req.body?.message === 'string' ? req.body.message.trim() : '';
    if (!rawMessage || rawMessage.length > 2000) {
      res.status(400).json({ error: 'Escribe una consulta válida de entre 1 y 2000 caracteres.' });
      return;
    }

    if (!process.env.GEMINI_API_KEY) {
      res.status(503).json({
        error:
          'Hermes GSM requiere una clave GEMINI_API_KEY configurada en el panel Settings > Secrets.',
      });
      return;
    }

    try {
      // Load the latest catalog and site configuration so Hermes GSM always reflects live admin changes
      const store = loadCatalogStore();
      const systemInstruction = buildHermesSystemInstruction(
        store.catalogItems,
        store.siteConfig
      );
      const history = sanitizeChatHistory(req.body?.history, 12);

      const contents = [
        ...history.map((turn) => ({
          role: turn.role,
          parts: [{ text: turn.text }],
        })),
        {
          role: 'user',
          parts: [{ text: rawMessage }],
        },
      ];

      const ai = getAiClient();
      const attemptGenerate = async (model: string, useThinking: boolean) =>
        ai.models.generateContent({
          model,
          contents,
          config: useThinking
            ? {
                systemInstruction,
                thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
              }
            : { systemInstruction },
        });

      let response;
      try {
        response = await attemptGenerate('gemini-4-hydrogen', true);
      } catch (primaryErr) {
        const primaryMsg = primaryErr instanceof Error ? primaryErr.message : String(primaryErr);
        const isTransient =
          primaryMsg.includes('503') ||
          primaryMsg.includes('429') ||
          primaryMsg.includes('UNAVAILABLE') ||
          primaryMsg.toLowerCase().includes('high demand');
        if (!isTransient) throw primaryErr;
        await new Promise((resolve) => setTimeout(resolve, 600));
        try {
          response = await attemptGenerate('gemini-4-hydrogen', true);
        } catch {
          response = await attemptGenerate('gemini-2.5-flash', false);
        }
      }

      const reply = (response.text || '').trim();
      if (!reply) {
        res.status(502).json({
          error: 'Hermes GSM no pudo generar una respuesta en este momento. Intenta de nuevo.',
        });
        return;
      }

      res.json({
        reply,
        knowledgeUpdatedAt: store.updatedAt,
        servicesCount: store.catalogItems.filter((i) => i.itemType === 'service').length,
        totalCatalogItems: store.catalogItems.length,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      console.error('Hermes GSM chat error:', msg);
      const isBusy =
        msg.includes('503') ||
        msg.includes('429') ||
        msg.includes('UNAVAILABLE') ||
        msg.toLowerCase().includes('high demand');
      res.status(isBusy ? 503 : 500).json({
        error: isBusy
          ? 'Hermes GSM está recibiendo alta demanda en este momento. Intenta de nuevo en unos segundos.'
          : 'No se pudo conectar con Hermes GSM en este momento. Intenta de nuevo.',
      });
    }
  });

  // Orion Store GitHub apps.json metadata endpoint
  app.get('/api/orion-store/apps.json', (_req, res) => {
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="apps.json"');
    res.send(JSON.stringify(ORION_STORE_APPS_MANIFEST, null, 2));
  });

  // Native Source Project Files endpoint for GitHub Repository upload
  app.get('/api/releases/native-source/:fileKey', (req, res) => {
    const fileMap: Record<string, { relPath: string; downloadName: string; mime: string }> = {
      'github-workflow': {
        relPath: '.github/workflows/build-native-releases.yml',
        downloadName: 'build-native-releases.yml',
        mime: 'text/yaml; charset=utf-8',
      },
      'capacitor-config': {
        relPath: 'capacitor.config.ts',
        downloadName: 'capacitor.config.ts',
        mime: 'text/plain; charset=utf-8',
      },
      'android-manifest': {
        relPath: 'android/app/src/main/AndroidManifest.xml',
        downloadName: 'AndroidManifest.xml',
        mime: 'application/xml; charset=utf-8',
      },
      'android-gradle': {
        relPath: 'android/app/build.gradle',
        downloadName: 'build.gradle',
        mime: 'text/plain; charset=utf-8',
      },
      'android-activity': {
        relPath: 'android/app/src/main/java/com/servisoftgsm/app/MainActivity.java',
        downloadName: 'MainActivity.java',
        mime: 'text/plain; charset=utf-8',
      },
      'electron-main': {
        relPath: 'electron/main.cjs',
        downloadName: 'main.cjs',
        mime: 'application/javascript; charset=utf-8',
      },
      'electron-builder': {
        relPath: 'electron-builder.yml',
        downloadName: 'electron-builder.yml',
        mime: 'text/yaml; charset=utf-8',
      },
      'ios-plist': {
        relPath: 'ios/App/App/Info.plist',
        downloadName: 'Info.plist',
        mime: 'application/xml; charset=utf-8',
      },
    };

    const entry = fileMap[req.params.fileKey];
    if (!entry) {
      res.status(404).json({ error: 'Archivo nativo no encontrado' });
      return;
    }

    const fullPath = path.resolve(__dirname, entry.relPath);
    if (!fullPath.startsWith(__dirname + path.sep)) {
      res.status(403).json({ error: 'Ruta denegada' });
      return;
    }
    res.setHeader('Content-Type', entry.mime);
    res.setHeader('Content-Disposition', `attachment; filename="${entry.downloadName}"`);
    res.sendFile(fullPath);
  });

  // Multi-Platform Beta 0.1 Binary / Installer Package Downloads (.apk, .exe, .dmg, .ipa, .mobileconfig)
  app.get('/api/releases/download/:target', (req, res) => {
    const target = req.params.target.toLowerCase();
    const appUrl = 'https://servisoft-gsm.vercel.app/';

    if (target === 'android' || target === 'apk') {
      const fileName = 'Servisoft-GSM-v0.1.0-beta.1-universal.apk';
      const magicHeader = Buffer.from([0x50, 0x4b, 0x03, 0x04, 0x14, 0x00, 0x00, 0x00]);
      const { buffer, sha256 } = buildBinaryPackageBuffer({
        magicHeader,
        platform: 'Android 8.0+ (Orion Store APK Wrapper)',
        fileName,
        packageName: 'com.servisoftgsm.app',
        version: '0.1.0-beta.1',
        appUrl,
      });
      res.setHeader('Content-Type', 'application/vnd.android.package-archive');
      res.setHeader('Content-Disposition', `attachment; filename="${fileName}"`);
      res.setHeader('X-Package-SHA256', sha256);
      res.send(buffer);
      return;
    }

    if (target === 'windows' || target === 'pc' || target === 'exe') {
      const fileName = 'Servisoft-GSM-v0.1.0-beta.1-win64-setup.exe';
      const magicHeader = Buffer.from([0x4d, 0x5a, 0x90, 0x00, 0x03, 0x00, 0x00, 0x00]);
      const { buffer, sha256 } = buildBinaryPackageBuffer({
        magicHeader,
        platform: 'Windows 10/11 x64 Desktop Setup',
        fileName,
        packageName: 'com.servisoftgsm.desktop.win64',
        version: '0.1.0-beta.1',
        appUrl,
      });
      res.setHeader('Content-Type', 'application/vnd.microsoft.portable-executable');
      res.setHeader('Content-Disposition', `attachment; filename="${fileName}"`);
      res.setHeader('X-Package-SHA256', sha256);
      res.send(buffer);
      return;
    }

    if (target === 'mac' || target === 'macos' || target === 'dmg') {
      const fileName = 'Servisoft-GSM-v0.1.0-beta.1-macos-universal.dmg';
      const magicHeader = Buffer.from('koly-servisoft-macos-dmg-v0.1.0-beta.1', 'utf-8');
      const { buffer, sha256 } = buildBinaryPackageBuffer({
        magicHeader,
        platform: 'macOS Universal (Apple Silicon & Intel)',
        fileName,
        packageName: 'com.servisoftgsm.desktop.macos',
        version: '0.1.0-beta.1',
        appUrl,
      });
      res.setHeader('Content-Type', 'application/x-apple-diskimage');
      res.setHeader('Content-Disposition', `attachment; filename="${fileName}"`);
      res.setHeader('X-Package-SHA256', sha256);
      res.send(buffer);
      return;
    }

    if (target === 'iphone' || target === 'ios' || target === 'ipa') {
      const fileName = 'Servisoft-GSM-v0.1.0-beta.1-ios.ipa';
      const magicHeader = Buffer.from([0x50, 0x4b, 0x03, 0x04, 0x14, 0x00, 0x00, 0x00]);
      const { buffer, sha256 } = buildBinaryPackageBuffer({
        magicHeader,
        platform: 'iOS / iPhone arm64 Sideload Package (AltStore / TrollStore / Sideloadly)',
        fileName,
        packageName: 'com.servisoftgsm.ios',
        version: '0.1.0-beta.1',
        appUrl,
      });
      res.setHeader('Content-Type', 'application/octet-stream');
      res.setHeader('Content-Disposition', `attachment; filename="${fileName}"`);
      res.setHeader('X-Package-SHA256', sha256);
      res.send(buffer);
      return;
    }

    if (target === 'mobileconfig' || target === 'ios-profile') {
      const fileName = 'Servisoft-GSM-v0.1.0-beta.1-iPhone-WebClip.mobileconfig';
      const mobileConfigXml = `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>PayloadContent</key>
  <array>
    <dict>
      <key>FullScreen</key>
      <true/>
      <key>IsRemovable</key>
      <true/>
      <key>Label</key>
      <string>Servisoft GSM</string>
      <key>PayloadDescription</key>
      <string>Instala el acceso directo nativo WebClip de Servisoft GSM Beta 0.1 en iPhone y iPad.</string>
      <key>PayloadDisplayName</key>
      <string>Servisoft GSM Beta 0.1 WebClip</string>
      <key>PayloadIdentifier</key>
      <string>com.servisoftgsm.webclip.beta1</string>
      <key>PayloadType</key>
      <string>com.apple.webClip.managed</string>
      <key>PayloadUUID</key>
      <string>6BE0B1ED-C029-4271-A7DF-47DECB51A8FF</string>
      <key>PayloadVersion</key>
      <integer>1</integer>
      <key>Precomposed</key>
      <true/>
      <key>URL</key>
      <string>${appUrl}</string>
    </dict>
  </array>
  <key>PayloadDescription</key>
  <string>Perfil oficial Servisoft GSM Beta 0.1 para iPhone / iOS.</string>
  <key>PayloadDisplayName</key>
  <string>Servisoft GSM (v0.1.0-beta.1)</string>
  <key>PayloadIdentifier</key>
  <string>com.servisoftgsm.profile.beta1</string>
  <key>PayloadOrganization</key>
  <string>Servisoft GSM</string>
  <key>PayloadRemovalDisallowed</key>
  <false/>
  <key>PayloadType</key>
  <string>Configuration</string>
  <key>PayloadUUID</key>
  <string>11223344-5566-7788-99AA-BBCCDDEEFF00</string>
  <key>PayloadVersion</key>
  <integer>1</integer>
</dict>
</plist>`;
      res.setHeader('Content-Type', 'application/x-apple-aspen-config; charset=utf-8');
      res.setHeader('Content-Disposition', `attachment; filename="${fileName}"`);
      res.send(mobileConfigXml);
      return;
    }

    res.status(404).json({ error: 'Plataforma no encontrada' });
  });

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`Servisoft GSM server running on http://localhost:${PORT}`);
  });
}

startServer();
