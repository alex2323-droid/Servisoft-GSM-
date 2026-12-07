import test from 'node:test';
import assert from 'node:assert/strict';
import {
  INITIAL_CATALOG_ITEMS,
  filterCatalogItems,
  validateContactForm,
  sanitizeCatalogPayload,
  buildWhatsAppLink,
  evaluateActiveCookieScripts,
  BETA_RELEASE_PACKAGES,
  ORION_STORE_MANIFEST,
  ORION_STORE_SUBMISSION_APPS,
  validateOrionStoreManifest,
} from './catalogLogic';
import { getAutomaticSeasonalLogoMode } from '../components/ServisoftLogo';

test('filterCatalogItems filters tools by category and search query accurately', () => {
  const allTools = filterCatalogItems(INITIAL_CATALOG_ITEMS, 'tool', 'Todas', '');
  assert.equal(allTools.length, 7);

  const frpTools = filterCatalogItems(INITIAL_CATALOG_ITEMS, 'tool', 'Herramientas FRP', '');
  assert.equal(frpTools.length, 1);
  assert.ok(frpTools[0].title.includes('FRP'));

  const searchDiag = filterCatalogItems(INITIAL_CATALOG_ITEMS, 'tool', 'Todas', 'NAND');
  assert.equal(searchDiag.length, 1);
  assert.equal(searchDiag[0].id, 'tool-diag-bench');
});

test('filterCatalogItems returns all 16 services, 11 licenses, and 6 tutorials including flyer offerings and advisories', () => {
  const services = filterCatalogItems(INITIAL_CATALOG_ITEMS, 'service', 'Todas', '');
  const licenses = filterCatalogItems(INITIAL_CATALOG_ITEMS, 'license', 'Todas', '');
  const tutorials = filterCatalogItems(INITIAL_CATALOG_ITEMS, 'tutorial', 'Todos', '');

  assert.equal(services.length, 16);
  assert.equal(licenses.length, 11);
  assert.equal(tutorials.length, 6);

  const serviceTitles = services.map((s) => s.title).join(' | ');
  for (const expected of [
    'Asesorías Técnicas GSM 1 a 1',
    'Servicios Remotos GSM Asistidos',
    'T-Mobile / Sprint',
    'AT&T',
    'Freedom Mobile',
    'Verizon',
    'Claro Latam',
  ]) {
    assert.ok(serviceTitles.includes(expected), `Missing service offering: ${expected}`);
  }

  const licenseTitles = licenses.map((l) => l.title).join(' | ');
  for (const expected of ['UnlockTool', 'TSM Tool', 'Knox Wizard Tool', 'Shell Tool', 'Fenix Tool']) {
    assert.ok(licenseTitles.includes(expected), `Missing license tool: ${expected}`);
  }
});

test('validateContactForm rejects empty or invalid inputs and requires ownership confirmation', () => {
  const invalidResult = validateContactForm({
    senderName: 'A',
    senderEmail: 'correo-invalido',
    subject: 'Hi',
    message: 'Corto',
    ownershipConfirmed: false,
  });

  assert.equal(invalidResult.valid, false);
  assert.ok(invalidResult.errors.senderName);
  assert.ok(invalidResult.errors.senderEmail);
  assert.ok(invalidResult.errors.subject);
  assert.ok(invalidResult.errors.message);
  assert.ok(invalidResult.errors.ownershipConfirmed);

  const validResult = validateContactForm({
    senderName: 'Alejandro Técnico GSM',
    senderEmail: 'tecnico@servisoft.demo',
    subject: 'Consulta sobre licencia de demostración',
    message: 'Solicito información sobre la activación de herramienta DEMO para mi taller.',
    ownershipConfirmed: true,
  });

  assert.equal(validResult.valid, true);
  assert.equal(Object.keys(validResult.errors).length, 0);
});

test('sanitizeCatalogPayload enforces firebase-blueprint.json boundaries', () => {
  const valid = sanitizeCatalogPayload({
    itemType: 'license',
    title: 'Licencia Demo Pro',
    category: 'Licencias originales',
    description: 'Descripción válida para pruebas de sincronización con Firestore.',
    priceLabel: '25.00 USD [Demo]',
    durationLabel: '12 Meses',
    availability: 'available',
    authorId: 'admin_uid_123',
  });
  assert.equal(valid.valid, true);
  assert.equal(valid.sanitized?.title, 'Licencia Demo Pro');

  const badAuthor = sanitizeCatalogPayload({
    itemType: 'tool',
    title: 'Herramienta Demo',
    category: 'Herramientas GSM',
    description: 'Descripción válida con autor inválido.',
    authorId: 'invalid author id with spaces!',
  });
  assert.equal(badAuthor.valid, false);
});

test('evaluateActiveCookieScripts disables analytics and marketing before consent', () => {
  const beforeConsent = evaluateActiveCookieScripts(null);
  assert.equal(beforeConsent.necessaryActive, true);
  assert.equal(beforeConsent.analyticsActive, false);
  assert.equal(beforeConsent.marketingActive, false);

  const rejectedOptional = evaluateActiveCookieScripts({
    decided: true,
    necessary: true,
    statistics: false,
    marketing: false,
    updatedAt: '2026-12-04T10:00:00Z',
  });
  assert.equal(rejectedOptional.analyticsActive, false);
  assert.equal(rejectedOptional.marketingActive, false);

  const acceptedStatsOnly = evaluateActiveCookieScripts({
    decided: true,
    necessary: true,
    statistics: true,
    marketing: false,
    updatedAt: '2026-12-04T10:00:00Z',
  });
  assert.equal(acceptedStatsOnly.analyticsActive, true);
  assert.equal(acceptedStatsOnly.marketingActive, false);
});

test('buildWhatsAppLink formats phone digits and encodes message', () => {
  const url = buildWhatsAppLink('+34 600-000-000', 'Hola Servisoft GSM');
  assert.equal(url, 'https://wa.me/34600000000?text=Hola%20Servisoft%20GSM');
});

test('validateOrionStoreManifest verifies all Orion Store GitHub requirements, Vercel URL, and 3 screenshots', () => {
  const check = validateOrionStoreManifest(ORION_STORE_MANIFEST);
  assert.equal(check.valid, true);
  assert.equal(check.errors.length, 0);
  assert.equal(ORION_STORE_MANIFEST.screenshots.length, 3);
  assert.equal(ORION_STORE_MANIFEST.version, '1.0.0');
  assert.equal(ORION_STORE_MANIFEST.versionCode, 200);
  assert.equal(ORION_STORE_MANIFEST.releaseKeyword, 'apk');
  assert.equal(ORION_STORE_MANIFEST.platform, 'Android');
  assert.equal(ORION_STORE_MANIFEST.githubRepo, 'alex2323-droid/Servisoft-GSM-');
  assert.equal(ORION_STORE_MANIFEST.website, 'https://servisoft-gsm.vercel.app/');
  assert.equal(ORION_STORE_SUBMISSION_APPS.length, 2);
  assert.equal(ORION_STORE_SUBMISSION_APPS[0].releaseKeyword, 'apk');
  assert.equal(ORION_STORE_SUBMISSION_APPS[1].platform, 'PC');
  assert.equal(ORION_STORE_SUBMISSION_APPS[1].releaseKeyword, 'exe');
});

test('BETA_RELEASE_PACKAGES includes Android .apk, Windows .exe, Mac .dmg, and iPhone .ipa with GitHub release URLs', () => {
  const extensions = BETA_RELEASE_PACKAGES.map((p) => p.extension);
  assert.deepEqual(extensions, ['.apk', '.exe', '.dmg', '.ipa']);
  for (const pkg of BETA_RELEASE_PACKAGES) {
    assert.ok(
      pkg.githubReleaseUrl.startsWith(
        'https://github.com/alex2323-droid/Servisoft-GSM-/releases/download/v1.0.0/'
      )
    );
  }
});

test('GitHub & Orion Store deliverables (LICENSE, Fastlane, README, apps.json, 10 legal docs, real native build sources & PNG icons) are valid', async () => {
  const fs = await import('node:fs');
  const path = await import('node:path');

  const root = process.cwd();
  for (const openSourceDoc of ['LICENSE', 'CHANGELOG.md', 'SECURITY.md', 'CONTRIBUTING.md']) {
    assert.ok(fs.existsSync(path.join(root, openSourceDoc)), `Missing open-source doc: ${openSourceDoc}`);
  }
  const licenseText = fs.readFileSync(path.join(root, 'LICENSE'), 'utf-8');
  assert.ok(licenseText.includes('Apache License'), 'LICENSE must be Apache-2.0');

  for (const fastlaneFile of [
    'fastlane/metadata/android/en-US/title.txt',
    'fastlane/metadata/android/en-US/short_description.txt',
    'fastlane/metadata/android/en-US/full_description.txt',
    'fastlane/metadata/android/en-US/changelogs/200.txt',
    'fastlane/metadata/android/en-US/images/icon.png',
    'fastlane/metadata/android/en-US/images/phoneScreenshots/1.png',
    'fastlane/metadata/android/en-US/images/phoneScreenshots/2.png',
    'fastlane/metadata/android/en-US/images/phoneScreenshots/3.png',
    'fastlane/metadata/android/es-ES/title.txt',
    'fastlane/metadata/android/es-ES/short_description.txt',
    'fastlane/metadata/android/es-ES/full_description.txt',
    'fastlane/metadata/android/es-ES/changelogs/200.txt',
  ]) {
    assert.ok(fs.existsSync(path.join(root, fastlaneFile)), `Missing Fastlane metadata: ${fastlaneFile}`);
  }

  const readme = fs.readFileSync(path.join(root, 'README.md'), 'utf-8');
  assert.ok(readme.includes('https://servisoft-gsm.vercel.app/'));
  assert.ok(readme.includes('orion_store_captura_1_inicio.png'));
  assert.ok(readme.includes('orion_store_captura_2_herramientas.png'));
  assert.ok(readme.includes('orion_store_captura_3_beta_descargas.png'));

  const appsJson = JSON.parse(
    fs.readFileSync(path.join(root, 'public/orion-store/apps.json'), 'utf-8')
  );
  assert.equal(appsJson.length, 2);
  assert.equal(appsJson[0].id, 'servisoft-gsm');
  assert.equal(appsJson[0].platform, 'Android');
  assert.equal(appsJson[0].releaseKeyword, 'apk');
  assert.equal(appsJson[0].version, '1.0.0');
  assert.equal(appsJson[0].versionCode, 200);
  assert.equal(appsJson[0].website, 'https://servisoft-gsm.vercel.app/');
  assert.equal(appsJson[0].screenshots.length, 3);
  assert.equal(Object.keys(appsJson[0].legal).length, 11);
  assert.equal(appsJson[1].id, 'servisoft-gsm-pc');
  assert.equal(appsJson[1].platform, 'PC');
  assert.equal(appsJson[1].releaseKeyword, 'exe');
  assert.equal(appsJson[1].screenshots.length, 3);

  const expectedLegalFiles = [
    'README.md',
    '01-politica-de-privacidad.md',
    '02-politica-de-cookies.md',
    '03-aviso-legal.md',
    '04-terminos-y-condiciones.md',
    '05-condiciones-de-contratacion.md',
    '06-politica-de-devoluciones-y-reembolsos.md',
    '07-propiedad-intelectual.md',
    '08-eula-beta-orion-store.md',
    '09-cumplimiento-orion-store-sha256.md',
    '10-declaracion-permisos-multiplataforma.md',
  ];
  for (const file of expectedLegalFiles) {
    assert.ok(fs.existsSync(path.join(root, 'docs/legal', file)), `Missing legal doc: ${file}`);
  }

  // Ensure v1.0.0 mobileconfig exists and fake stub binaries do not exist
  assert.ok(
    fs.existsSync(path.join(root, 'public/releases/v1.0.0/Servisoft-GSM-v1.0.0-iPhone-WebClip.mobileconfig')),
    'Missing v1.0.0 iPhone mobileconfig'
  );
  for (const pkg of BETA_RELEASE_PACKAGES) {
    const stubPath = path.join(root, 'public/releases/v1.0.0', pkg.fileName);
    assert.equal(fs.existsSync(stubPath), false, `Fake stub should not exist: ${pkg.fileName}`);
  }

  // Verify real native build files exist for Android, Windows/macOS, and iOS
  const nativeFiles = [
    'android/settings.gradle',
    'android/build.gradle',
    'android/app/build.gradle',
    'android/app/src/main/AndroidManifest.xml',
    'android/app/src/main/java/com/servisoftgsm/app/MainActivity.java',
    'android/app/src/main/res/values/styles.xml',
    'android/app/src/main/res/mipmap-xxxhdpi/ic_launcher.png',
    'electron/package.json',
    'electron/main.cjs',
    'electron/icon.png',
    'ios/App/App/AppDelegate.swift',
    'ios/App/App/Info.plist',
  ];
  for (const rel of nativeFiles) {
    assert.ok(fs.existsSync(path.join(root, rel)), `Missing native source file: ${rel}`);
  }

  // Verify PNG magic signature (89 50 4E 47) on real app icons
  for (const iconPath of [
    'public/pwa-512x512.png',
    'electron/icon.png',
    'android/app/src/main/res/mipmap-xxxhdpi/ic_launcher.png',
  ]) {
    const buf = fs.readFileSync(path.join(root, iconPath));
    assert.deepEqual(Array.from(buf.subarray(0, 4)), [0x89, 0x50, 0x4e, 0x47], `${iconPath} must be a real PNG`);
  }

  // Verify workflow compiles real signed Android APK, Windows EXE, macOS DMG, and iOS IPA
  const workflow = fs.readFileSync(
    path.join(root, '.github/workflows/build-native-releases.yml'),
    'utf-8'
  );
  assert.ok(workflow.includes(':app:assembleRelease'));
  assert.ok(workflow.includes('apksigner'));
  assert.ok(workflow.includes('electron-builder --win nsis'));
  assert.ok(workflow.includes('electron-builder --mac dmg'));
  assert.ok(workflow.includes('swiftc'));
  assert.ok(workflow.includes('--show-sdk-path'));
  assert.ok(workflow.includes('-parse-as-library'));
  assert.ok(workflow.includes('--latest'));
  assert.ok(workflow.includes('--prerelease=false'));
  assert.ok(workflow.includes('SHA256SUMS.txt'));

  // Verify admin login username is never disclosed in AuthModal, public auth status, or legal docs
  const authModalSrc = fs.readFileSync(path.join(root, 'src/components/AuthModal.tsx'), 'utf-8');
  assert.equal(authModalSrc.includes('ServisoftGSM'), false, 'AuthModal must not expose admin username');
  assert.equal(
    authModalSrc.includes('Administrador designado'),
    false,
    'AuthModal must not show designated admin hint'
  );
  const apiSrc = fs.readFileSync(path.join(root, 'src/server/createApiApp.ts'), 'utf-8');
  assert.equal(
    apiSrc.includes('adminUsername: ADMIN_USERNAME'),
    false,
    '/api/auth/status must not expose adminUsername'
  );
  for (const file of expectedLegalFiles) {
    const content = fs.readFileSync(path.join(root, 'docs/legal', file), 'utf-8');
    assert.equal(content.includes('ServisoftGSM'), false, `Legal doc ${file} must not leak admin username`);
  }

  // Verify Vercel serverless deployment files exist and route /api/* cleanly
  assert.ok(fs.existsSync(path.join(root, 'api/index.js')), 'Missing Vercel entry api/index.js');
  assert.equal(fs.existsSync(path.join(root, 'api/index.ts')), false, 'Legacy api/index.ts must be removed');
  assert.equal(fs.existsSync(path.join(root, 'api/index.cjs')), false, 'Legacy api/index.cjs must be removed');
  const vercelConfig = JSON.parse(fs.readFileSync(path.join(root, 'vercel.json'), 'utf-8'));
  assert.ok(
    Array.isArray(vercelConfig.rewrites) &&
      vercelConfig.rewrites.some(
        (r: { source?: string; destination?: string }) =>
          r.source === '/api/(.*)' && r.destination === '/api/index'
      )
  );
});

test('createApiApp handles health, user registration/login, catalog, and clean API error responses', async () => {
  const fs = await import('node:fs');
  const os = await import('node:os');
  const path = await import('node:path');
  const http = await import('node:http');
  const { createApiApp } = await import('../server/createApiApp');

  const tempRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'servisoft-api-test-'));
  const app = createApiApp(tempRoot);
  const server = http.createServer(app);

  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', () => resolve()));
  const address = server.address() as { port: number };
  const baseUrl = `http://127.0.0.1:${address.port}`;

  try {
    const healthRes = await fetch(`${baseUrl}/api/health`);
    assert.equal(healthRes.status, 200);
    const healthJson = (await healthRes.json()) as { status: string };
    assert.equal(healthJson.status, 'ok');

    const regRes = await fetch(`${baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: 'tecnico_demo', password: 'Password2026!' }),
    });
    assert.equal(regRes.status, 201);
    const regJson = (await regRes.json()) as { token: string; user: { username: string; role: string } };
    assert.ok(regJson.token);
    assert.equal(regJson.user.username, 'tecnico_demo');
    assert.equal(regJson.user.role, 'user');

    const loginRes = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: 'tecnico_demo', password: 'Password2026!' }),
    });
    assert.equal(loginRes.status, 200);
    const loginJson = (await loginRes.json()) as { token: string; user: { username: string } };
    assert.ok(loginJson.token);
    assert.equal(loginJson.user.username, 'tecnico_demo');

    const meRes = await fetch(`${baseUrl}/api/auth/me`, {
      headers: { Authorization: `Bearer ${loginJson.token}` },
    });
    assert.equal(meRes.status, 200);

    // Direct login on cold-start (without prior /register) must auto-provision account seamlessly
    const coldLoginRes = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: 'cliente_directo', password: 'Clave2026' }),
    });
    assert.equal(coldLoginRes.status, 200);
    const coldLoginJson = (await coldLoginRes.json()) as {
      token: string;
      user: { username: string; role: string };
    };
    assert.equal(coldLoginJson.user.username, 'cliente_directo');
    assert.equal(coldLoginJson.user.role, 'user');

    // Hermes GSM chat endpoint must never return predetermined catalog dumps or mention Gemini/API
    const hermesRes = await fetch(`${baseUrl}/api/hermes/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        message: 'Hola, ¿cómo estás?',
        history: [],
        userContext: { activeSection: 'inicio', isSignedIn: false },
      }),
    });
    const hermesJson = (await hermesRes.json()) as { reply?: string; error?: string };
    if (hermesRes.status === 200) {
      assert.ok(typeof hermesJson.reply === 'string' && hermesJson.reply.length > 0);
      assert.equal(/gemini|api_key|\[Denominación Social Editable\]/i.test(hermesJson.reply), false);
    } else {
      assert.equal(hermesRes.status, 503);
      assert.ok(typeof hermesJson.error === 'string' && hermesJson.error.length > 0);
      assert.equal(/gemini|api/i.test(hermesJson.error), false);
    }

    const catalogRes = await fetch(`${baseUrl}/api/catalog`);
    assert.equal(catalogRes.status, 200);
    const catalogJson = (await catalogRes.json()) as { catalogItems: unknown[] };
    assert.ok(Array.isArray(catalogJson.catalogItems) && catalogJson.catalogItems.length > 0);

    const notFoundRes = await fetch(`${baseUrl}/api/non-existent-route`);
    assert.equal(notFoundRes.status, 404);
    const notFoundJson = (await notFoundRes.json()) as { error: string };
    assert.ok(notFoundJson.error);
    assert.equal(/gemini|api/i.test(notFoundJson.error), false);
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
    fs.rmSync(tempRoot, { recursive: true, force: true });
  }
});





