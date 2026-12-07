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

test('filterCatalogItems returns all 9 services, 6 licenses, and 6 tutorials', () => {
  const services = filterCatalogItems(INITIAL_CATALOG_ITEMS, 'service', 'Todas', '');
  const licenses = filterCatalogItems(INITIAL_CATALOG_ITEMS, 'license', 'Todas', '');
  const tutorials = filterCatalogItems(INITIAL_CATALOG_ITEMS, 'tutorial', 'Todos', '');

  assert.equal(services.length, 9);
  assert.equal(licenses.length, 6);
  assert.equal(tutorials.length, 6);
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
  assert.equal(ORION_STORE_MANIFEST.version, '0.1.0-beta.1');
  assert.equal(ORION_STORE_MANIFEST.githubRepo, 'alex2323-droid/Servisoft-GSM-');
  assert.equal(ORION_STORE_MANIFEST.website, 'https://servisoft-gsm.vercel.app/');
});

test('BETA_RELEASE_PACKAGES includes Android .apk, Windows .exe, Mac .dmg, and iPhone .ipa with GitHub release URLs', () => {
  const extensions = BETA_RELEASE_PACKAGES.map((p) => p.extension);
  assert.deepEqual(extensions, ['.apk', '.exe', '.dmg', '.ipa']);
  for (const pkg of BETA_RELEASE_PACKAGES) {
    assert.ok(
      pkg.githubReleaseUrl.startsWith(
        'https://github.com/alex2323-droid/Servisoft-GSM-/releases/download/v0.1.0-beta.1/'
      )
    );
  }
});

test('GitHub & Orion Store deliverables (README, apps.json, 10 legal docs, real native build sources & PNG icons) are valid', async () => {
  const fs = await import('node:fs');
  const path = await import('node:path');

  const root = process.cwd();
  const readme = fs.readFileSync(path.join(root, 'README.md'), 'utf-8');
  assert.ok(readme.includes('https://servisoft-gsm.vercel.app/'));
  assert.ok(readme.includes('orion_store_captura_1_inicio.png'));
  assert.ok(readme.includes('orion_store_captura_2_herramientas.png'));
  assert.ok(readme.includes('orion_store_captura_3_beta_descargas.png'));

  const appsJson = JSON.parse(
    fs.readFileSync(path.join(root, 'public/orion-store/apps.json'), 'utf-8')
  );
  assert.equal(appsJson[0].website, 'https://servisoft-gsm.vercel.app/');
  assert.equal(appsJson[0].screenshots.length, 3);
  assert.equal(Object.keys(appsJson[0].legal).length, 11);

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

  // Ensure fake 665-byte stub binaries are completely removed
  for (const pkg of BETA_RELEASE_PACKAGES) {
    const stubPath = path.join(root, 'public/releases/v0.1.0-beta.1', pkg.fileName);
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

  // Verify admin login username is never disclosed in AuthModal, public auth status, or legal docs
  const authModalSrc = fs.readFileSync(path.join(root, 'src/components/AuthModal.tsx'), 'utf-8');
  assert.equal(authModalSrc.includes('ServisoftGSM'), false, 'AuthModal must not expose admin username');
  assert.equal(
    authModalSrc.includes('Administrador designado'),
    false,
    'AuthModal must not show designated admin hint'
  );
  const serverSrc = fs.readFileSync(path.join(root, 'server.ts'), 'utf-8');
  assert.equal(
    serverSrc.includes('adminUsername: ADMIN_USERNAME'),
    false,
    '/api/auth/status must not expose adminUsername'
  );
  for (const file of expectedLegalFiles) {
    const content = fs.readFileSync(path.join(root, 'docs/legal', file), 'utf-8');
    assert.equal(content.includes('ServisoftGSM'), false, `Legal doc ${file} must not leak admin username`);
  }
});




