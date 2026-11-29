import type { NextFunction, Request, Response } from 'express';

interface RateLimitOptions {
  windowMs: number;
  max: number;
  prefix: string;
}

interface Bucket {
  timestamps: number[];
}

/**
 * Extracts client IP safely. Uses the rightmost hop in X-Forwarded-For
 * appended by reverse proxies (e.g., Cloud Run / Cloudflare) to prevent spoofing.
 */
export function getSafeClientIp(req: Request): string {
  const xff = req.headers['x-forwarded-for'];
  if (typeof xff === 'string' && xff.trim()) {
    const parts = xff
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    if (parts.length > 0) {
      return parts[parts.length - 1];
    }
  }
  return req.ip || req.socket.remoteAddress || 'local';
}

export function createRateLimiter(options: RateLimitOptions) {
  const buckets = new Map<string, Bucket>();

  const cleanup = setInterval(() => {
    const cutoff = Date.now() - options.windowMs;
    for (const [key, bucket] of buckets.entries()) {
      bucket.timestamps = bucket.timestamps.filter((t) => t > cutoff);
      if (bucket.timestamps.length === 0) {
        buckets.delete(key);
      }
    }
  }, Math.max(options.windowMs, 30_000));
  cleanup.unref();

  return (req: Request, res: Response, next: NextFunction): void => {
    const ip = getSafeClientIp(req);
    const key = `${options.prefix}:${ip}`;
    const now = Date.now();
    const cutoff = now - options.windowMs;

    if (buckets.size >= 2048 && !buckets.has(key)) {
      for (const [k, b] of buckets.entries()) {
        b.timestamps = b.timestamps.filter((t) => t > cutoff);
        if (b.timestamps.length === 0) buckets.delete(k);
      }
    }

    const bucket = buckets.get(key) ?? { timestamps: [] };
    bucket.timestamps = bucket.timestamps.filter((t) => t > cutoff);

    if (bucket.timestamps.length >= options.max) {
      const oldest = bucket.timestamps[0] ?? now;
      const retryAfterSec = Math.max(1, Math.ceil((oldest + options.windowMs - now) / 1000));
      res.setHeader('Retry-After', String(retryAfterSec));
      res.status(429).json({
        error: `Too many requests. Please wait ${retryAfterSec}s before trying again.`,
      });
      return;
    }

    bucket.timestamps.push(now);
    buckets.set(key, bucket);
    next();
  };
}
