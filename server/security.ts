import crypto from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';

const SESSION_COOKIE_NAME = 'shopsense_sid';

const runtimeSecret =
  process.env.SESSION_SECRET?.trim() || crypto.randomBytes(32).toString('hex');

function signValue(value: string): string {
  return crypto.createHmac('sha256', runtimeSecret).update(value).digest('base64url');
}

export function createSignedSessionToken(sessionId: string): string {
  return `${sessionId}.${signValue(sessionId)}`;
}

export function verifySignedSessionToken(token: string | undefined): string | undefined {
  if (!token) return undefined;
  const dotIdx = token.lastIndexOf('.');
  if (dotIdx <= 0) return undefined;
  const sessionId = token.slice(0, dotIdx);
  const sig = token.slice(dotIdx + 1);
  if (!/^[a-zA-Z0-9_-]{12,64}$/.test(sessionId)) return undefined;

  const expected = signValue(sessionId);
  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expected);
  if (sigBuf.length !== expBuf.length) return undefined;
  if (!crypto.timingSafeEqual(sigBuf, expBuf)) return undefined;
  return sessionId;
}

export function parseCookies(cookieHeader: string | undefined): Record<string, string> {
  const out: Record<string, string> = {};
  if (!cookieHeader) return out;
  for (const part of cookieHeader.split(';')) {
    const eq = part.indexOf('=');
    if (eq <= 0) continue;
    const key = part.slice(0, eq).trim();
    const val = part.slice(eq + 1).trim();
    try {
      out[key] = decodeURIComponent(val);
    } catch {
      out[key] = val;
    }
  }
  return out;
}

export function resolveOrIssueSessionId(req: Request, res: Response): string {
  const cookies = parseCookies(req.headers.cookie);
  const verifiedFromCookie = verifySignedSessionToken(cookies[SESSION_COOKIE_NAME]);
  if (verifiedFromCookie) {
    return verifiedFromCookie;
  }

  // Always mint a fresh server-side CSPRNG session ID — never trust unsigned client headers
  const sid = `ss-${crypto.randomBytes(16).toString('base64url')}`;
  const signed = createSignedSessionToken(sid);
  const secureFlag = process.env.NODE_ENV === 'production' ? '; Secure' : '';
  res.setHeader(
    'Set-Cookie',
    `${SESSION_COOKIE_NAME}=${encodeURIComponent(signed)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=2592000${secureFlag}`
  );
  return sid;
}

export function hashPin(pin: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(pin, salt, 32).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPin(pin: string, storedHash: string): boolean {
  const [salt, expectedHex] = storedHash.split(':');
  if (!salt || !expectedHex) return false;
  const derived = crypto.scryptSync(pin, salt, 32);
  const expected = Buffer.from(expectedHex, 'hex');
  if (derived.length !== expected.length) return false;
  return crypto.timingSafeEqual(derived, expected);
}

const DANGEROUS_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

function containsUnsafeKey(value: unknown, depth = 0): boolean {
  if (depth > 8 || value === null || typeof value !== 'object') return false;
  if (Array.isArray(value)) {
    return value.some((item) => containsUnsafeKey(item, depth + 1));
  }
  for (const key of Object.keys(value)) {
    if (DANGEROUS_KEYS.has(key)) return true;
    if (containsUnsafeKey((value as Record<string, unknown>)[key], depth + 1)) {
      return true;
    }
  }
  return false;
}

export function rejectUnsafePayloadKeys(
  req: Request,
  res: Response,
  next: NextFunction
): void {
  if (req.body && containsUnsafeKey(req.body)) {
    res.status(400).json({ error: 'Unsafe property keys rejected.' });
    return;
  }
  next();
}
