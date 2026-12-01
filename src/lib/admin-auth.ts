import crypto from 'node:crypto';
import { adminAuth } from './firebase-admin.ts';

const ADMIN_NAME = 'nawaf';
const ADMIN_EMAIL = 's3904844@mkhb.moe.gov.sa';
const OWNER_FALLBACK_EMAIL = 'fatiny1402@gmail.com';

declare global {
  var _nawafStoreSessionSecret: string | undefined;
}

function getSessionSecret(): string {
  const envSecret = process.env.SESSION_SECRET;
  if (envSecret && envSecret.length >= 16) {
    return envSecret;
  }
  if (!global._nawafStoreSessionSecret) {
    global._nawafStoreSessionSecret = crypto.randomBytes(32).toString('hex');
  }
  return global._nawafStoreSessionSecret;
}

export function isNawafAdminIdentity(name: string, email: string): boolean {
  return (
    name.trim().toLowerCase() === ADMIN_NAME &&
    email.trim().toLowerCase() === ADMIN_EMAIL
  );
}

export function isAllowedAdminEmail(email?: string | null): boolean {
  if (!email) return false;
  const normalized = email.trim().toLowerCase();
  return normalized === ADMIN_EMAIL || normalized === OWNER_FALLBACK_EMAIL;
}

interface AdminTokenPayload {
  name: string;
  email: string;
  role: 'admin';
  exp: number;
}

export function signAdminToken(name: string, email: string): string {
  const payload: AdminTokenPayload = {
    name: name.trim(),
    email: email.trim().toLowerCase(),
    role: 'admin',
    exp: Date.now() + 12 * 60 * 60 * 1000,
  };
  const encodedPayload = Buffer.from(JSON.stringify(payload), 'utf8').toString(
    'base64url'
  );
  const signature = crypto
    .createHmac('sha256', getSessionSecret())
    .update(encodedPayload)
    .digest('base64url');
  return `${encodedPayload}.${signature}`;
}

export function verifySignedAdminToken(token: string): AdminTokenPayload | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [encodedPayload, providedSig] = parts;
  if (!encodedPayload || !providedSig) return null;

  const expectedSig = crypto
    .createHmac('sha256', getSessionSecret())
    .update(encodedPayload)
    .digest('base64url');

  const providedBuf = Buffer.from(providedSig, 'utf8');
  const expectedBuf = Buffer.from(expectedSig, 'utf8');
  if (
    providedBuf.length !== expectedBuf.length ||
    !crypto.timingSafeEqual(providedBuf, expectedBuf)
  ) {
    return null;
  }

  try {
    const parsed = JSON.parse(
      Buffer.from(encodedPayload, 'base64url').toString('utf8')
    ) as AdminTokenPayload;
    if (
      parsed.role !== 'admin' ||
      typeof parsed.exp !== 'number' ||
      parsed.exp < Date.now()
    ) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export interface VerifiedAdminSession {
  name: string;
  email: string;
  method: 'identity_token' | 'firebase_id_token';
}

export async function verifyAdminRequest(
  request: Request
): Promise<VerifiedAdminSession | null> {
  const authHeader = request.headers.get('authorization');
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return null;
  }
  const token = authHeader.slice('Bearer '.length).trim();
  if (!token) return null;

  const hmacSession = verifySignedAdminToken(token);
  if (hmacSession) {
    return {
      name: hmacSession.name,
      email: hmacSession.email,
      method: 'identity_token',
    };
  }

  try {
    const decoded = await adminAuth.verifyIdToken(token);
    if (isAllowedAdminEmail(decoded.email)) {
      return {
        name: decoded.name || 'Admin',
        email: decoded.email || OWNER_FALLBACK_EMAIL,
        method: 'firebase_id_token',
      };
    }
  } catch {
    // Invalid Firebase token
  }

  return null;
}
