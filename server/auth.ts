import crypto from 'node:crypto';
import type { Request, Response, NextFunction } from 'express';
import {
  ConfigurationError,
  getSupabaseAdminClient,
  isProductionRuntime,
  isSupabaseConfigured,
} from './config.ts';

export interface AdminCredentialRecord {
  adminEmail: string;
  passwordSalt: string;
  passwordHash: string;
  createdAt: string;
}

export interface TokenPayload {
  sub: string;
  role: 'admin';
  jti: string;
  iat: number;
  exp: number;
}

// Ephemeral fallback ONLY for local development when SESSION_SECRET is omitted.
// In production / serverless, SESSION_SECRET is strictly required so tokens validate across instances.
const DEV_FALLBACK_SECRET = crypto.randomBytes(32).toString('hex');
const TOKEN_TTL_MS = 1000 * 60 * 60 * 12; // 12 hours
const devRevokedTokenIds = new Set<string>();

interface RateLimitBucket {
  count: number;
  resetAt: number;
}

const rateBuckets = new Map<string, RateLimitBucket>();

export function isSessionSecretConfigured(): boolean {
  const configured = process.env.SESSION_SECRET?.trim();
  return Boolean(configured && configured.length >= 16);
}

function getSessionSecret(): string {
  const configured = process.env.SESSION_SECRET?.trim();
  if (configured && configured.length >= 16) {
    return configured;
  }
  if (isProductionRuntime()) {
    throw new ConfigurationError(
      'Production горимд SESSION_SECRET (дор хаяж 16 тэмдэгт) орчны хувьсагч шаардлагатай.',
      'SESSION_SECRET_MISSING'
    );
  }
  return DEV_FALLBACK_SECRET;
}

export function hashPasswordWithSalt(password: string, salt?: string): { salt: string; hash: string } {
  const usedSalt = salt ?? crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, usedSalt, 64).toString('hex');
  return { salt: usedSalt, hash: derived };
}

export function verifyPasswordScrypt(password: string, salt: string, expectedHashHex: string): boolean {
  const derived = crypto.scryptSync(password, salt, 64);
  const expectedBuf = Buffer.from(expectedHashHex, 'hex');
  if (derived.length !== expectedBuf.length) {
    return false;
  }
  return crypto.timingSafeEqual(derived, expectedBuf);
}

export function verifyTimingSafeString(input: string, expected: string): boolean {
  const inputDigest = crypto.createHash('sha256').update(input).digest();
  const expectedDigest = crypto.createHash('sha256').update(expected).digest();
  return crypto.timingSafeEqual(inputDigest, expectedDigest);
}

export function signAdminToken(adminEmail: string): string {
  const secret = getSessionSecret();
  const now = Date.now();
  const payload: TokenPayload = {
    sub: adminEmail,
    role: 'admin',
    jti: crypto.randomUUID(),
    iat: now,
    exp: now + TOKEN_TTL_MS,
  };
  const encodedPayload = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const signature = crypto
    .createHmac('sha256', secret)
    .update(encodedPayload)
    .digest('base64url');
  return `${encodedPayload}.${signature}`;
}

export function verifyTokenStateless(token: string): TokenPayload | null {
  try {
    const secret = getSessionSecret();
    const parts = token.split('.');
    if (parts.length !== 2) return null;
    const [encodedPayload, providedSignature] = parts;
    const expectedSignature = crypto
      .createHmac('sha256', secret)
      .update(encodedPayload)
      .digest('base64url');

    const providedBuf = Buffer.from(providedSignature);
    const expectedBuf = Buffer.from(expectedSignature);
    if (providedBuf.length !== expectedBuf.length) return null;
    if (!crypto.timingSafeEqual(providedBuf, expectedBuf)) return null;

    const decoded = JSON.parse(
      Buffer.from(encodedPayload, 'base64url').toString('utf8')
    ) as TokenPayload;

    if (
      decoded.role !== 'admin' ||
      typeof decoded.sub !== 'string' ||
      typeof decoded.jti !== 'string' ||
      typeof decoded.exp !== 'number' ||
      Date.now() > decoded.exp
    ) {
      return null;
    }

    return decoded;
  } catch (err) {
    if (err instanceof ConfigurationError) {
      throw err;
    }
    return null;
  }
}

export async function verifyAdminTokenAsync(token: string): Promise<TokenPayload | null> {
  const decoded = verifyTokenStateless(token);
  if (!decoded) return null;

  if (isSupabaseConfigured()) {
    try {
      const supabase = getSupabaseAdminClient();
      const { data, error } = await supabase
        .from('revoked_admin_tokens')
        .select('jti')
        .eq('jti', decoded.jti)
        .maybeSingle();

      if (!error && data) {
        return null;
      }
    } catch {
      // If revoked_admin_tokens table hasn't been migrated yet, rely on stateless signature + expiry
    }
    return decoded;
  }

  if (devRevokedTokenIds.has(decoded.jti)) {
    return null;
  }
  return decoded;
}

export async function revokeAdminToken(token: string): Promise<void> {
  let parsed: TokenPayload | null = null;
  try {
    parsed = verifyTokenStateless(token);
  } catch {
    return;
  }
  if (!parsed?.jti) return;

  if (isSupabaseConfigured()) {
    try {
      const supabase = getSupabaseAdminClient();
      await supabase
        .from('revoked_admin_tokens')
        .upsert(
          {
            jti: parsed.jti,
            expires_at: new Date(parsed.exp).toISOString(),
          },
          { onConflict: 'jti' }
        );
      // Best-effort cleanup of expired revocations
      await supabase
        .from('revoked_admin_tokens')
        .delete()
        .lt('expires_at', new Date().toISOString());
    } catch {
      // Non-fatal if table is not created yet
    }
    return;
  }

  devRevokedTokenIds.add(parsed.jti);
}

export function extractBearerToken(req: Request): string | null {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) {
    return null;
  }
  const token = header.slice('Bearer '.length).trim();
  return token || null;
}

export function checkRateLimit(
  key: string,
  maxAttempts: number,
  windowMs: number
): { allowed: boolean; retryAfterSec: number } {
  const now = Date.now();
  const existing = rateBuckets.get(key);
  if (!existing || now > existing.resetAt) {
    rateBuckets.set(key, { count: 1, resetAt: now + windowMs });
    return { allowed: true, retryAfterSec: 0 };
  }
  if (existing.count >= maxAttempts) {
    return {
      allowed: false,
      retryAfterSec: Math.max(1, Math.ceil((existing.resetAt - now) / 1000)),
    };
  }
  existing.count += 1;
  return { allowed: true, retryAfterSec: 0 };
}

export interface AuthenticatedRequest extends Request {
  adminUser?: TokenPayload;
}

export async function requireAdminAuth(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const token = extractBearerToken(req);
    if (!token) {
      res.status(401).json({ error: 'Баталгаажуулалт шаардлагатай.' });
      return;
    }
    const verified = await verifyAdminTokenAsync(token);
    if (!verified) {
      res.status(401).json({ error: 'Нэвтрэх хугацаа дууссан эсвэл эрх хүчингүй байна.' });
      return;
    }
    req.adminUser = verified;
    next();
  } catch (err) {
    if (err instanceof ConfigurationError) {
      res.status(err.statusCode).json({ error: err.message, code: err.code });
      return;
    }
    res.status(500).json({ error: 'Баталгаажуулалт шалгах үед серверийн алдаа гарлаа.' });
  }
}
