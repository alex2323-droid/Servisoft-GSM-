import { CatalogItemType } from './catalogLogic';

export type ServiceOrderStatus = 'pending' | 'in_progress' | 'delivered' | 'cancelled';

export type ServiceRequestStatus = 'pending' | 'reviewed' | 'completed';

export interface ServiceOrderInput {
  itemId: string;
  itemTitle: string;
  itemType: CatalogItemType;
  priceLabel: string;
  customerWhatsApp: string;
  customerEmail: string;
  deviceOrSerial?: string;
  notes?: string;
  ownershipConfirmed: boolean;
}

export interface ServiceOrderRecord {
  id: string;
  reference: string;
  itemId: string;
  itemTitle: string;
  itemType: CatalogItemType;
  priceLabel: string;
  customerWhatsApp: string;
  customerEmail: string;
  deviceOrSerial: string;
  notes: string;
  accountUsername: string;
  ownershipConfirmed: boolean;
  status: ServiceOrderStatus;
  createdAt: string;
  updatedAt: string;
}

export interface FirestoreUserOrder {
  id: string;
  source: 'service_orders' | 'service_requests' | 'server_orders';
  ownerId: string;
  reference: string;
  itemId: string;
  itemTitle: string;
  itemType: CatalogItemType | 'request';
  priceLabel: string;
  customerWhatsApp: string;
  customerEmail: string;
  deviceOrSerial: string;
  notes: string;
  status: ServiceOrderStatus | ServiceRequestStatus;
  createdAtMs: number;
  updatedAtMs: number;
}

const VALID_ITEM_TYPES: CatalogItemType[] = ['tool', 'service', 'license', 'tutorial'];
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export function normalizeWhatsAppDigits(raw: string): string {
  return raw.replace(/\D/g, '');
}

export function sanitizeFirestoreId(raw: string, fallbackPrefix = 'item'): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9_\-]/g, '_').slice(0, 120);
  return cleaned.length > 0 ? cleaned : `${fallbackPrefix}_${Date.now().toString(36)}`;
}

export function generateOrderReference(year = new Date().getFullYear()): string {
  const code = Math.random().toString(36).slice(2, 8).toUpperCase().replace(/[^A-Z0-9]/g, 'X');
  const padded = (code + '000000').slice(0, 6);
  return `SG-${year}-${padded}`;
}

export function buildFirestoreServiceOrderPayload(
  ownerId: string,
  reference: string,
  sanitized: ServiceOrderInput
) {
  const safeRef = reference
    .toUpperCase()
    .replace(/[^A-Z0-9\-]/g, '')
    .slice(0, 40);
  return {
    ownerId: sanitizeFirestoreId(ownerId, 'usr'),
    reference: safeRef.length >= 4 ? safeRef : generateOrderReference(),
    itemId: sanitizeFirestoreId(sanitized.itemId, 'srv'),
    itemTitle: sanitized.itemTitle.trim().slice(0, 140),
    itemType: VALID_ITEM_TYPES.includes(sanitized.itemType) ? sanitized.itemType : 'service',
    priceLabel: (sanitized.priceLabel.trim() || 'Consultar tarifa').slice(0, 80),
    customerWhatsApp: sanitized.customerWhatsApp.trim().slice(0, 30),
    customerEmail: sanitized.customerEmail.trim().slice(0, 120),
    deviceOrSerial: (sanitized.deviceOrSerial || '').trim().slice(0, 120),
    notes: (sanitized.notes || '').trim().slice(0, 600),
    ownershipConfirmed: true as const,
    status: 'pending' as const,
  };
}

export function getOrderStatusMeta(status: ServiceOrderStatus | ServiceRequestStatus): {
  label: string;
  toneClass: string;
} {
  switch (status) {
    case 'delivered':
    case 'completed':
      return { label: 'Entregado', toneClass: 'text-emerald-400' };
    case 'in_progress':
    case 'reviewed':
      return { label: 'En proceso', toneClass: 'text-amber-400' };
    case 'cancelled':
      return { label: 'Cancelado', toneClass: 'text-red-400' };
    case 'pending':
    default:
      return { label: 'Pendiente', toneClass: 'text-[#9BA7FF]' };
  }
}

export function getOrderTypeLabel(itemType: CatalogItemType | 'request'): string {
  switch (itemType) {
    case 'license':
      return 'Licencia / Créditos';
    case 'tool':
      return 'Herramienta GSM';
    case 'tutorial':
      return 'Guía técnica';
    case 'request':
      return 'Consulta técnica';
    case 'service':
    default:
      return 'Servicio técnico';
  }
}

export function validateServiceOrderInput(input: Partial<ServiceOrderInput>): {
  valid: boolean;
  errors: Record<string, string>;
  sanitized?: ServiceOrderInput;
} {
  const errors: Record<string, string> = {};

  const itemId = typeof input.itemId === 'string' ? input.itemId.trim().slice(0, 120) : '';
  const itemTitle = typeof input.itemTitle === 'string' ? input.itemTitle.trim().slice(0, 140) : '';
  const itemType = input.itemType;
  const priceLabel =
    typeof input.priceLabel === 'string' && input.priceLabel.trim()
      ? input.priceLabel.trim().slice(0, 80)
      : 'Consultar tarifa';

  if (!itemId || !itemTitle || !itemType || !VALID_ITEM_TYPES.includes(itemType)) {
    errors.item = 'Selecciona un servicio, herramienta o licencia válida.';
  }

  const customerWhatsApp =
    typeof input.customerWhatsApp === 'string' ? input.customerWhatsApp.trim().slice(0, 30) : '';
  const waDigits = normalizeWhatsAppDigits(customerWhatsApp);
  if (!customerWhatsApp) {
    errors.customerWhatsApp = 'Ingresa tu número de WhatsApp para recibir la entrega y seguimiento.';
  } else if (waDigits.length < 7 || waDigits.length > 18) {
    errors.customerWhatsApp =
      'Ingresa un número de WhatsApp válido con código de país (entre 7 y 18 dígitos).';
  }

  const customerEmail =
    typeof input.customerEmail === 'string' ? input.customerEmail.trim().slice(0, 120) : '';
  if (!customerEmail) {
    errors.customerEmail = 'Ingresa tu correo electrónico donde se enviará tu licencia o servicio.';
  } else if (!EMAIL_REGEX.test(customerEmail)) {
    errors.customerEmail = 'Ingresa un correo electrónico válido.';
  }

  const deviceOrSerial =
    typeof input.deviceOrSerial === 'string' ? input.deviceOrSerial.trim().slice(0, 120) : '';
  const notes = typeof input.notes === 'string' ? input.notes.trim().slice(0, 600) : '';

  if (input.ownershipConfirmed !== true) {
    errors.ownershipConfirmed =
      'Debes confirmar la titularidad o autorización legítima sobre el dispositivo o cuenta.';
  }

  if (Object.keys(errors).length > 0) {
    return { valid: false, errors };
  }

  return {
    valid: true,
    errors: {},
    sanitized: {
      itemId,
      itemTitle,
      itemType: itemType as CatalogItemType,
      priceLabel,
      customerWhatsApp,
      customerEmail,
      deviceOrSerial,
      notes,
      ownershipConfirmed: true,
    },
  };
}
