import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeWhatsAppDigits, validateServiceOrderInput } from './orderLogic';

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
