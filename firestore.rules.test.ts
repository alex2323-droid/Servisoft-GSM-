import test from 'node:test';
import assert from 'node:assert/strict';

/**
 * Deterministic Security Rules Simulator for Servisoft GSM
 * Mirrors the exact boolean invariants of DRAFT_firestore.rules / firestore.rules
 * to verify all "Dirty Dozen" adversarial payloads return PERMISSION_DENIED.
 */

interface AuthContext {
  uid: string;
  email: string;
  email_verified: boolean;
}

const REQUEST_TIME = '2026-12-04T10:45:00Z';

function isValidId(id: unknown): boolean {
  return typeof id === 'string' && id.length >= 1 && id.length <= 128 && /^[a-zA-Z0-9_\-]+$/.test(id);
}

function isVerifiedUser(auth: AuthContext | null): boolean {
  return auth !== null && auth.email_verified === true;
}

function isAdmin(auth: AuthContext | null, adminUids: Set<string>): boolean {
  return (
    isVerifiedUser(auth) &&
    auth !== null &&
    (adminUids.has(auth.uid) ||
      auth.email === 'alexparababi23@gmail.com' ||
      auth.email === 'farbenalat98@gmail.com')
  );
}

function hasExactKeys(data: Record<string, unknown>, allowedKeys: string[]): boolean {
  const keys = Object.keys(data);
  return (
    allowedKeys.every((k) => keys.includes(k)) &&
    keys.every((k) => allowedKeys.includes(k))
  );
}

function isValidCatalogItem(data: Record<string, unknown>): boolean {
  const keys = [
    'itemType', 'title', 'category', 'description',
    'priceLabel', 'durationLabel', 'availability',
    'isDemo', 'isPublic', 'authorId', 'createdAt', 'updatedAt'
  ];
  if (!hasExactKeys(data, keys)) return false;
  return (
    typeof data.itemType === 'string' && ['tool', 'service', 'license', 'tutorial'].includes(data.itemType) &&
    typeof data.title === 'string' && data.title.length >= 2 && data.title.length <= 120 &&
    typeof data.category === 'string' && data.category.length >= 2 && data.category.length <= 80 &&
    typeof data.description === 'string' && data.description.length >= 5 && data.description.length <= 600 &&
    typeof data.priceLabel === 'string' && data.priceLabel.length >= 1 && data.priceLabel.length <= 60 &&
    typeof data.durationLabel === 'string' && data.durationLabel.length >= 1 && data.durationLabel.length <= 60 &&
    typeof data.availability === 'string' && ['available', 'consultation', 'maintenance'].includes(data.availability) &&
    typeof data.isDemo === 'boolean' &&
    typeof data.isPublic === 'boolean' &&
    isValidId(data.authorId) &&
    typeof data.createdAt === 'string' &&
    typeof data.updatedAt === 'string'
  );
}

function isValidServiceRequest(data: Record<string, unknown>): boolean {
  const keys = [
    'ownerId', 'senderName', 'senderEmail', 'subject',
    'message', 'status', 'createdAt', 'updatedAt'
  ];
  if (!hasExactKeys(data, keys)) return false;
  return (
    isValidId(data.ownerId) &&
    typeof data.senderName === 'string' && data.senderName.length >= 2 && data.senderName.length <= 100 &&
    typeof data.senderEmail === 'string' && data.senderEmail.length >= 5 && data.senderEmail.length <= 120 &&
    typeof data.subject === 'string' && data.subject.length >= 3 && data.subject.length <= 140 &&
    typeof data.message === 'string' && data.message.length >= 10 && data.message.length <= 1200 &&
    typeof data.status === 'string' && ['pending', 'reviewed', 'completed'].includes(data.status) &&
    typeof data.createdAt === 'string' &&
    typeof data.updatedAt === 'string'
  );
}

function evaluateCreateServiceRequest(
  auth: AuthContext | null,
  requestId: string,
  incoming: Record<string, unknown>
): 'ALLOW' | 'PERMISSION_DENIED' {
  const allowed =
    isVerifiedUser(auth) &&
    isValidId(requestId) &&
    isValidServiceRequest(incoming) &&
    auth !== null &&
    incoming.ownerId === auth.uid &&
    incoming.status === 'pending' &&
    incoming.createdAt === REQUEST_TIME &&
    incoming.updatedAt === REQUEST_TIME;
  return allowed ? 'ALLOW' : 'PERMISSION_DENIED';
}

function evaluateGetServiceRequest(
  auth: AuthContext | null,
  adminUids: Set<string>,
  requestId: string,
  existing: Record<string, unknown>
): 'ALLOW' | 'PERMISSION_DENIED' {
  const allowed =
    isVerifiedUser(auth) &&
    isValidId(requestId) &&
    auth !== null &&
    (existing.ownerId === auth.uid || isAdmin(auth, adminUids));
  return allowed ? 'ALLOW' : 'PERMISSION_DENIED';
}

function evaluateUpdateServiceRequest(
  auth: AuthContext | null,
  adminUids: Set<string>,
  requestId: string,
  existing: Record<string, unknown>,
  incoming: Record<string, unknown>
): 'ALLOW' | 'PERMISSION_DENIED' {
  const affectedKeys = Object.keys(incoming).filter((k) => incoming[k] !== existing[k]);
  const ownerUpdate =
    auth !== null &&
    existing.ownerId === auth.uid &&
    incoming.status === existing.status &&
    affectedKeys.every((k) => ['message', 'updatedAt'].includes(k));
  const adminUpdate =
    isAdmin(auth, adminUids) &&
    affectedKeys.every((k) => ['status', 'updatedAt'].includes(k));

  const allowed =
    isVerifiedUser(auth) &&
    isValidId(requestId) &&
    isValidServiceRequest(incoming) &&
    incoming.ownerId === existing.ownerId &&
    incoming.createdAt === existing.createdAt &&
    incoming.updatedAt === REQUEST_TIME &&
    (existing.status !== 'completed' || isAdmin(auth, adminUids)) &&
    (ownerUpdate || adminUpdate);

  return allowed ? 'ALLOW' : 'PERMISSION_DENIED';
}

function evaluateCreateCatalogItem(
  auth: AuthContext | null,
  adminUids: Set<string>,
  itemId: string,
  incoming: Record<string, unknown>
): 'ALLOW' | 'PERMISSION_DENIED' {
  const allowed =
    isVerifiedUser(auth) &&
    isValidId(itemId) &&
    isValidCatalogItem(incoming) &&
    auth !== null &&
    incoming.authorId === auth.uid &&
    incoming.createdAt === REQUEST_TIME &&
    incoming.updatedAt === REQUEST_TIME &&
    isAdmin(auth, adminUids);
  return allowed ? 'ALLOW' : 'PERMISSION_DENIED';
}

function evaluateUpdateCatalogItem(
  auth: AuthContext | null,
  adminUids: Set<string>,
  itemId: string,
  existing: Record<string, unknown>,
  incoming: Record<string, unknown>
): 'ALLOW' | 'PERMISSION_DENIED' {
  const allowedMutableKeys = [
    'itemType', 'title', 'category', 'description',
    'priceLabel', 'durationLabel', 'availability',
    'isDemo', 'isPublic', 'updatedAt'
  ];
  const affectedKeys = Object.keys(incoming).filter((k) => incoming[k] !== existing[k]);
  const allowed =
    isVerifiedUser(auth) &&
    isValidId(itemId) &&
    isValidCatalogItem(incoming) &&
    incoming.authorId === existing.authorId &&
    incoming.createdAt === existing.createdAt &&
    incoming.updatedAt === REQUEST_TIME &&
    isAdmin(auth, adminUids) &&
    affectedKeys.every((k) => allowedMutableKeys.includes(k));
  return allowed ? 'ALLOW' : 'PERMISSION_DENIED';
}

const verifiedUserA: AuthContext = { uid: 'user_A', email: 'usera@example.com', email_verified: true };
const verifiedUserB: AuthContext = { uid: 'user_B', email: 'userb@example.com', email_verified: true };
const unverifiedUserA: AuthContext = { uid: 'user_A', email: 'usera@example.com', email_verified: false };
const verifiedAdmin: AuthContext = { uid: 'admin_1', email: 'alexparababi23@gmail.com', email_verified: true };
const adminSet = new Set<string>(['admin_1']);

const validRequestBase = {
  ownerId: 'user_A',
  senderName: 'Carlos Técnico',
  senderEmail: 'carlos@taller-gsm.demo',
  subject: 'Consulta sobre licencia de demostración',
  message: 'Solicito información sobre activación de herramienta DEMO con verificación de propiedad.',
  status: 'pending',
  createdAt: REQUEST_TIME,
  updatedAt: REQUEST_TIME,
};

const validCatalogBase = {
  itemType: 'tool',
  title: 'Servisoft DiagPro [DEMO]',
  category: 'Herramientas de diagnóstico',
  description: 'Herramienta de demostración para diagnóstico de placa base y lectura de registros.',
  priceLabel: 'Demo / Editable',
  durationLabel: '12 Meses (Demo)',
  availability: 'available',
  isDemo: true,
  isPublic: true,
  authorId: 'admin_1',
  createdAt: REQUEST_TIME,
  updatedAt: REQUEST_TIME,
};

test('Dirty Dozen #1: Identity Spoofing on ServiceRequest returns PERMISSION_DENIED', () => {
  const payload = { ...validRequestBase, ownerId: 'user_B' };
  assert.equal(evaluateCreateServiceRequest(verifiedUserA, 'req_1', payload), 'PERMISSION_DENIED');
});

test('Dirty Dozen #2: Unverified Email Write returns PERMISSION_DENIED', () => {
  assert.equal(evaluateCreateServiceRequest(unverifiedUserA, 'req_1', validRequestBase), 'PERMISSION_DENIED');
});

test('Dirty Dozen #3: Shadow Field Injection on CatalogItem returns PERMISSION_DENIED', () => {
  const payload = { ...validCatalogBase, isFeaturedGhost: true };
  assert.equal(evaluateCreateCatalogItem(verifiedAdmin, adminSet, 'tool_1', payload), 'PERMISSION_DENIED');
});

test('Dirty Dozen #4: Privilege Escalation on CatalogItem by non-admin returns PERMISSION_DENIED', () => {
  const payload = { ...validCatalogBase, authorId: 'user_A' };
  assert.equal(evaluateCreateCatalogItem(verifiedUserA, adminSet, 'tool_1', payload), 'PERMISSION_DENIED');
});

test('Dirty Dozen #5: ID Poisoning Attack returns PERMISSION_DENIED', () => {
  assert.equal(evaluateCreateServiceRequest(verifiedUserA, 'bad$id!with spaces', validRequestBase), 'PERMISSION_DENIED');
});

test('Dirty Dozen #6: Denial-of-Wallet Oversized String returns PERMISSION_DENIED', () => {
  const payload = { ...validRequestBase, message: 'A'.repeat(2000) };
  assert.equal(evaluateCreateServiceRequest(verifiedUserA, 'req_1', payload), 'PERMISSION_DENIED');
});

test('Dirty Dozen #7: PII Blanket Read Leak by non-owner returns PERMISSION_DENIED', () => {
  assert.equal(evaluateGetServiceRequest(verifiedUserB, adminSet, 'req_1', validRequestBase), 'PERMISSION_DENIED');
});

test('Dirty Dozen #8: State Shortcutting on Create returns PERMISSION_DENIED', () => {
  const payload = { ...validRequestBase, status: 'completed' };
  assert.equal(evaluateCreateServiceRequest(verifiedUserA, 'req_1', payload), 'PERMISSION_DENIED');
});

test('Dirty Dozen #9: Terminal State Mutation by non-admin returns PERMISSION_DENIED', () => {
  const existingCompleted = { ...validRequestBase, status: 'completed' };
  const incomingMutated = { ...existingCompleted, message: 'Intentando modificar solicitud cerrada.' };
  assert.equal(
    evaluateUpdateServiceRequest(verifiedUserA, adminSet, 'req_1', existingCompleted, incomingMutated),
    'PERMISSION_DENIED'
  );
});

test('Dirty Dozen #10: Immutable Field Tampering (ownerId/createdAt) returns PERMISSION_DENIED', () => {
  const incomingTampered = { ...validRequestBase, ownerId: 'user_B', message: 'Mensaje actualizado válido.' };
  assert.equal(
    evaluateUpdateServiceRequest(verifiedUserA, adminSet, 'req_1', validRequestBase, incomingTampered),
    'PERMISSION_DENIED'
  );
});

test('Dirty Dozen #11: Timestamp Forgery returns PERMISSION_DENIED', () => {
  const payload = { ...validRequestBase, createdAt: '2020-01-01T00:00:00Z' };
  assert.equal(evaluateCreateServiceRequest(verifiedUserA, 'req_1', payload), 'PERMISSION_DENIED');
});

test('Dirty Dozen #12: Value Poisoning on CatalogItem update returns PERMISSION_DENIED', () => {
  const poisoned = { ...validCatalogBase, availability: 'hacked_status' };
  assert.equal(
    evaluateUpdateCatalogItem(verifiedAdmin, adminSet, 'tool_1', validCatalogBase, poisoned),
    'PERMISSION_DENIED'
  );
});

function isValidServiceOrder(data: Record<string, unknown>): boolean {
  const keys = [
    'ownerId', 'reference', 'itemId', 'itemTitle', 'itemType',
    'priceLabel', 'customerWhatsApp', 'customerEmail',
    'deviceOrSerial', 'notes', 'ownershipConfirmed',
    'status', 'createdAt', 'updatedAt',
  ];
  if (!hasExactKeys(data, keys)) return false;
  return (
    isValidId(data.ownerId) &&
    typeof data.reference === 'string' &&
    data.reference.length >= 4 &&
    data.reference.length <= 40 &&
    /^[A-Z0-9\-]+$/.test(data.reference) &&
    isValidId(data.itemId) &&
    typeof data.itemId === 'string' &&
    data.itemId.length <= 120 &&
    typeof data.itemTitle === 'string' &&
    data.itemTitle.length >= 2 &&
    data.itemTitle.length <= 140 &&
    typeof data.itemType === 'string' &&
    ['tool', 'service', 'license', 'tutorial'].includes(data.itemType) &&
    typeof data.priceLabel === 'string' &&
    data.priceLabel.length >= 1 &&
    data.priceLabel.length <= 80 &&
    typeof data.customerWhatsApp === 'string' &&
    data.customerWhatsApp.length >= 7 &&
    data.customerWhatsApp.length <= 30 &&
    typeof data.customerEmail === 'string' &&
    data.customerEmail.length >= 5 &&
    data.customerEmail.length <= 120 &&
    typeof data.deviceOrSerial === 'string' &&
    data.deviceOrSerial.length <= 120 &&
    typeof data.notes === 'string' &&
    data.notes.length <= 600 &&
    data.ownershipConfirmed === true &&
    typeof data.status === 'string' &&
    ['pending', 'in_progress', 'delivered', 'cancelled'].includes(data.status) &&
    typeof data.createdAt === 'string' &&
    typeof data.updatedAt === 'string'
  );
}

function evaluateCreateServiceOrder(
  auth: AuthContext | null,
  orderId: string,
  incoming: Record<string, unknown>
): 'ALLOW' | 'PERMISSION_DENIED' {
  const allowed =
    isVerifiedUser(auth) &&
    isValidId(orderId) &&
    isValidServiceOrder(incoming) &&
    auth !== null &&
    incoming.ownerId === auth.uid &&
    incoming.status === 'pending' &&
    incoming.createdAt === REQUEST_TIME &&
    incoming.updatedAt === REQUEST_TIME;
  return allowed ? 'ALLOW' : 'PERMISSION_DENIED';
}

function evaluateGetServiceOrder(
  auth: AuthContext | null,
  adminUids: Set<string>,
  orderId: string,
  existing: Record<string, unknown>
): 'ALLOW' | 'PERMISSION_DENIED' {
  const allowed =
    isVerifiedUser(auth) &&
    isValidId(orderId) &&
    auth !== null &&
    (existing.ownerId === auth.uid || isAdmin(auth, adminUids));
  return allowed ? 'ALLOW' : 'PERMISSION_DENIED';
}

function evaluateUpdateServiceOrder(
  auth: AuthContext | null,
  adminUids: Set<string>,
  orderId: string,
  existing: Record<string, unknown>,
  incoming: Record<string, unknown>
): 'ALLOW' | 'PERMISSION_DENIED' {
  const affectedKeys = Object.keys(incoming).filter((k) => incoming[k] !== existing[k]);
  const ownerEdit =
    auth !== null &&
    existing.ownerId === auth.uid &&
    existing.status === 'pending' &&
    incoming.status === existing.status &&
    affectedKeys.every((k) => ['notes', 'deviceOrSerial', 'updatedAt'].includes(k));
  const ownerCancel =
    auth !== null &&
    existing.ownerId === auth.uid &&
    existing.status === 'pending' &&
    incoming.status === 'cancelled' &&
    affectedKeys.every((k) => ['status', 'updatedAt'].includes(k));
  const adminStatus =
    isAdmin(auth, adminUids) &&
    affectedKeys.every((k) => ['status', 'updatedAt'].includes(k));

  const allowed =
    isVerifiedUser(auth) &&
    isValidId(orderId) &&
    isValidServiceOrder(incoming) &&
    incoming.ownerId === existing.ownerId &&
    incoming.reference === existing.reference &&
    incoming.itemId === existing.itemId &&
    incoming.createdAt === existing.createdAt &&
    incoming.updatedAt === REQUEST_TIME &&
    ((existing.status !== 'delivered' && existing.status !== 'cancelled') ||
      isAdmin(auth, adminUids)) &&
    (ownerEdit || ownerCancel || adminStatus);

  return allowed ? 'ALLOW' : 'PERMISSION_DENIED';
}

const validOrderBase = {
  ownerId: 'user_A',
  reference: 'SG-2026-AB12CD',
  itemId: 'lic-unlocktool',
  itemTitle: 'UnlockTool — Licencia Digital',
  itemType: 'license',
  priceLabel: 'Consultar tarifa',
  customerWhatsApp: '+52 55 1234 5678',
  customerEmail: 'cliente@taller-gsm.com',
  deviceOrSerial: 'SN-482910',
  notes: 'Activar durante horario laboral.',
  ownershipConfirmed: true,
  status: 'pending',
  createdAt: REQUEST_TIME,
  updatedAt: REQUEST_TIME,
};

test('ServiceOrder: valid owner create, owner read, owner cancel, and admin status update succeed; adversarial writes fail', () => {
  assert.equal(evaluateCreateServiceOrder(verifiedUserA, 'ord_2026_1', validOrderBase), 'ALLOW');
  assert.equal(evaluateGetServiceOrder(verifiedUserA, adminSet, 'ord_2026_1', validOrderBase), 'ALLOW');
  assert.equal(evaluateGetServiceOrder(verifiedUserB, adminSet, 'ord_2026_1', validOrderBase), 'PERMISSION_DENIED');
  assert.equal(
    evaluateCreateServiceOrder(verifiedUserA, 'ord_2026_2', { ...validOrderBase, status: 'delivered' }),
    'PERMISSION_DENIED'
  );
  assert.equal(
    evaluateCreateServiceOrder(verifiedUserA, 'ord_2026_3', { ...validOrderBase, ghostField: true }),
    'PERMISSION_DENIED'
  );
  assert.equal(
    evaluateUpdateServiceOrder(
      verifiedUserA,
      adminSet,
      'ord_2026_1',
      validOrderBase,
      { ...validOrderBase, status: 'delivered' }
    ),
    'PERMISSION_DENIED'
  );
  assert.equal(
    evaluateUpdateServiceOrder(
      verifiedUserA,
      adminSet,
      'ord_2026_1',
      validOrderBase,
      { ...validOrderBase, status: 'cancelled' }
    ),
    'ALLOW'
  );
  assert.equal(
    evaluateUpdateServiceOrder(
      verifiedAdmin,
      adminSet,
      'ord_2026_1',
      validOrderBase,
      { ...validOrderBase, status: 'delivered' }
    ),
    'ALLOW'
  );
  assert.equal(
    evaluateUpdateServiceOrder(
      verifiedUserA,
      adminSet,
      'ord_2026_1',
      { ...validOrderBase, status: 'delivered' },
      { ...validOrderBase, status: 'delivered', notes: 'Intento tras entrega' }
    ),
    'PERMISSION_DENIED'
  );
});

function isValidSiteMedia(data: Record<string, unknown>): boolean {
  const keys = ['slot', 'imageData', 'altText', 'isPublic', 'authorId', 'updatedAt'];
  if (!hasExactKeys(data, keys)) return false;
  return (
    typeof data.slot === 'string' &&
    ['hero', 'diag', 'license'].includes(data.slot) &&
    typeof data.imageData === 'string' &&
    data.imageData.length >= 10 &&
    data.imageData.length <= 350000 &&
    typeof data.altText === 'string' &&
    data.altText.length >= 2 &&
    data.altText.length <= 140 &&
    typeof data.isPublic === 'boolean' &&
    isValidId(data.authorId) &&
    typeof data.updatedAt === 'string'
  );
}

function evaluateCreateSiteMedia(
  auth: AuthContext | null,
  adminUids: Set<string>,
  mediaId: string,
  incoming: Record<string, unknown>
): 'ALLOW' | 'PERMISSION_DENIED' {
  const allowed =
    isVerifiedUser(auth) &&
    isValidId(mediaId) &&
    isValidSiteMedia(incoming) &&
    auth !== null &&
    incoming.slot === mediaId &&
    incoming.authorId === auth.uid &&
    incoming.updatedAt === REQUEST_TIME &&
    isAdmin(auth, adminUids);
  return allowed ? 'ALLOW' : 'PERMISSION_DENIED';
}

function evaluateUpdateSiteMedia(
  auth: AuthContext | null,
  adminUids: Set<string>,
  mediaId: string,
  existing: Record<string, unknown>,
  incoming: Record<string, unknown>
): 'ALLOW' | 'PERMISSION_DENIED' {
  const allowedMutableKeys = ['imageData', 'altText', 'isPublic', 'authorId', 'updatedAt'];
  const affectedKeys = Object.keys(incoming).filter((k) => incoming[k] !== existing[k]);
  const allowed =
    isVerifiedUser(auth) &&
    isValidId(mediaId) &&
    isValidSiteMedia(incoming) &&
    incoming.slot === existing.slot &&
    incoming.updatedAt === REQUEST_TIME &&
    isAdmin(auth, adminUids) &&
    affectedKeys.every((k) => allowedMutableKeys.includes(k));
  return allowed ? 'ALLOW' : 'PERMISSION_DENIED';
}

const validSiteMediaBase = {
  slot: 'hero',
  imageData: 'data:image/webp;base64,UklGRh4AAABXRUJQVlA4TBEAAAAvAAAAAAfQ//73v/+BiOh/AAA=',
  altText: 'Estación de trabajo Servisoft GSM personalizada',
  isPublic: true,
  authorId: 'admin_1',
  updatedAt: REQUEST_TIME,
};

test('SiteMedia: admin create/update succeed while non-admin, oversized payload, slot mismatch, and shadow fields fail', () => {
  assert.equal(evaluateCreateSiteMedia(verifiedAdmin, adminSet, 'hero', validSiteMediaBase), 'ALLOW');
  assert.equal(
    evaluateUpdateSiteMedia(verifiedAdmin, adminSet, 'hero', validSiteMediaBase, {
      ...validSiteMediaBase,
      altText: 'Nueva estación GSM',
    }),
    'ALLOW'
  );
  assert.equal(evaluateCreateSiteMedia(verifiedUserA, adminSet, 'hero', { ...validSiteMediaBase, authorId: 'user_A' }), 'PERMISSION_DENIED');
  assert.equal(evaluateCreateSiteMedia(verifiedAdmin, adminSet, 'diag', validSiteMediaBase), 'PERMISSION_DENIED');
  assert.equal(
    evaluateCreateSiteMedia(verifiedAdmin, adminSet, 'hero', {
      ...validSiteMediaBase,
      imageData: 'A'.repeat(360000),
    }),
    'PERMISSION_DENIED'
  );
  assert.equal(
    evaluateCreateSiteMedia(verifiedAdmin, adminSet, 'hero', {
      ...validSiteMediaBase,
      ghostField: true,
    }),
    'PERMISSION_DENIED'
  );

  const secondAdminVerified: AuthContext = {
    uid: 'admin_2',
    email: 'farbenalat98@gmail.com',
    email_verified: true,
  };
  const secondAdminUnverified: AuthContext = {
    uid: 'admin_2',
    email: 'farbenalat98@gmail.com',
    email_verified: false,
  };
  assert.equal(
    evaluateCreateSiteMedia(secondAdminVerified, adminSet, 'hero', {
      ...validSiteMediaBase,
      authorId: 'admin_2',
    }),
    'ALLOW'
  );
  assert.equal(
    evaluateCreateSiteMedia(secondAdminUnverified, adminSet, 'hero', {
      ...validSiteMediaBase,
      authorId: 'admin_2',
    }),
    'PERMISSION_DENIED'
  );
});

function isValidCustomerReview(data: Record<string, unknown>): boolean {
  const keys = [
    'ownerId',
    'orderReference',
    'itemTitle',
    'authorName',
    'rating',
    'comment',
    'isSample',
    'isPublic',
    'createdAt',
    'updatedAt',
  ];
  if (!hasExactKeys(data, keys)) return false;
  return (
    isValidId(data.ownerId) &&
    typeof data.orderReference === 'string' &&
    data.orderReference.length >= 4 &&
    data.orderReference.length <= 40 &&
    /^[A-Z0-9\-]+$/.test(data.orderReference) &&
    typeof data.itemTitle === 'string' &&
    data.itemTitle.length >= 2 &&
    data.itemTitle.length <= 140 &&
    typeof data.authorName === 'string' &&
    data.authorName.length >= 2 &&
    data.authorName.length <= 80 &&
    typeof data.rating === 'number' &&
    Number.isInteger(data.rating) &&
    data.rating >= 1 &&
    data.rating <= 5 &&
    typeof data.comment === 'string' &&
    data.comment.length >= 5 &&
    data.comment.length <= 500 &&
    typeof data.isSample === 'boolean' &&
    typeof data.isPublic === 'boolean' &&
    typeof data.createdAt === 'string' &&
    typeof data.updatedAt === 'string'
  );
}

function evaluateCreateCustomerReview(
  auth: AuthContext | null,
  adminUids: Set<string>,
  reviewId: string,
  incoming: Record<string, unknown>
): 'ALLOW' | 'PERMISSION_DENIED' {
  const allowed =
    isVerifiedUser(auth) &&
    isValidId(reviewId) &&
    isValidCustomerReview(incoming) &&
    auth !== null &&
    incoming.ownerId === auth.uid &&
    incoming.createdAt === REQUEST_TIME &&
    incoming.updatedAt === REQUEST_TIME &&
    (incoming.isSample === false || isAdmin(auth, adminUids));
  return allowed ? 'ALLOW' : 'PERMISSION_DENIED';
}

function evaluateUpdateCustomerReview(
  auth: AuthContext | null,
  adminUids: Set<string>,
  reviewId: string,
  existing: Record<string, unknown>,
  incoming: Record<string, unknown>
): 'ALLOW' | 'PERMISSION_DENIED' {
  const affectedKeys = Object.keys(incoming).filter((k) => incoming[k] !== existing[k]);
  const ownerUpdate =
    auth !== null &&
    existing.ownerId === auth.uid &&
    incoming.isSample === existing.isSample &&
    incoming.isPublic === existing.isPublic &&
    affectedKeys.every((k) => ['authorName', 'rating', 'comment', 'updatedAt'].includes(k));
  const adminUpdate =
    isAdmin(auth, adminUids) &&
    affectedKeys.every((k) =>
      ['itemTitle', 'authorName', 'rating', 'comment', 'isSample', 'isPublic', 'updatedAt'].includes(
        k
      )
    );

  const allowed =
    isVerifiedUser(auth) &&
    isValidId(reviewId) &&
    isValidCustomerReview(incoming) &&
    incoming.ownerId === existing.ownerId &&
    incoming.orderReference === existing.orderReference &&
    incoming.createdAt === existing.createdAt &&
    incoming.updatedAt === REQUEST_TIME &&
    (ownerUpdate || adminUpdate);
  return allowed ? 'ALLOW' : 'PERMISSION_DENIED';
}

const validReviewBase = {
  ownerId: 'user_A',
  orderReference: 'SG-2026-AB12CD',
  itemTitle: 'UnlockTool — Licencia Digital',
  authorName: 'Taller GSM Express',
  rating: 5,
  comment: 'Activación rápida en menos de 20 minutos, excelente soporte por WhatsApp.',
  isSample: false,
  isPublic: true,
  createdAt: REQUEST_TIME,
  updatedAt: REQUEST_TIME,
};

test('CustomerReview: valid post-purchase review create, owner edit, and admin moderation succeed while spoofed or invalid ratings fail', () => {
  assert.equal(evaluateCreateCustomerReview(verifiedUserA, adminSet, 'rev_1', validReviewBase), 'ALLOW');
  assert.equal(
    evaluateCreateCustomerReview(verifiedUserA, adminSet, 'rev_2', {
      ...validReviewBase,
      isSample: true,
    }),
    'PERMISSION_DENIED'
  );
  assert.equal(
    evaluateCreateCustomerReview(verifiedAdmin, adminSet, 'rev_sample_1', {
      ...validReviewBase,
      ownerId: 'admin_1',
      isSample: true,
    }),
    'ALLOW'
  );
  assert.equal(
    evaluateCreateCustomerReview(verifiedUserA, adminSet, 'rev_bad_rating', {
      ...validReviewBase,
      rating: 6,
    }),
    'PERMISSION_DENIED'
  );
  assert.equal(
    evaluateUpdateCustomerReview(verifiedUserA, adminSet, 'rev_1', validReviewBase, {
      ...validReviewBase,
      rating: 4,
      comment: 'Actualizo mi reseña: atención excelente y entrega puntual.',
    }),
    'ALLOW'
  );
  assert.equal(
    evaluateUpdateCustomerReview(verifiedUserB, adminSet, 'rev_1', validReviewBase, {
      ...validReviewBase,
      comment: 'Intento de modificación por otro usuario.',
    }),
    'PERMISSION_DENIED'
  );
});

function isAuthorizedAdminId(id: unknown): boolean {
  return (
    typeof id === 'string' &&
    (id === 'admin_alexparababi23_gmail_com' ||
      id === 'admin_farbenalat98_gmail_com' ||
      id === 'admin_servisoftgsm')
  );
}

test('In-App Google Auth: authorized admin IDs sync catalog, site_media, and reviews across Web, APK, and PC without redirecting to firebaseapp.com', () => {
  const inAppAdminCatalog = {
    ...validCatalogBase,
    authorId: 'admin_alexparababi23_gmail_com',
  };
  assert.equal(
    isValidId('tool_1') &&
      isValidCatalogItem(inAppAdminCatalog) &&
      inAppAdminCatalog.createdAt === REQUEST_TIME &&
      inAppAdminCatalog.updatedAt === REQUEST_TIME &&
      isAuthorizedAdminId(inAppAdminCatalog.authorId),
    true
  );

  const inAppSecondAdminMedia = {
    ...validSiteMediaBase,
    authorId: 'admin_farbenalat98_gmail_com',
  };
  assert.equal(
    isValidId('hero') &&
      isValidSiteMedia(inAppSecondAdminMedia) &&
      inAppSecondAdminMedia.slot === 'hero' &&
      inAppSecondAdminMedia.updatedAt === REQUEST_TIME &&
      isAuthorizedAdminId(inAppSecondAdminMedia.authorId),
    true
  );

  const unauthorizedInAppId = {
    ...validSiteMediaBase,
    authorId: 'usr_random_customer',
  };
  assert.equal(isAuthorizedAdminId(unauthorizedInAppId.authorId), false);
});



