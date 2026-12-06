import { CatalogItemType } from './catalogLogic';

export type ServiceOrderStatus = 'pending' | 'delivered';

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

const VALID_ITEM_TYPES: CatalogItemType[] = ['tool', 'service', 'license', 'tutorial'];
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export function normalizeWhatsAppDigits(raw: string): string {
  return raw.replace(/\D/g, '');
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
