import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ADMIN_USERNAME,
  isAdminUsername,
  validateUsername,
  validatePassword,
  hashPassword,
  verifyPassword,
  signSessionToken,
  verifySessionToken,
} from './authLogic';

test('isAdminUsername identifies ServisoftGSM and authorized admin emails case-insensitively and rejects other users', () => {
  assert.equal(isAdminUsername(ADMIN_USERNAME), true);
  assert.equal(isAdminUsername('servisoftgsm'), true);
  assert.equal(isAdminUsername('  SERVISOFTGSM '), true);
  assert.equal(isAdminUsername('alexparababi23@gmail.com'), true);
  assert.equal(isAdminUsername('FARBENALAT98@GMAIL.COM'), true);
  assert.equal(isAdminUsername('tecnico01'), false);
  assert.equal(isAdminUsername('ServisoftGSM2'), false);
});

test('validateUsername and validatePassword enforce safe boundaries', () => {
  assert.equal(validateUsername('ServisoftGSM').valid, true);
  assert.equal(validateUsername('cliente@correo.com').valid, true);
  assert.equal(validateUsername('ab').valid, false);
  assert.equal(validateUsername('bad user!').valid, false);

  assert.equal(validatePassword('Segura1234').valid, true);
  assert.equal(validatePassword('1234').valid, true);
  assert.equal(validatePassword('123').valid, false);
});

test('hashPassword and verifyPassword securely validate credentials using scrypt', () => {
  const { salt, hash } = hashPassword('ClaveTecnica2026!');
  assert.equal(verifyPassword('ClaveTecnica2026!', salt, hash), true);
  assert.equal(verifyPassword('OtraClave2026!', salt, hash), false);
});

test('signSessionToken and verifySessionToken reject tampered and expired tokens', () => {
  const secret = 'test-secret-key-for-unit-tests';
  const token = signSessionToken(
    { sub: 'usr_1', username: 'ServisoftGSM', role: 'admin' },
    secret,
    3600
  );

  const verified = verifySessionToken(token, secret);
  assert.ok(verified);
  assert.equal(verified?.username, 'ServisoftGSM');
  assert.equal(verified?.role, 'admin');

  // Tampered signature must fail
  assert.equal(verifySessionToken(`${token}tamper`, secret), null);
  // Wrong secret must fail
  assert.equal(verifySessionToken(token, 'wrong-secret'), null);
  // Expired token must fail
  const expired = signSessionToken(
    { sub: 'usr_1', username: 'ServisoftGSM', role: 'admin' },
    secret,
    -10
  );
  assert.equal(verifySessionToken(expired, secret), null);
});
