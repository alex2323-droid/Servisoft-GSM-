import crypto from 'crypto';
import dotenv from 'dotenv';
import express, { Express, NextFunction, Request, Response } from 'express';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { GoogleGenAI, ThinkingLevel } from '@google/genai';
import {
  ADMIN_USERNAME,
  PublicUserAccount,
  SessionTokenPayload,
  getDeterministicUserId,
  hashPasswordAsync,
  isAdminUsername,
  normalizeUsername,
  signSessionToken,
  validatePassword,
  validateUsername,
  verifyPasswordAsync,
  verifySessionToken,
} from '../utils/authLogic.ts';
import {
  BLUEPRINT_CONSTRAINTS,
  CatalogItemRecord,
  CustomerReviewRecord,
  DEFAULT_DELIVERY_ESTIMATES,
  INITIAL_CATALOG_ITEMS,
  INITIAL_SAMPLE_REVIEWS,
  INITIAL_SITE_CONFIG,
  SiteConfigRecord,
  sanitizeCatalogPayload,
  validateCustomerReviewInput,
} from '../utils/catalogLogic.ts';
import {
  HermesUserContext,
  buildHermesSystemInstruction,
  sanitizeChatHistory,
} from '../utils/hermesKnowledge.ts';
import {
  ServiceOrderRecord,
  ServiceOrderStatus,
  validateServiceOrderInput,
} from '../utils/orderLogic.ts';

dotenv.config();

interface StoredUserRecord extends PublicUserAccount {
  normalizedUsername: string;
  salt: string;
  passwordHash: string;
}

interface ServerSiteMediaEntry {
  slot: 'hero' | 'diag' | 'license';
  imageData: string;
  altText: string;
  isCustom: boolean;
}

interface CatalogStoreData {
  catalogItems: CatalogItemRecord[];
  siteConfig: SiteConfigRecord;
  siteMedia?: Partial<Record<'hero' | 'diag' | 'license', ServerSiteMediaEntry>>;
  updatedAt: string;
}

interface AuthenticatedRequest extends Request {
  authSession?: SessionTokenPayload;
}

function resolveSessionSecret(): string {
  const explicit = (process.env.SESSION_SECRET || '').trim();
  if (explicit.length >= 16) {
    return explicit;
  }
  const stableSeed =
    (process.env.GEMINI_API_KEY || '').trim() ||
    (process.env.ADMIN_SERVISOFTGSM_PASSWORD || '').trim() ||
    'servisoft-gsm-v1-6be0b1ed-c029-4271-a7df-47decb51a8ff';
  return crypto
    .createHmac('sha256', stableSeed)
    .update('servisoft-gsm-session-secret-v1')
    .digest('hex');
}

const SESSION_SECRET = resolveSessionSecret();

const ORION_STORE_APPS_MANIFEST = [
  {
    id: 'servisoft-gsm',
    name: 'Servisoft GSM',
    packageName: 'com.servisoftgsm.app',
    version: '1.0.0',
    versionCode: 200,
    category: 'Utility',
    platform: 'Android / PC / Mac / iOS',
    website: 'https://servisoft-gsm.vercel.app/',
    githubRepo: 'alex2323-droid/Servisoft-GSM-',
    releaseUrl: 'https://github.com/alex2323-droid/Servisoft-GSM-/releases/tag/v1.0.0',
    latestReleaseUrl: 'https://github.com/alex2323-droid/Servisoft-GSM-/releases/latest',
    releaseKeyword: 'Servisoft-GSM-v1.0.0',
    developer: 'Servisoft GSM Engineering Lab',
    license: 'Apache-2.0 / Commercial GSM Suite EULA',
    minSdkVersion: 26,
    targetSdkVersion: 35,
    description:
      'Suite profesional v1.0.0 de herramientas GSM, diagnóstico de placa, gestión de firmware, licencias digitales, liberación y desbloqueo con verificación legal y asistente Hermes GSM.',
    icon: 'https://raw.githubusercontent.com/alex2323-droid/Servisoft-GSM-/main/public/assets/aistudio/IMG-20261204-WA0049_35faeed8.jpg',
    seasonalIcon:
      'https://raw.githubusercontent.com/alex2323-droid/Servisoft-GSM-/main/public/assets/aistudio/IMG-20261204-WA0050_85ca8531.jpg',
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
        fileName: 'Servisoft-GSM-v1.0.0-universal.apk',
        arch: 'arm64-v8a / armeabi-v7a / x86_64',
        sha256: 'f10a20dd141aa6ea2327e78f5b770a7b573935ea23868399245052c271e3a3ab',
      },
      windowsExe: {
        fileName: 'Servisoft-GSM-v1.0.0-win64-setup.exe',
        arch: 'Windows 10/11 x64',
        sha256: '1db9b35fc1e7d3c6f1c986bc39cf558d095658c97045c780e6bdf88fd9fe1bcb',
      },
      macDmg: {
        fileName: 'Servisoft-GSM-v1.0.0-macos-universal.dmg',
        arch: 'macOS Apple Silicon (M1/M2/M3/M4) & Intel Universal',
        sha256: '93c713f7b1811d2e92385e571a72dcdce8a718c5f3e18163ea037e3d598e5b61',
      },
      iosIpa: {
        fileName: 'Servisoft-GSM-v1.0.0-ios.ipa',
        arch: 'iOS 16.0+ arm64 & WebClip Profile (.mobileconfig)',
        sha256: 'c94c9e996e5fdebbb93546b166c6ec830b69ed280d20f489e895bcd59e54249b',
      },
    },
  },
];

const GITHUB_RELEASE_DOWNLOAD_BASE =
  'https://github.com/alex2323-droid/Servisoft-GSM-/releases/download/v1.0.0';

function isDirWritable(dirPath: string): boolean {
  try {
    if (!fs.existsSync(dirPath)) {
      fs.mkdirSync(dirPath, { recursive: true });
    }
    const probePath = path.join(dirPath, `.probe-${process.pid}-${Date.now()}`);
    fs.writeFileSync(probePath, 'ok', 'utf-8');
    fs.unlinkSync(probePath);
    return true;
  } catch {
    return false;
  }
}

function resolveWritableDataDir(rootDir: string): string {
  const isServerless = Boolean(
    process.env.VERCEL ||
      process.env.VERCEL_ENV ||
      process.env.AWS_LAMBDA_FUNCTION_NAME ||
      process.env.LAMBDA_TASK_ROOT
  );

  if (!isServerless) {
    const localDataDir = path.resolve(rootDir, 'data');
    if (isDirWritable(localDataDir)) {
      return localDataDir;
    }
  }

  return path.join(os.tmpdir(), 'servisoft-gsm-data');
}

function getAdminEnvPassword(): string {
  return (process.env.ADMIN_SERVISOFTGSM_PASSWORD || '').trim();
}

function verifyTimingSafeString(input: string, expected: string): boolean {
  const inputHash = crypto.createHash('sha256').update(input, 'utf-8').digest();
  const expectedHash = crypto.createHash('sha256').update(expected, 'utf-8').digest();
  return crypto.timingSafeEqual(inputHash, expectedHash);
}

function toPublicUser(record: StoredUserRecord): PublicUserAccount {
  return {
    id: record.id,
    username: record.username,
    role: record.role,
    createdAt: record.createdAt,
  };
}

function extractBearerToken(req: Request): string | null {
  const authHeader = req.headers.authorization;
  if (!authHeader || typeof authHeader !== 'string') return null;
  if (!authHeader.startsWith('Bearer ')) return null;
  return authHeader.slice(7).trim() || null;
}

function resolveAiServerKey(): string {
  const candidates = [
    process.env.GEMINI_API_KEY,
    process.env.GOOGLE_API_KEY,
    process.env.GOOGLE_GENAI_API_KEY,
    process.env.GOOGLE_GENERATIVE_AI_API_KEY,
    process.env.API_KEY,
  ];
  for (const raw of candidates) {
    const val = (raw || '').trim();
    if (val && val !== 'MY_GEMINI_API_KEY' && !val.startsWith('MY_')) {
      return val;
    }
  }
  return '';
}

function getAiClient(apiKey: string): GoogleGenAI {
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function delayMs(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export function createApiApp(rootDir: string = process.cwd()): Express {
  const app = express();
  const dataDir = resolveWritableDataDir(rootDir);
  const usersStorePath = path.resolve(dataDir, 'users-store.json');
  const catalogStorePath = path.resolve(dataDir, 'catalog-store.json');
  const ordersStorePath = path.resolve(dataDir, 'orders-store.json');
  const reviewsStorePath = path.resolve(dataDir, 'reviews-store.json');

  // In-memory mirrors & O(1) lookup index ensure high concurrency and zero crashes on ephemeral filesystems
  let usersMemoryCache: StoredUserRecord[] | null = null;
  let usersByNormalizedName: Map<string, StoredUserRecord> | null = null;
  let catalogMemoryCache: CatalogStoreData | null = null;
  let ordersMemoryCache: ServiceOrderRecord[] | null = null;
  let reviewsMemoryCache: CustomerReviewRecord[] | null = null;

  let usersFlushTimer: ReturnType<typeof setTimeout> | null = null;
  let catalogFlushTimer: ReturnType<typeof setTimeout> | null = null;
  let ordersFlushTimer: ReturnType<typeof setTimeout> | null = null;
  let reviewsFlushTimer: ReturnType<typeof setTimeout> | null = null;

  const ensureDataDirSafe = (): boolean => {
    try {
      if (!fs.existsSync(dataDir)) {
        fs.mkdirSync(dataDir, { recursive: true });
      }
      return true;
    } catch {
      return false;
    }
  };

  const writeJsonFileAsync = (targetPath: string, payload: unknown): void => {
    if (!ensureDataDirSafe()) return;
    const serialized = JSON.stringify(payload);
    const tempPath = `${targetPath}.tmp-${process.pid}-${Date.now()}-${Math.random()
      .toString(36)
      .slice(2, 7)}`;
    fs.promises
      .writeFile(tempPath, serialized, 'utf-8')
      .then(() => fs.promises.rename(tempPath, targetPath))
      .catch(() => {
        fs.promises.unlink(tempPath).catch(() => {});
      });
  };

  const loadUsersStore = (): StoredUserRecord[] => {
    if (usersMemoryCache && usersByNormalizedName) return usersMemoryCache;
    try {
      if (fs.existsSync(usersStorePath)) {
        const raw = fs.readFileSync(usersStorePath, 'utf-8');
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          usersMemoryCache = parsed as StoredUserRecord[];
          usersByNormalizedName = new Map(
            usersMemoryCache.map((u) => [u.normalizedUsername, u])
          );
          return usersMemoryCache;
        }
      }
    } catch {
      // fall through to empty cache
    }
    usersMemoryCache = [];
    usersByNormalizedName = new Map();
    return usersMemoryCache;
  };

  const findUserByNormalizedName = (normalized: string): StoredUserRecord | undefined => {
    loadUsersStore();
    return usersByNormalizedName?.get(normalized);
  };

  const saveUsersStore = (users: StoredUserRecord[], upsertedRecord?: StoredUserRecord): void => {
    usersMemoryCache = users;
    if (!usersByNormalizedName) {
      usersByNormalizedName = new Map(users.map((u) => [u.normalizedUsername, u]));
    } else if (upsertedRecord) {
      usersByNormalizedName.set(upsertedRecord.normalizedUsername, upsertedRecord);
    }
    if (usersFlushTimer) {
      clearTimeout(usersFlushTimer);
    }
    usersFlushTimer = setTimeout(() => {
      usersFlushTimer = null;
      writeJsonFileAsync(usersStorePath, usersMemoryCache);
    }, 80);
  };

  const loadCatalogStore = (): CatalogStoreData => {
    if (catalogMemoryCache) return catalogMemoryCache;
    try {
      if (fs.existsSync(catalogStorePath)) {
        const raw = fs.readFileSync(catalogStorePath, 'utf-8');
        const parsed = JSON.parse(raw) as Partial<CatalogStoreData>;
        catalogMemoryCache = {
          catalogItems: Array.isArray(parsed.catalogItems)
            ? parsed.catalogItems
            : INITIAL_CATALOG_ITEMS,
          siteConfig: parsed.siteConfig
            ? { ...INITIAL_SITE_CONFIG, ...parsed.siteConfig }
            : INITIAL_SITE_CONFIG,
          siteMedia:
            parsed.siteMedia && typeof parsed.siteMedia === 'object' ? parsed.siteMedia : {},
          updatedAt:
            typeof parsed.updatedAt === 'string' ? parsed.updatedAt : new Date().toISOString(),
        };
        return catalogMemoryCache;
      }
    } catch {
      // fall back to initial catalog
    }

    const initial: CatalogStoreData = {
      catalogItems: INITIAL_CATALOG_ITEMS,
      siteConfig: INITIAL_SITE_CONFIG,
      siteMedia: {},
      updatedAt: new Date().toISOString(),
    };
    catalogMemoryCache = initial;
    writeJsonFileAsync(catalogStorePath, initial);
    return initial;
  };

  const saveCatalogStore = (data: CatalogStoreData): void => {
    catalogMemoryCache = data;
    if (catalogFlushTimer) {
      clearTimeout(catalogFlushTimer);
    }
    catalogFlushTimer = setTimeout(() => {
      catalogFlushTimer = null;
      writeJsonFileAsync(catalogStorePath, catalogMemoryCache);
    }, 50);
  };

  const loadOrdersStore = (): ServiceOrderRecord[] => {
    if (ordersMemoryCache) return ordersMemoryCache;
    try {
      if (fs.existsSync(ordersStorePath)) {
        const raw = fs.readFileSync(ordersStorePath, 'utf-8');
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          ordersMemoryCache = parsed as ServiceOrderRecord[];
          return ordersMemoryCache;
        }
      }
    } catch {
      // fall through to empty cache
    }
    ordersMemoryCache = [];
    return ordersMemoryCache;
  };

  const saveOrdersStore = (orders: ServiceOrderRecord[]): void => {
    ordersMemoryCache = orders;
    if (ordersFlushTimer) {
      clearTimeout(ordersFlushTimer);
    }
    ordersFlushTimer = setTimeout(() => {
      ordersFlushTimer = null;
      writeJsonFileAsync(ordersStorePath, ordersMemoryCache);
    }, 60);
  };

  const loadReviewsStore = (): CustomerReviewRecord[] => {
    if (reviewsMemoryCache) return reviewsMemoryCache;
    try {
      if (fs.existsSync(reviewsStorePath)) {
        const raw = fs.readFileSync(reviewsStorePath, 'utf-8');
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed) && parsed.length > 0) {
          reviewsMemoryCache = parsed as CustomerReviewRecord[];
          return reviewsMemoryCache;
        }
      }
    } catch {
      // fall through to sample reviews
    }
    reviewsMemoryCache = [...INITIAL_SAMPLE_REVIEWS];
    writeJsonFileAsync(reviewsStorePath, reviewsMemoryCache);
    return reviewsMemoryCache;
  };

  const saveReviewsStore = (reviews: CustomerReviewRecord[]): void => {
    reviewsMemoryCache = reviews;
    if (reviewsFlushTimer) {
      clearTimeout(reviewsFlushTimer);
    }
    reviewsFlushTimer = setTimeout(() => {
      reviewsFlushTimer = null;
      writeJsonFileAsync(reviewsStorePath, reviewsMemoryCache);
    }, 60);
  };

  const requireAuth = (req: AuthenticatedRequest, res: Response, next: NextFunction): void => {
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
  };

  const requireAdmin = (req: AuthenticatedRequest, res: Response, next: NextFunction): void => {
    requireAuth(req, res, () => {
      if (
        !req.authSession ||
        req.authSession.role !== 'admin' ||
        !isAdminUsername(req.authSession.username)
      ) {
        res.status(403).json({
          error: 'Acceso restringido: no tienes permisos de administración.',
        });
        return;
      }
      next();
    });
  };

  app.disable('x-powered-by');
  app.use((_req, res, next) => {
    res.setHeader('Cross-Origin-Opener-Policy', 'same-origin-allow-popups');
    next();
  });
  app.use(express.json({ limit: '512kb' }));

  // Malformed JSON body error handler
  app.use((err: unknown, _req: Request, res: Response, next: NextFunction) => {
    if (
      err &&
      typeof err === 'object' &&
      'status' in err &&
      (err as { status?: number }).status === 400
    ) {
      res.status(400).json({ error: 'Formato JSON inválido en la solicitud.' });
      return;
    }
    next(err);
  });

  app.get('/api/health', (_req, res) => {
    res.json({
      status: 'ok',
      service: 'Servisoft GSM Server',
      version: '1.0.0',
      website: 'https://servisoft-gsm.vercel.app/',
      hermesReady: Boolean(resolveAiServerKey()),
    });
  });

  let cachedLatestRelease: {
    latestVersion: string;
    releaseUrl: string;
    checkedAt: number;
  } | null = null;

  app.get('/api/app-version', async (_req, res) => {
    const fallbackVersion = '1.0.0';
    const fallbackUrl = 'https://github.com/alex2323-droid/Servisoft-GSM-/releases/latest';
    const now = Date.now();

    if (cachedLatestRelease && now - cachedLatestRelease.checkedAt < 5 * 60 * 1000) {
      res.json({
        latestVersion: cachedLatestRelease.latestVersion,
        releaseUrl: cachedLatestRelease.releaseUrl,
        downloads: {
          android: cachedLatestRelease.releaseUrl,
          windows: cachedLatestRelease.releaseUrl,
          mac: cachedLatestRelease.releaseUrl,
          iphone: cachedLatestRelease.releaseUrl,
        },
      });
      return;
    }

    let latestVersion = fallbackVersion;
    let releaseUrl = fallbackUrl;

    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 3000);
      const ghRes = await fetch(
        'https://api.github.com/repos/alex2323-droid/Servisoft-GSM-/releases/latest',
        {
          headers: {
            Accept: 'application/vnd.github+json',
            'User-Agent': 'Servisoft-GSM-Updater',
          },
          signal: controller.signal,
        }
      );
      clearTimeout(timer);
      if (ghRes.ok) {
        const data = (await ghRes.json().catch(() => ({}))) as {
          tag_name?: string;
          html_url?: string;
        };
        if (typeof data.tag_name === 'string' && data.tag_name.trim()) {
          latestVersion = data.tag_name.trim().replace(/^v/i, '');
        }
        if (typeof data.html_url === 'string' && data.html_url.startsWith('https://')) {
          releaseUrl = data.html_url;
        }
      }
    } catch {
      // keep safe fallback version when offline or GitHub API is unreachable
    }

    cachedLatestRelease = { latestVersion, releaseUrl, checkedAt: now };
    res.json({
      latestVersion,
      releaseUrl,
      downloads: {
        android: releaseUrl,
        windows: releaseUrl,
        mac: releaseUrl,
        iphone: releaseUrl,
      },
    });
  });

  // =========================================================================
  // AUTHENTICATION (Username & Password + Admin Account)
  // =========================================================================
  app.get('/api/auth/status', (_req, res) => {
    res.json({ ok: true });
  });

  app.post('/api/auth/register', async (req, res) => {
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
    const canonicalDisplay =
      normalized === normalizeUsername(ADMIN_USERNAME) ? ADMIN_USERNAME : trimmedUsername;
    const adminEnvPass = getAdminEnvPassword();

    if (isAdminAccount && adminEnvPass.length > 0) {
      if (!verifyTimingSafeString(rawPassword, adminEnvPass)) {
        res.status(409).json({
          error: 'Este nombre de usuario no está disponible o ya está registrado.',
        });
        return;
      }
      const adminUser: PublicUserAccount = {
        id: `admin_${normalized.replace(/[^a-z0-9]/g, '_')}`,
        username: canonicalDisplay,
        role: 'admin',
        createdAt: new Date().toISOString(),
      };
      const token = signSessionToken(
        { sub: adminUser.id, username: adminUser.username, role: 'admin' },
        SESSION_SECRET
      );
      res.status(201).json({ token, user: adminUser });
      return;
    }

    const existing = findUserByNormalizedName(normalized);
    if (existing) {
      if (await verifyPasswordAsync(rawPassword, existing.salt, existing.passwordHash)) {
        const role = isAdminUsername(existing.username) ? 'admin' : 'user';
        const token = signSessionToken(
          { sub: existing.id, username: existing.username, role },
          SESSION_SECRET
        );
        res.status(201).json({
          token,
          user: { ...toPublicUser(existing), role },
        });
        return;
      }
      res.status(409).json({
        error: 'Este nombre de usuario ya está registrado. Inicia sesión con su contraseña.',
      });
      return;
    }

    const { salt, hash } = await hashPasswordAsync(rawPassword);
    // Re-check after async scrypt in case a concurrent request registered the same username
    const concurrentExisting = findUserByNormalizedName(normalized);
    if (concurrentExisting) {
      if (
        await verifyPasswordAsync(
          rawPassword,
          concurrentExisting.salt,
          concurrentExisting.passwordHash
        )
      ) {
        const role = isAdminUsername(concurrentExisting.username) ? 'admin' : 'user';
        const token = signSessionToken(
          { sub: concurrentExisting.id, username: concurrentExisting.username, role },
          SESSION_SECRET
        );
        res.status(201).json({
          token,
          user: { ...toPublicUser(concurrentExisting), role },
        });
        return;
      }
      res.status(409).json({
        error: 'Este nombre de usuario ya está registrado. Inicia sesión con su contraseña.',
      });
      return;
    }

    const newRecord: StoredUserRecord = {
      id: getDeterministicUserId(trimmedUsername),
      username: canonicalDisplay,
      normalizedUsername: normalized,
      role: isAdminAccount ? 'admin' : 'user',
      salt,
      passwordHash: hash,
      createdAt: new Date().toISOString(),
    };

    users.push(newRecord);
    saveUsersStore(users, newRecord);

    const token = signSessionToken(
      { sub: newRecord.id, username: newRecord.username, role: newRecord.role },
      SESSION_SECRET
    );

    res.status(201).json({
      token,
      user: toPublicUser(newRecord),
    });
  });

  app.post('/api/auth/login', async (req, res) => {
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
    const isAdminAccount = isAdminUsername(trimmedUsername);
    const canonicalDisplay =
      normalized === normalizeUsername(ADMIN_USERNAME) ? ADMIN_USERNAME : trimmedUsername;
    const adminEnvPass = getAdminEnvPassword();

    if (isAdminAccount && adminEnvPass.length > 0) {
      if (!verifyTimingSafeString(rawPassword, adminEnvPass)) {
        res.status(401).json({ error: 'Usuario o contraseña incorrectos.' });
        return;
      }
      const adminUser: PublicUserAccount = {
        id: getDeterministicUserId(trimmedUsername),
        username: canonicalDisplay,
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
    let match = findUserByNormalizedName(normalized);

    if (!match) {
      // Automatically provision the account on first login or after serverless cold-start
      const { salt, hash } = await hashPasswordAsync(rawPassword);
      const concurrentMatch = findUserByNormalizedName(normalized);
      if (concurrentMatch) {
        match = concurrentMatch;
        if (!(await verifyPasswordAsync(rawPassword, match.salt, match.passwordHash))) {
          res.status(401).json({ error: 'Usuario o contraseña incorrectos.' });
          return;
        }
      } else {
        match = {
          id: getDeterministicUserId(trimmedUsername),
          username: canonicalDisplay,
          normalizedUsername: normalized,
          role: isAdminAccount ? 'admin' : 'user',
          salt,
          passwordHash: hash,
          createdAt: new Date().toISOString(),
        };
        users.push(match);
        saveUsersStore(users, match);
      }
    } else if (!(await verifyPasswordAsync(rawPassword, match.salt, match.passwordHash))) {
      res.status(401).json({ error: 'Usuario o contraseña incorrectos.' });
      return;
    }

    const role = isAdminUsername(match.username) ? 'admin' : 'user';
    const canonicalId = getDeterministicUserId(match.username);
    if (match.id !== canonicalId) {
      match.id = canonicalId;
      saveUsersStore(users, match);
    }
    const token = signSessionToken(
      { sub: match.id, username: match.username, role },
      SESSION_SECRET
    );

    res.json({
      token,
      user: { ...toPublicUser(match), id: match.id, role },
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

  app.post('/api/auth/google-session', async (req, res) => {
    const rawEmail =
      typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    const rawUid = typeof req.body?.uid === 'string' ? req.body.uid.trim() : '';

    const emailCheck = validateUsername(rawEmail);
    if (!emailCheck.valid || !rawEmail.includes('@')) {
      res.status(400).json({ error: 'Correo de Google inválido para sincronizar la sesión.' });
      return;
    }

    const normalized = normalizeUsername(rawEmail);
    const isAdmin = isAdminUsername(rawEmail);
    const users = loadUsersStore();
    let match = findUserByNormalizedName(normalized);

    if (!match) {
      const { salt, hash } = await hashPasswordAsync(
        `google_oauth_${rawUid || crypto.randomBytes(12).toString('hex')}`
      );
      match = {
        id: getDeterministicUserId(rawEmail),
        username: rawEmail,
        normalizedUsername: normalized,
        role: isAdmin ? 'admin' : 'user',
        salt,
        passwordHash: hash,
        createdAt: new Date().toISOString(),
      };
      users.push(match);
      saveUsersStore(users, match);
    } else {
      const canonicalId = getDeterministicUserId(rawEmail);
      if (match.id !== canonicalId || (isAdmin && match.role !== 'admin')) {
        match.id = canonicalId;
        if (isAdmin) match.role = 'admin';
        saveUsersStore(users, match);
      }
    }

    const role: 'admin' | 'user' = isAdmin ? 'admin' : match.role;
    const token = signSessionToken(
      { sub: match.id, username: match.username, role },
      SESSION_SECRET
    );

    res.json({
      token,
      user: {
        ...toPublicUser(match),
        id: match.id,
        role,
      },
    });
  });

  // =========================================================================
  // LIVE CATALOG & SITE CONFIG API
  // =========================================================================
  app.get('/api/catalog', (_req, res) => {
    const store = loadCatalogStore();
    res.setHeader('Cache-Control', 'public, max-age=5, stale-while-revalidate=30');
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
    const itemId = String(req.params.id || '');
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
      deliveryEstimates: {
        licenses:
          typeof body.deliveryEstimates?.licenses === 'string' &&
          body.deliveryEstimates.licenses.trim().length >= 2
            ? body.deliveryEstimates.licenses.trim().slice(0, 100)
            : store.siteConfig.deliveryEstimates?.licenses || DEFAULT_DELIVERY_ESTIMATES.licenses,
        remoteServices:
          typeof body.deliveryEstimates?.remoteServices === 'string' &&
          body.deliveryEstimates.remoteServices.trim().length >= 2
            ? body.deliveryEstimates.remoteServices.trim().slice(0, 100)
            : store.siteConfig.deliveryEstimates?.remoteServices ||
              DEFAULT_DELIVERY_ESTIMATES.remoteServices,
        carrierUnlocks:
          typeof body.deliveryEstimates?.carrierUnlocks === 'string' &&
          body.deliveryEstimates.carrierUnlocks.trim().length >= 2
            ? body.deliveryEstimates.carrierUnlocks.trim().slice(0, 100)
            : store.siteConfig.deliveryEstimates?.carrierUnlocks ||
              DEFAULT_DELIVERY_ESTIMATES.carrierUnlocks,
        toolsAndGuides:
          typeof body.deliveryEstimates?.toolsAndGuides === 'string' &&
          body.deliveryEstimates.toolsAndGuides.trim().length >= 2
            ? body.deliveryEstimates.toolsAndGuides.trim().slice(0, 100)
            : store.siteConfig.deliveryEstimates?.toolsAndGuides ||
              DEFAULT_DELIVERY_ESTIMATES.toolsAndGuides,
      },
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

  app.put('/api/site-media', requireAdmin, (req, res) => {
    const body = req.body || {};
    const slot = body.slot;
    if (slot !== 'hero' && slot !== 'diag' && slot !== 'license') {
      res.status(400).json({ error: 'Espacio de imagen inválido.' });
      return;
    }
    const imageData = typeof body.imageData === 'string' ? body.imageData.trim() : '';
    if (imageData.length < 10 || imageData.length > 350_000) {
      res.status(400).json({ error: 'La imagen seleccionada excede el tamaño permitido.' });
      return;
    }
    const altText =
      typeof body.altText === 'string' && body.altText.trim().length >= 2
        ? body.altText.trim().slice(0, 140)
        : 'Imagen de muestra Servisoft GSM';

    const store = loadCatalogStore();
    store.siteMedia = {
      ...(store.siteMedia || {}),
      [slot]: {
        slot,
        imageData,
        altText,
        isCustom: true,
      },
    };
    store.updatedAt = new Date().toISOString();
    saveCatalogStore(store);

    res.json({
      siteMedia: store.siteMedia,
      updatedAt: store.updatedAt,
    });
  });

  app.delete('/api/site-media/:slot', requireAdmin, (req, res) => {
    const slot = String(req.params.slot || '');
    if (slot !== 'hero' && slot !== 'diag' && slot !== 'license') {
      res.status(400).json({ error: 'Espacio de imagen inválido.' });
      return;
    }
    const store = loadCatalogStore();
    if (store.siteMedia && slot in store.siteMedia) {
      delete store.siteMedia[slot as 'hero' | 'diag' | 'license'];
    }
    store.updatedAt = new Date().toISOString();
    saveCatalogStore(store);

    res.json({
      siteMedia: store.siteMedia || {},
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
    const randomCode = crypto.randomBytes(6).toString('hex').toUpperCase();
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
    if (orders.length > 10_000) {
      orders.length = 10_000;
    }
    saveOrdersStore(orders);

    res.status(201).json({
      order: {
        id: newOrder.id,
        reference: newOrder.reference,
        itemId: newOrder.itemId,
        itemTitle: newOrder.itemTitle,
        itemType: newOrder.itemType,
        priceLabel: newOrder.priceLabel,
        customerWhatsApp: newOrder.customerWhatsApp,
        customerEmail: newOrder.customerEmail,
        deviceOrSerial: newOrder.deviceOrSerial,
        notes: newOrder.notes,
        accountUsername: newOrder.accountUsername,
        status: newOrder.status,
        createdAt: newOrder.createdAt,
        updatedAt: newOrder.updatedAt,
      },
    });
  });

  app.get('/api/orders/lookup/:reference', (req, res) => {
    const rawRef = String(req.params.reference || '')
      .trim()
      .toUpperCase();
    if (!rawRef || rawRef.length < 4 || rawRef.length > 40) {
      res.status(400).json({ error: 'Ingresa un código de referencia válido (ej. SG-2026-...).' });
      return;
    }
    const match = loadOrdersStore().find((o) => o.reference.toUpperCase() === rawRef);
    if (!match) {
      res.status(404).json({
        error: 'No se encontró ningún pedido con esa referencia. Verifica el código e inténtalo de nuevo.',
      });
      return;
    }
    res.json({
      order: {
        id: match.id,
        reference: match.reference,
        itemId: match.itemId,
        itemTitle: match.itemTitle,
        itemType: match.itemType,
        priceLabel: match.priceLabel,
        status: match.status,
        createdAt: match.createdAt,
        updatedAt: match.updatedAt,
      },
    });
  });

  app.get('/api/orders/my', requireAuth, (req: AuthenticatedRequest, res) => {
    const session = req.authSession!;
    const normUser = normalizeUsername(session.username);
    const orders = loadOrdersStore().filter((o) => {
      const matchUser = normalizeUsername(o.accountUsername || '') === normUser;
      const matchEmail = normalizeUsername(o.customerEmail || '') === normUser;
      return matchUser || matchEmail;
    });
    res.json({ orders: orders.slice(0, 100) });
  });

  app.patch('/api/orders/my/:id', requireAuth, (req: AuthenticatedRequest, res) => {
    const session = req.authSession!;
    const normUser = normalizeUsername(session.username);
    const orderId = String(req.params.id || '').trim();
    const orders = loadOrdersStore();
    const idx = orders.findIndex((o) => o.id === orderId);
    if (idx < 0) {
      res.status(404).json({ error: 'Pedido no encontrado.' });
      return;
    }
    const target = orders[idx];
    const isOwner =
      normalizeUsername(target.accountUsername || '') === normUser ||
      normalizeUsername(target.customerEmail || '') === normUser;
    if (!isOwner) {
      res.status(403).json({ error: 'No tienes permiso para modificar este pedido.' });
      return;
    }
    if (target.status !== 'pending') {
      res.status(400).json({ error: 'Solo se pueden modificar pedidos en estado pendiente.' });
      return;
    }

    const body = req.body || {};
    if (body.status === 'cancelled') {
      orders[idx] = {
        ...target,
        status: 'cancelled',
        updatedAt: new Date().toISOString(),
      };
    } else {
      orders[idx] = {
        ...target,
        deviceOrSerial:
          typeof body.deviceOrSerial === 'string'
            ? body.deviceOrSerial.trim().slice(0, 120)
            : target.deviceOrSerial,
        notes:
          typeof body.notes === 'string' ? body.notes.trim().slice(0, 600) : target.notes,
        updatedAt: new Date().toISOString(),
      };
    }
    saveOrdersStore(orders);
    res.json({ order: orders[idx] });
  });

  app.get('/api/orders', requireAdmin, (_req, res) => {
    const orders = loadOrdersStore();
    res.json({ orders });
  });

  app.patch('/api/orders/:id', requireAdmin, (req, res) => {
    const orderId = String(req.params.id || '').trim();
    const nextStatus = req.body?.status;
    if (
      nextStatus !== 'pending' &&
      nextStatus !== 'in_progress' &&
      nextStatus !== 'delivered' &&
      nextStatus !== 'cancelled'
    ) {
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
  // CUSTOMER REVIEWS & TESTIMONIALS CAROUSEL API
  // =========================================================================
  app.get('/api/reviews', (_req, res) => {
    const reviews = loadReviewsStore();
    res.json({ reviews });
  });

  app.post('/api/reviews', (req, res) => {
    const token = extractBearerToken(req);
    const verifiedSession = token ? verifySessionToken(token, SESSION_SECRET) : null;
    const isAdminSession = Boolean(
      verifiedSession &&
        verifiedSession.role === 'admin' &&
        isAdminUsername(verifiedSession.username)
    );

    const validation = validateCustomerReviewInput(req.body || {});
    if (!validation.valid || !validation.sanitized) {
      res.status(400).json({ error: validation.error || 'Verifica los datos de tu comentario.' });
      return;
    }

    const nowIso = new Date().toISOString();
    const rawId =
      typeof req.body?.id === 'string' &&
      BLUEPRINT_CONSTRAINTS.ID_PATTERN.test(req.body.id) &&
      req.body.id.length <= 120
        ? req.body.id
        : `rev_${crypto.randomBytes(6).toString('hex')}`;

    const newReview: CustomerReviewRecord = {
      id: rawId,
      ownerId: verifiedSession?.sub || 'guest_buyer',
      orderReference: validation.sanitized.orderReference,
      itemTitle: validation.sanitized.itemTitle,
      authorName: validation.sanitized.authorName,
      rating: validation.sanitized.rating,
      comment: validation.sanitized.comment,
      isSample: isAdminSession ? Boolean(req.body?.isSample) : false,
      isPublic: true,
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    const reviews = loadReviewsStore();
    const existingIdx = reviews.findIndex((r) => r.id === newReview.id);
    if (existingIdx >= 0) {
      reviews[existingIdx] = {
        ...reviews[existingIdx],
        ...newReview,
        createdAt: reviews[existingIdx].createdAt,
      };
    } else {
      reviews.unshift(newReview);
    }
    if (reviews.length > 500) {
      reviews.length = 500;
    }
    saveReviewsStore(reviews);

    res.status(201).json({
      review: newReview,
      reviews,
    });
  });

  app.put('/api/reviews/:id', requireAdmin, (req, res) => {
    const reviewId = String(req.params.id || '').trim();
    const reviews = loadReviewsStore();
    const idx = reviews.findIndex((r) => r.id === reviewId);
    if (idx < 0) {
      res.status(404).json({ error: 'Comentario no encontrado.' });
      return;
    }

    const existing = reviews[idx];
    const validation = validateCustomerReviewInput({
      orderReference: req.body?.orderReference ?? existing.orderReference,
      itemTitle: req.body?.itemTitle ?? existing.itemTitle,
      authorName: req.body?.authorName ?? existing.authorName,
      rating: req.body?.rating ?? existing.rating,
      comment: req.body?.comment ?? existing.comment,
      isSample: req.body?.isSample ?? existing.isSample,
      isPublic: req.body?.isPublic ?? existing.isPublic,
    });

    if (!validation.valid || !validation.sanitized) {
      res.status(400).json({ error: validation.error || 'Datos de comentario inválidos.' });
      return;
    }

    reviews[idx] = {
      ...existing,
      ...validation.sanitized,
      updatedAt: new Date().toISOString(),
    };
    saveReviewsStore(reviews);

    res.json({ review: reviews[idx], reviews });
  });

  app.delete('/api/reviews/:id', requireAdmin, (req, res) => {
    const reviewId = String(req.params.id || '').trim();
    const reviews = loadReviewsStore().filter((r) => r.id !== reviewId);
    saveReviewsStore(reviews);
    res.json({ deletedId: reviewId, reviews });
  });

  // =========================================================================
  // HERMES GSM CHATBOT ENDPOINT (Live Open-Ended & Customer Service AI)
  // =========================================================================
  app.post('/api/hermes/chat', async (req, res) => {
    const rawMessage = typeof req.body?.message === 'string' ? req.body.message.trim() : '';
    if (!rawMessage || rawMessage.length > 2000) {
      res.status(400).json({ error: 'Escribe una consulta válida de entre 1 y 2000 caracteres.' });
      return;
    }

    const aiKey = resolveAiServerKey();
    if (!aiKey) {
      console.error('Hermes GSM chat unavailable: server key is not configured in environment.');
      res.status(503).json({
        error:
          'El asistente inteligente de Hermes GSM está temporalmente fuera de servicio en este servidor. Inténtalo nuevamente más tarde o escríbenos desde el apartado de Contacto.',
      });
      return;
    }

    const store = loadCatalogStore();
    const rawUserContext =
      req.body?.userContext && typeof req.body.userContext === 'object'
        ? (req.body.userContext as Record<string, unknown>)
        : {};
    const userContext: HermesUserContext = {
      activeSection:
        typeof rawUserContext.activeSection === 'string'
          ? rawUserContext.activeSection.trim().slice(0, 60)
          : undefined,
      isSignedIn: Boolean(rawUserContext.isSignedIn),
      accountName:
        typeof rawUserContext.accountName === 'string'
          ? rawUserContext.accountName.trim().slice(0, 80)
          : undefined,
    };

    const wantsStream =
      req.body?.stream === true ||
      String(req.headers.accept || '').includes('text/event-stream');

    try {
      const systemInstruction = buildHermesSystemInstruction(
        store.catalogItems,
        store.siteConfig,
        userContext,
        rawMessage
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

      const ai = getAiClient(aiKey);
      const withTimeout = <T>(promise: Promise<T>, timeoutMs: number): Promise<T> =>
        new Promise<T>((resolve, reject) => {
          const timer = setTimeout(() => reject(new Error('UPSTREAM_TIMEOUT')), timeoutMs);
          promise.then(
            (val) => {
              clearTimeout(timer);
              resolve(val);
            },
            (err) => {
              clearTimeout(timer);
              reject(err);
            }
          );
        });

      const attempts: Array<{
        model: string;
        thinkingLevel: ThinkingLevel;
        backoffMs: number;
        timeoutMs: number;
      }> = [
        {
          model: 'gemini-4-hydrogen',
          thinkingLevel: ThinkingLevel.LOW,
          backoffMs: 0,
          timeoutMs: 8000,
        },
        {
          model: 'gemini-4-hydrogen',
          thinkingLevel: ThinkingLevel.LOW,
          backoffMs: 250,
          timeoutMs: 8000,
        },
        {
          model: 'gemini-3.1-flash-lite',
          thinkingLevel: ThinkingLevel.MINIMAL,
          backoffMs: 250,
          timeoutMs: 8000,
        },
      ];

      if (wantsStream) {
        let lastErr: unknown = null;
        let streamedAnyChunk = false;

        for (const attempt of attempts) {
          if (attempt.backoffMs > 0) {
            await delayMs(attempt.backoffMs);
          }
          try {
            const streamResp = await withTimeout(
              ai.models.generateContentStream({
                model: attempt.model,
                contents,
                config: {
                  systemInstruction,
                  thinkingConfig: { thinkingLevel: attempt.thinkingLevel },
                },
              }),
              attempt.timeoutMs
            );

            let fullReply = '';
            for await (const chunk of streamResp) {
              const delta = chunk.text || '';
              if (!delta) continue;
              if (!streamedAnyChunk) {
                streamedAnyChunk = true;
                res.status(200);
                res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
                res.setHeader('Cache-Control', 'no-cache, no-transform');
                res.setHeader('Connection', 'keep-alive');
                res.setHeader('X-Accel-Buffering', 'no');
              }
              fullReply += delta;
              res.write(`data: ${JSON.stringify({ delta })}\n\n`);
            }

            if (streamedAnyChunk) {
              res.write(
                `data: ${JSON.stringify({
                  done: true,
                  reply: fullReply.trim(),
                  knowledgeUpdatedAt: store.updatedAt,
                  servicesCount: store.catalogItems.filter((i) => i.itemType === 'service').length,
                  totalCatalogItems: store.catalogItems.length,
                })}\n\n`
              );
              res.end();
              return;
            }
          } catch (err) {
            lastErr = err;
            console.error(
              `Hermes GSM stream attempt failed (${attempt.model}):`,
              err instanceof Error ? err.message : err
            );
            if (streamedAnyChunk) {
              res.write(
                `data: ${JSON.stringify({
                  error:
                    'Se interrumpió la respuesta en curso. Por favor, reintenta tu consulta.',
                })}\n\n`
              );
              res.end();
              return;
            }
          }
        }

        const errMsg = lastErr instanceof Error ? lastErr.message : String(lastErr || '');
        const isQuota = /429|RESOURCE_EXHAUSTED|quota/i.test(errMsg);
        res.status(isQuota ? 429 : 503).json({
          error: isQuota
            ? 'Hermes GSM está recibiendo muchas consultas en este momento. Espera unos segundos y vuelve a intentarlo.'
            : 'El servicio de chat está saturado temporalmente. Intenta de nuevo en unos segundos o escríbenos en Contacto.',
        });
        return;
      }

      let lastErr: unknown = null;
      let reply = '';

      for (const attempt of attempts) {
        if (attempt.backoffMs > 0) {
          await delayMs(attempt.backoffMs);
        }
        try {
          const response = await withTimeout(
            ai.models.generateContent({
              model: attempt.model,
              contents,
              config: {
                systemInstruction,
                thinkingConfig: { thinkingLevel: attempt.thinkingLevel },
              },
            }),
            attempt.timeoutMs
          );
          const candidateText = (response.text || '').trim();
          if (candidateText) {
            reply = candidateText;
            break;
          }
        } catch (err) {
          lastErr = err;
          console.error(
            `Hermes GSM attempt failed (${attempt.model}):`,
            err instanceof Error ? err.message : err
          );
        }
      }

      if (!reply) {
        const errMsg = lastErr instanceof Error ? lastErr.message : String(lastErr || '');
        const isQuota = /429|RESOURCE_EXHAUSTED|quota/i.test(errMsg);
        res.status(isQuota ? 429 : 503).json({
          error: isQuota
            ? 'Hermes GSM está recibiendo muchas consultas en este momento. Espera unos segundos y vuelve a intentarlo.'
            : 'El servicio de chat está saturado temporalmente. Intenta de nuevo en unos segundos o escríbenos en Contacto.',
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
      console.error('Hermes GSM chat unexpected error:', err instanceof Error ? err.message : err);
      if (!res.headersSent) {
        res.status(503).json({
          error:
            'No pudimos procesar tu mensaje en este momento. Por favor, reintenta en unos segundos o contáctanos desde el apartado de Contacto.',
        });
      } else {
        res.end();
      }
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

    const key = String(req.params.fileKey || '');
    const entry = fileMap[key];
    if (!entry) {
      res.status(404).json({ error: 'Archivo nativo no encontrado' });
      return;
    }

    const resolvedRoot = path.resolve(rootDir);
    const fullPath = path.resolve(resolvedRoot, entry.relPath);
    if (!fullPath.startsWith(resolvedRoot + path.sep) || !fs.existsSync(fullPath)) {
      res.status(404).json({ error: 'Archivo nativo no disponible en este despliegue.' });
      return;
    }
    res.setHeader('Content-Type', entry.mime);
    res.setHeader('Content-Disposition', `attachment; filename="${entry.downloadName}"`);
    res.sendFile(fullPath);
  });

  // Multi-Platform v1.0.0 Installer Downloads (Redirects to GitHub Releases binaries)
  app.get('/api/releases/download/:target', (req, res) => {
    const target = String(req.params.target || '').toLowerCase();
    const appUrl = 'https://servisoft-gsm.vercel.app/';

    if (target === 'android' || target === 'apk') {
      res.redirect(302, `${GITHUB_RELEASE_DOWNLOAD_BASE}/Servisoft-GSM-v1.0.0-universal.apk`);
      return;
    }

    if (target === 'windows' || target === 'pc' || target === 'exe') {
      res.redirect(302, `${GITHUB_RELEASE_DOWNLOAD_BASE}/Servisoft-GSM-v1.0.0-win64-setup.exe`);
      return;
    }

    if (target === 'mac' || target === 'macos' || target === 'dmg') {
      res.redirect(
        302,
        `${GITHUB_RELEASE_DOWNLOAD_BASE}/Servisoft-GSM-v1.0.0-macos-universal.dmg`
      );
      return;
    }

    if (target === 'iphone' || target === 'ios' || target === 'ipa') {
      res.redirect(302, `${GITHUB_RELEASE_DOWNLOAD_BASE}/Servisoft-GSM-v1.0.0-ios.ipa`);
      return;
    }

    if (target === 'mobileconfig' || target === 'ios-profile') {
      const fileName = 'Servisoft-GSM-v1.0.0-iPhone-WebClip.mobileconfig';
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
      <string>Instala el acceso directo nativo WebClip de Servisoft GSM v1.0.0 en iPhone y iPad.</string>
      <key>PayloadDisplayName</key>
      <string>Servisoft GSM v1.0.0 WebClip</string>
      <key>PayloadIdentifier</key>
      <string>com.servisoftgsm.webclip.v1</string>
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
  <string>Perfil oficial Servisoft GSM v1.0.0 para iPhone / iOS.</string>
  <key>PayloadDisplayName</key>
  <string>Servisoft GSM (v1.0.0)</string>
  <key>PayloadIdentifier</key>
  <string>com.servisoftgsm.profile.v1</string>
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

  // Always return JSON for unmatched endpoints
  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'Recurso no encontrado en el servidor.' });
  });

  app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    console.error('Server error:', err instanceof Error ? err.message : err);
    if (!res.headersSent) {
      res.status(500).json({ error: 'Error interno en el servidor de Servisoft GSM.' });
    }
  });

  return app;
}
