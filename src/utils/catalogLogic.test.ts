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

test('validateOrionStoreManifest verifies all Orion Store GitHub requirements and 3 screenshots', () => {
  const check = validateOrionStoreManifest(ORION_STORE_MANIFEST);
  assert.equal(check.valid, true);
  assert.equal(check.errors.length, 0);
  assert.equal(ORION_STORE_MANIFEST.screenshots.length, 3);
  assert.equal(ORION_STORE_MANIFEST.version, '0.1.0-beta.1');
  assert.equal(ORION_STORE_MANIFEST.githubRepo, 'alex2323-droid/Servisoft-GSM-');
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

