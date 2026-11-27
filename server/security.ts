import crypto from 'node:crypto';
import path from 'node:path';

const IN_MEMORY_SESSION_SECRET = crypto.randomBytes(32);

function getSigningSecret(): Buffer {
  const envSecret = process.env.SESSION_SECRET?.trim();
  if (envSecret && envSecret.length >= 16) {
    return Buffer.from(envSecret, 'utf8');
  }
  return IN_MEMORY_SESSION_SECRET;
}

export interface StoredAdminCredential {
  saltHex: string;
  hashHex: string;
  createdAt: string;
}

export function hashPasscode(passcode: string): StoredAdminCredential {
  const salt = crypto.randomBytes(16);
  const derived = crypto.scryptSync(passcode, salt, 64);
  return {
    saltHex: salt.toString('hex'),
    hashHex: derived.toString('hex'),
    createdAt: new Date().toISOString(),
  };
}

export function verifyPasscodeHash(passcode: string, stored: StoredAdminCredential): boolean {
  try {
    const salt = Buffer.from(stored.saltHex, 'hex');
    const expected = Buffer.from(stored.hashHex, 'hex');
    const actual = crypto.scryptSync(passcode, salt, 64);
    if (actual.length !== expected.length) return false;
    return crypto.timingSafeEqual(actual, expected);
  } catch {
    return false;
  }
}

export function verifyEnvPasscode(input: string, envPasscode: string): boolean {
  const a = crypto.createHash('sha256').update(input).digest();
  const b = crypto.createHash('sha256').update(envPasscode).digest();
  return crypto.timingSafeEqual(a, b);
}

export interface SessionPayload {
  role: 'admin';
  iat: number;
  exp: number;
  jti: string;
}

export function createSessionToken(ttlMs = 12 * 60 * 60 * 1000): string {
  const now = Date.now();
  const payload: SessionPayload = {
    role: 'admin',
    iat: now,
    exp: now + ttlMs,
    jti: crypto.randomBytes(12).toString('hex'),
  };
  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto
    .createHmac('sha256', getSigningSecret())
    .update(encoded)
    .digest('base64url');
  return `${encoded}.${sig}`;
}

export function verifySessionToken(token: string | undefined): SessionPayload | null {
  if (!token) return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;
  if (!encoded || !sig) return null;

  const expectedSig = crypto
    .createHmac('sha256', getSigningSecret())
    .update(encoded)
    .digest('base64url');

  const sigBuf = Buffer.from(sig, 'utf8');
  const expectedBuf = Buffer.from(expectedSig, 'utf8');
  if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
    return null;
  }

  try {
    const parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as SessionPayload;
    if (parsed.role !== 'admin' || typeof parsed.exp !== 'number' || parsed.exp <= Date.now()) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function signDownloadToken(token: string, appId: string): string {
  return crypto
    .createHmac('sha256', getSigningSecret())
    .update(`${token}:${appId}`)
    .digest('hex');
}

export function verifyDownloadSignature(token: string, appId: string, providedSig: string): boolean {
  if (!providedSig || typeof providedSig !== 'string') return false;
  const expected = signDownloadToken(token, appId);
  const a = Buffer.from(expected, 'utf8');
  const b = Buffer.from(providedSig, 'utf8');
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

export function resolveInsideBase(baseDir: string, untrustedName: string): string | null {
  const resolvedBase = path.resolve(baseDir);
  const sanitized = path.basename(untrustedName);
  if (!sanitized || sanitized === '.' || sanitized === '..') return null;
  const target = path.resolve(resolvedBase, sanitized);
  if (!target.startsWith(resolvedBase + path.sep)) {
    return null;
  }
  return target;
}
