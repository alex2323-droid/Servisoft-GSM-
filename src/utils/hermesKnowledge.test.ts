import test from 'node:test';
import assert from 'node:assert/strict';
import { INITIAL_CATALOG_ITEMS, INITIAL_SITE_CONFIG, CatalogItemRecord } from './catalogLogic';
import {
  buildHermesSystemInstruction,
  sanitizeChatHistory,
  generateHermesCatalogReply,
} from './hermesKnowledge';

test('buildHermesSystemInstruction dynamically reflects newly added and edited services', () => {
  const customService: CatalogItemRecord = {
    id: 'srv-custom-microsoldering',
    itemType: 'service',
    title: 'Microsoldadura de Baseband e IC de Carga',
    category: 'Laboratorio Avanzado',
    description: 'Reballing profesional de baseband y reemplazo de PMIC con garantía de taller.',
    features: ['Microscopio trinocular', 'Pruebas de consumo en fuente'],
    priceLabel: '45.00 USD',
    durationLabel: '24 horas',
    availability: 'available',
    ctaMode: 'service',
    isDemo: false,
    isPublic: true,
    authorId: 'ServisoftGSM',
  };

  const updatedItems = [customService, ...INITIAL_CATALOG_ITEMS];
  const prompt = buildHermesSystemInstruction(updatedItems, {
    ...INITIAL_SITE_CONFIG,
    whatsappNumber: '5215551234567',
  });

  assert.ok(prompt.includes('Hermes GSM'));
  assert.ok(prompt.includes('Microsoldadura de Baseband e IC de Carga'));
  assert.ok(prompt.includes('45.00 USD'));
  assert.ok(prompt.includes('5215551234567'));
  assert.ok(prompt.includes('https://github.com/alex2323-droid/Servisoft-GSM-'));
  assert.ok(prompt.includes('UnlockTool'));
  assert.ok(prompt.includes('T-Mobile / Sprint'));
  assert.ok(prompt.includes('Asesorías Técnicas GSM 1 a 1'));
});

test('generateHermesCatalogReply answers license, iPhone carrier, advisory, and custom catalog queries without external keys', () => {
  const licenseReply = generateHermesCatalogReply(
    '¿Qué licencias y créditos manejan (UnlockTool, TSM, Knox Wizard, Shell, Fenix)?',
    INITIAL_CATALOG_ITEMS,
    INITIAL_SITE_CONFIG
  );
  assert.ok(licenseReply.includes('UnlockTool'));
  assert.ok(licenseReply.includes('TSM Tool'));
  assert.ok(licenseReply.includes('Knox Wizard Tool'));
  assert.ok(licenseReply.includes('Shell Tool'));
  assert.ok(licenseReply.includes('Fenix Tool'));
  assert.equal(/gemini|api_key/i.test(licenseReply), false);

  const iphoneReply = generateHermesCatalogReply(
    '¿Qué operadoras extranjeras liberan para iPhone?',
    INITIAL_CATALOG_ITEMS,
    INITIAL_SITE_CONFIG
  );
  assert.ok(iphoneReply.includes('T-Mobile / Sprint'));
  assert.ok(iphoneReply.includes('AT&T'));
  assert.ok(iphoneReply.includes('Freedom Mobile'));
  assert.ok(iphoneReply.includes('Verizon'));
  assert.ok(iphoneReply.includes('Claro Latam'));

  const advisoryReply = generateHermesCatalogReply(
    '¿Ofrecen asesorías técnicas GSM 1 a 1 y servicios remotos?',
    INITIAL_CATALOG_ITEMS,
    INITIAL_SITE_CONFIG
  );
  assert.ok(advisoryReply.includes('Asesorías Técnicas GSM 1 a 1'));
  assert.ok(advisoryReply.includes('Servicios Remotos GSM Asistidos'));
});

test('sanitizeChatHistory strips leading model greeting, empty turns, and enforces alternating user/model history', () => {
  const raw = [
    { role: 'model', text: 'Soy Hermes GSM, saludo inicial.' },
    { role: 'user', text: '  Hola Hermes  ' },
    { role: 'system', text: 'should be stripped' },
    { role: 'model', text: 'Hola, ¿en qué puedo ayudarte?' },
    { role: 'user', text: '' },
    { role: 'user', text: 'Consulta sin respuesta aún' },
  ];

  const cleaned = sanitizeChatHistory(raw, 10);
  assert.equal(cleaned.length, 2);
  assert.equal(cleaned[0].role, 'user');
  assert.equal(cleaned[0].text, 'Hola Hermes');
  assert.equal(cleaned[1].role, 'model');
  assert.equal(cleaned[1].text, 'Hola, ¿en qué puedo ayudarte?');
});
