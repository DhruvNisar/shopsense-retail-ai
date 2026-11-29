import fs from 'node:fs';
import path from 'node:path';
import cors from 'cors';
import express, { type NextFunction, type Request, type Response } from 'express';
import helmet from 'helmet';
import { isGeminiConfigured } from './gemini.js';
import { createRateLimiter } from './rateLimit.js';
import { createAiRouter } from './routes/aiRoutes.js';
import { createAuthRouter } from './routes/authRoutes.js';
import { createInventoryRouter } from './routes/inventoryRoutes.js';
import { rejectUnsafePayloadKeys } from './security.js';
import { getPersistenceMode, initStorage } from './storage.js';

function buildCorsOrigins(): string[] | boolean {
  const configured = process.env.ALLOWED_ORIGIN?.trim();
  if (configured) {
    return configured
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
  }
  return process.env.NODE_ENV === 'production'
    ? false
    : ['http://localhost:5173', 'http://127.0.0.1:5173', 'http://localhost:8080'];
}

/**
 * Configures and returns the Express application with security headers, rate limiting,
 * modular API routers, static client hosting, and hardened error serialization.
 */
export function createApp() {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1);

  app.use(
    helmet({
      contentSecurityPolicy: {
        directives: {
          defaultSrc: ["'self'"],
          scriptSrc: ["'self'"],
          styleSrc: ["'self'", 'https://fonts.googleapis.com'],
          fontSrc: ["'self'", 'https://fonts.gstatic.com', 'data:'],
          imgSrc: ["'self'", 'data:', 'blob:'],
          connectSrc: ["'self'"],
          objectSrc: ["'none'"],
          baseUri: ["'self'"],
          frameAncestors: ["'none'"],
        },
      },
      referrerPolicy: { policy: 'strict-origin-when-cross-origin' },
      crossOriginEmbedderPolicy: false,
    })
  );

  app.use((_req: Request, res: Response, next: NextFunction) => {
    res.setHeader(
      'Permissions-Policy',
      'accelerometer=(), camera=(), geolocation=(), gyroscope=(), magnetometer=(), microphone=(), payment=(), usb=()'
    );
    next();
  });

  app.use(
    cors({
      origin: buildCorsOrigins(),
      methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'],
      allowedHeaders: ['Content-Type'],
      credentials: true,
    })
  );

  app.use(express.json({ limit: '512kb' }));
  app.use('/api', rejectUnsafePayloadKeys);

  const generalApiLimiter = createRateLimiter({ windowMs: 60_000, max: 180, prefix: 'api' });
  const aiApiLimiter = createRateLimiter({ windowMs: 60_000, max: 25, prefix: 'ai' });
  const authLimiter = createRateLimiter({ windowMs: 60_000, max: 12, prefix: 'auth' });

  app.use('/api', generalApiLimiter);

  app.get('/api/health', async (_req: Request, res: Response) => {
    await initStorage();
    res.json({
      ok: true,
      geminiConfigured: isGeminiConfigured(),
      persistenceMode: getPersistenceMode(),
      timestamp: new Date().toISOString(),
    });
  });

  app.use('/api', createAuthRouter(authLimiter));
  app.use('/api', createInventoryRouter());
  app.use('/api', createAiRouter(aiApiLimiter));

  const clientDist = path.resolve(process.cwd(), 'dist', 'client');
  if (fs.existsSync(clientDist)) {
    app.use(
      express.static(clientDist, {
        maxAge: '1h',
        setHeaders: (res, filePath) => {
          if (filePath.includes(`${path.sep}assets${path.sep}`)) {
            res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
          }
        },
      })
    );
    app.get('*', (req: Request, res: Response, next: NextFunction) => {
      if (req.path.startsWith('/api/')) {
        next();
        return;
      }
      res.sendFile(path.join(clientDist, 'index.html'));
    });
  }

  app.use(
    (
      err: Error & { status?: number; type?: string },
      _req: Request,
      res: Response,
      _next: NextFunction
    ) => {
      if (err.type === 'entity.too.large' || err.status === 413) {
        res.status(413).json({ error: 'Request payload exceeds 512 KB limit.' });
        return;
      }
      if (err.type === 'entity.parse.failed' || err.status === 400) {
        res.status(400).json({ error: 'Invalid JSON request payload.' });
        return;
      }
      console.error('Unhandled API error:', err);
      res.status(500).json({
        error:
          process.env.NODE_ENV === 'production'
            ? 'An unexpected server error occurred.'
            : err.message || 'Server error',
      });
    }
  );

  return app;
}
