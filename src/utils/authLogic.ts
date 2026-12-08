import crypto from 'crypto';

export const ADMIN_USERNAME = 'ServisoftGSM';
export const ADMIN_EMAILS = ['alexparababi23@gmail.com', 'farbenalat98@gmail.com'] as const;
export const USERNAME_REGEX = /^[a-zA-Z0-9_.\-@]{3,80}$/;
export const MIN_PASSWORD_LENGTH = 4;
export const MAX_PASSWORD_LENGTH = 128;

export type UserRole = 'admin' | 'user';

export interface PublicUserAccount {
  id: string;
  username: string;
  role: UserRole;
  createdAt: string;
}

export interface AuthValidationResult {
  valid: boolean;
  error?: string;
}

export function normalizeUsername(username: string): string {
  return username.trim().toLowerCase();
}

export function isAdminUsername(username: string): boolean {
  const norm = normalizeUsername(username);
  if (norm === normalizeUsername(ADMIN_USERNAME)) {
    return true;
  }
  return (ADMIN_EMAILS as readonly string[]).includes(norm);
}

export function getDeterministicUserId(username: string): string {
  const norm = normalizeUsername(username);
  if (norm === 'alexparababi23@gmail.com') {
    return 'admin_alexparababi23_gmail_com';
  }
  if (norm === 'farbenalat98@gmail.com') {
    return 'admin_farbenalat98_gmail_com';
  }
  if (norm === normalizeUsername(ADMIN_USERNAME)) {
    return 'admin_servisoftgsm';
  }
  const clean = norm
    .replace(/[^a-z0-9]/g, '_')
    .replace(/_+/g, '_')
    .replace(/^_|_$/g, '');
  return `usr_${clean.slice(0, 80) || 'user'}`;
}


export function validateUsername(username: string): AuthValidationResult {
  const trimmed = username.trim();
  if (!trimmed) {
    return { valid: false, error: 'Ingresa un nombre de usuario o correo.' };
  }
  if (trimmed.length < 3 || trimmed.length > 80) {
    return { valid: false, error: 'El usuario o correo debe tener entre 3 y 80 caracteres.' };
  }
  if (!USERNAME_REGEX.test(trimmed)) {
    return {
      valid: false,
      error: 'El usuario o correo solo puede contener letras, números, @, puntos, guiones o guion bajo.',
    };
  }
  return { valid: true };
}

export function validatePassword(password: string): AuthValidationResult {
  if (typeof password !== 'string' || password.length < MIN_PASSWORD_LENGTH) {
    return {
      valid: false,
      error: `La contraseña debe tener al menos ${MIN_PASSWORD_LENGTH} caracteres.`,
    };
  }
  if (password.length > MAX_PASSWORD_LENGTH) {
    return {
      valid: false,
      error: `La contraseña no puede superar los ${MAX_PASSWORD_LENGTH} caracteres.`,
    };
  }
  return { valid: true };
}

export function hashPassword(password: string): { salt: string; hash: string } {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(password, salt, 64).toString('hex');
  return { salt, hash };
}

export async function hashPasswordAsync(
  password: string
): Promise<{ salt: string; hash: string }> {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = await new Promise<Buffer>((resolve, reject) => {
    crypto.scrypt(password, salt, 64, (err, key) => {
      if (err) reject(err);
      else resolve(key);
    });
  });
  return { salt, hash: derived.toString('hex') };
}

export function verifyPassword(password: string, salt: string, expectedHash: string): boolean {
  try {
    const derived = crypto.scryptSync(password, salt, 64);
    const expectedBuf = Buffer.from(expectedHash, 'hex');
    if (derived.length !== expectedBuf.length) return false;
    return crypto.timingSafeEqual(derived, expectedBuf);
  } catch {
    return false;
  }
}

export async function verifyPasswordAsync(
  password: string,
  salt: string,
  expectedHash: string
): Promise<boolean> {
  try {
    const derived = await new Promise<Buffer>((resolve, reject) => {
      crypto.scrypt(password, salt, 64, (err, key) => {
        if (err) reject(err);
        else resolve(key);
      });
    });
    const expectedBuf = Buffer.from(expectedHash, 'hex');
    if (derived.length !== expectedBuf.length) return false;
    return crypto.timingSafeEqual(derived, expectedBuf);
  } catch {
    return false;
  }
}

export interface SessionTokenPayload {
  sub: string;
  username: string;
  role: UserRole;
  exp: number;
}

export function signSessionToken(
  payload: Omit<SessionTokenPayload, 'exp'>,
  secret: string,
  ttlSeconds = 60 * 60 * 12
): string {
  const fullPayload: SessionTokenPayload = {
    ...payload,
    exp: Math.floor(Date.now() / 1000) + ttlSeconds,
  };
  const encodedPayload = Buffer.from(JSON.stringify(fullPayload), 'utf-8').toString('base64url');
  const signature = crypto
    .createHmac('sha256', secret)
    .update(encodedPayload)
    .digest('base64url');
  return `${encodedPayload}.${signature}`;
}

export function verifySessionToken(
  token: string,
  secret: string
): SessionTokenPayload | null {
  if (!token || typeof token !== 'string') return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [encodedPayload, signature] = parts;
  if (!encodedPayload || !signature) return null;

  const expectedSig = crypto
    .createHmac('sha256', secret)
    .update(encodedPayload)
    .digest('base64url');

  const sigBuf = Buffer.from(signature);
  const expectedBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
    return null;
  }

  try {
    const decoded = JSON.parse(
      Buffer.from(encodedPayload, 'base64url').toString('utf-8')
    ) as SessionTokenPayload;
    if (!decoded || typeof decoded.exp !== 'number') return null;
    if (decoded.exp < Math.floor(Date.now() / 1000)) return null;
    if (decoded.role !== 'admin' && decoded.role !== 'user') return null;
    if (typeof decoded.username !== 'string' || typeof decoded.sub !== 'string') return null;
    return decoded;
  } catch {
    return null;
  }
}
