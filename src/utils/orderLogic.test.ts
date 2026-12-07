import test from 'node:test';
import assert from 'node:assert/strict';
import {
  normalizeWhatsAppDigits,
  validateServiceOrderInput,
  buildFirestoreServiceOrderPayload,
  sanitizeFirestoreId,
  generateOrderReference,
  getOrderStatusMeta,
  getOrderTypeLabel,
} from './orderLogic';

test('validateServiceOrderInput accepts valid service acquisition with WhatsApp and email', () => {
  const res = validateServiceOrderInput({
    itemId: 'srv-unlock',
    itemTitle: 'Liberación de teléfonos móviles',
    itemType: 'service',
    priceLabel: '$45 USD',
    customerWhatsApp: '+52 55 1234 5678',
    customerEmail: 'taller@ejemplo.com',
    deviceOrSerial: 'Samsung S24 Ultra',
    notes: 'Operador original AT&T',
    ownershipConfirmed: true,
  });

  assert.equal(res.valid, true);
  assert.ok(res.sanitized);
  assert.equal(res.sanitized.customerWhatsApp, '+52 55 1234 5678');
  assert.equal(res.sanitized.customerEmail, 'taller@ejemplo.com');
  assert.equal(normalizeWhatsAppDigits(res.sanitized.customerWhatsApp), '525512345678');
});

test('validateServiceOrderInput rejects missing or invalid WhatsApp, email, or ownership confirmation', () => {
  const res = validateServiceOrderInput({
    itemId: 'lic-unlocktool',
    itemTitle: 'Licencia UnlockTool',
    itemType: 'license',
    priceLabel: '$29 USD',
    customerWhatsApp: '123',
    customerEmail: 'correo-invalido',
    ownershipConfirmed: false,
  });

  assert.equal(res.valid, false);
  assert.ok(res.errors.customerWhatsApp);
  assert.ok(res.errors.customerEmail);
  assert.ok(res.errors.ownershipConfirmed);
});

test('buildFirestoreServiceOrderPayload enforces blueprint keys, regexes, and status boundaries', () => {
  const ref = generateOrderReference(2026);
  assert.match(ref, /^SG-2026-[A-Z0-9]{6}$/);

  const payload = buildFirestoreServiceOrderPayload('user_uid_123', ref, {
    itemId: 'lic-unlocktool',
    itemTitle: 'UnlockTool — Licencia Digital',
    itemType: 'license',
    priceLabel: 'Consultar tarifa',
    customerWhatsApp: '+52 55 1234 5678',
    customerEmail: 'cliente@taller.com',
    deviceOrSerial: 'SN-99201',
    notes: 'Entrega inmediata',
    ownershipConfirmed: true,
  });

  assert.equal(payload.ownerId, 'user_uid_123');
  assert.equal(payload.reference, ref);
  assert.equal(payload.status, 'pending');
  assert.equal(payload.ownershipConfirmed, true);
  assert.equal(sanitizeFirestoreId('ord$bad id!'), 'ord_bad_id_');
  assert.equal(getOrderStatusMeta('delivered').label, 'Entregado');
  assert.equal(getOrderStatusMeta('pending').label, 'Pendiente');
  assert.equal(getOrderTypeLabel('license'), 'Licencia / Créditos');
});
