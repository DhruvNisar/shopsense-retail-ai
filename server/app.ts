import fs from 'node:fs';
import path from 'node:path';
import cors from 'cors';
import express, { type NextFunction, type Request, type Response } from 'express';
import helmet from 'helmet';
import {
  daysBetween as calcDaysBetween,
  getTodayIso as getIsoToday,
  runDeterministicTriage as runTriage,
} from '../shared/triage.js';
import type { Product, PromoRequest, WorkspaceMode } from '../shared/types.js';
import {
  sanitizeText,
  validateAdvisorQuestion,
  validatePinInput,
  validateProductInput,
  validateSettingsInput,
  validateStockAdjustment,
} from '../shared/validation.js';
import type { DemoPresetId } from './demoData.js';
import {
  askShopAdvisor,
  enhanceTriageWithGemini,
  generatePromoMessage,
  isGeminiConfigured,
} from './gemini.js';
import { createRateLimiter } from './rateLimit.js';
import {
  hashPin,
  rejectUnsafePayloadKeys,
  resolveOrIssueSessionId,
  verifyPin,
} from './security.js';
import {
  appendActivity,
  clearFreshWorkspace,
  getPersistenceMode,
  getWorkspace,
  initStorage,
  resetDemoWorkspace,
  saveWorkspace,
} from './storage.js';

function resolveMode(raw: unknown): WorkspaceMode {
  return raw === 'fresh' ? 'fresh' : 'demo';
}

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

export function createApp() {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1);
  const unlockedSessions = new Set<string>();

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

  const generalApiLimiter = createRateLimiter({
    windowMs: 60_000,
    max: 180,
    prefix: 'api',
  });
  const aiApiLimiter = createRateLimiter({
    windowMs: 60_000,
    max: 25,
    prefix: 'ai',
  });
  const authLimiter = createRateLimiter({
    windowMs: 60_000,
    max: 12,
    prefix: 'auth',
  });

  app.use('/api', generalApiLimiter);

  const serializeWorkspaceResponse = (
    mode: WorkspaceMode,
    state: Awaited<ReturnType<typeof getWorkspace>>,
    tenantId: string
  ) => ({
    mode,
    products: state.products,
    settings: state.settings,
    activities: state.activities,
    geminiConfigured: isGeminiConfigured(),
    persistenceMode: getPersistenceMode(),
    demoPreset: mode === 'demo' ? state.demoPreset ?? 'kirana' : undefined,
    pinProtected: mode === 'fresh' && Boolean(state.pinHash),
    pinUnlocked: mode === 'demo' || !state.pinHash || unlockedSessions.has(tenantId),
  });

  const isFreshLocked = (
    mode: WorkspaceMode,
    state: Awaited<ReturnType<typeof getWorkspace>>,
    tenantId: string
  ): boolean => mode === 'fresh' && Boolean(state.pinHash) && !unlockedSessions.has(tenantId);

  app.get('/api/health', async (_req: Request, res: Response) => {
    await initStorage();
    res.json({
      ok: true,
      geminiConfigured: isGeminiConfigured(),
      persistenceMode: getPersistenceMode(),
      timestamp: new Date().toISOString(),
    });
  });

  app.get('/api/workspace', async (req: Request, res: Response, next: NextFunction) => {
    try {
      const mode = resolveMode(req.query.mode);
      const tenantId = resolveOrIssueSessionId(req, res);
      const state = await getWorkspace(mode, tenantId);
      res.json(serializeWorkspaceResponse(mode, state, tenantId));
    } catch (err) {
      next(err);
    }
  });

  app.post('/api/auth/pin', authLimiter, async (req: Request, res: Response, next: NextFunction) => {
    try {
      const tenantId = resolveOrIssueSessionId(req, res);
      const state = await getWorkspace('fresh', tenantId);

      if (req.body?.pin === null || req.body?.pin === '') {
        if (state.pinHash && !unlockedSessions.has(tenantId)) {
          res.status(401).json({ error: 'Unlock shop before removing passcode.' });
          return;
        }
        const { pinHash: _removed, ...rest } = state;
        await saveWorkspace('fresh', rest, tenantId);
        res.json({ pinProtected: false, pinUnlocked: true });
        return;
      }

      const validation = validatePinInput(req.body ?? {});
      if (!validation.valid || !validation.data) {
        res.status(400).json({ error: validation.errors.pin, errors: validation.errors });
        return;
      }

      if (state.pinHash && !unlockedSessions.has(tenantId)) {
        res.status(401).json({ error: 'Unlock current passcode before changing it.' });
        return;
      }

      const nextState = {
        ...state,
        pinHash: hashPin(validation.data.pin),
      };
      unlockedSessions.add(tenantId);
      await saveWorkspace('fresh', nextState, tenantId);
      res.json({ pinProtected: true, pinUnlocked: true });
    } catch (err) {
      next(err);
    }
  });

  app.post(
    '/api/auth/unlock',
    authLimiter,
    async (req: Request, res: Response, next: NextFunction) => {
      try {
        const tenantId = resolveOrIssueSessionId(req, res);
        const state = await getWorkspace('fresh', tenantId);
        if (!state.pinHash) {
          res.json({ pinProtected: false, pinUnlocked: true });
          return;
        }

        const validation = validatePinInput(req.body ?? {});
        if (!validation.valid || !validation.data) {
          res.status(400).json({ error: validation.errors.pin, errors: validation.errors });
          return;
        }

        if (!verifyPin(validation.data.pin, state.pinHash)) {
          res.status(401).json({ error: 'Incorrect shop passcode.' });
          return;
        }

        unlockedSessions.add(tenantId);
        res.json({ pinProtected: true, pinUnlocked: true });
      } catch (err) {
        next(err);
      }
    }
  );

  app.post('/api/auth/lock', async (req: Request, res: Response) => {
    const tenantId = resolveOrIssueSessionId(req, res);
    unlockedSessions.delete(tenantId);
    const state = await getWorkspace('fresh', tenantId);
    res.json({ pinProtected: Boolean(state.pinHash), pinUnlocked: !state.pinHash });
  });

  app.post('/api/products', async (req: Request, res: Response, next: NextFunction) => {
    try {
      const mode = resolveMode(req.query.mode);
      const tenantId = resolveOrIssueSessionId(req, res);
      const state = await getWorkspace(mode, tenantId);
      if (isFreshLocked(mode, state, tenantId)) {
        res.status(423).json({ error: 'Shop is locked. Enter passcode in Settings to edit.' });
        return;
      }

      const validation = validateProductInput(req.body, state.settings);
      if (!validation.valid || !validation.data) {
        res.status(400).json({
          error: 'Validation failed',
          errors: validation.errors,
        });
        return;
      }

      const now = new Date().toISOString();
      const newProduct: Product = {
        id: `prd-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        ...validation.data,
        createdAt: now,
        updatedAt: now,
      };

      const nextState = {
        ...state,
        products: [newProduct, ...state.products],
        activities: appendActivity(
          state,
          'added',
          `Added ${newProduct.name} (${newProduct.quantity} units @ ₹${newProduct.unitPrice})`
        ),
      };
      await saveWorkspace(mode, nextState, tenantId);
      res.status(201).json({ product: newProduct, activities: nextState.activities });
    } catch (err) {
      next(err);
    }
  });

  app.put('/api/products/:id', async (req: Request, res: Response, next: NextFunction) => {
    try {
      const mode = resolveMode(req.query.mode);
      const tenantId = resolveOrIssueSessionId(req, res);
      const id = sanitizeText(req.params.id, 64);
      const state = await getWorkspace(mode, tenantId);
      if (isFreshLocked(mode, state, tenantId)) {
        res.status(423).json({ error: 'Shop is locked. Enter passcode in Settings to edit.' });
        return;
      }

      const idx = state.products.findIndex((p) => p.id === id);
      if (idx === -1) {
        res.status(404).json({ error: 'Product not found' });
        return;
      }

      const validation = validateProductInput(req.body, state.settings);
      if (!validation.valid || !validation.data) {
        res.status(400).json({
          error: 'Validation failed',
          errors: validation.errors,
        });
        return;
      }

      const updated: Product = {
        ...state.products[idx],
        ...validation.data,
        updatedAt: new Date().toISOString(),
      };

      const products = [...state.products];
      products[idx] = updated;

      const nextState = {
        ...state,
        products,
        activities: appendActivity(state, 'updated', `Updated ${updated.name}`),
      };
      await saveWorkspace(mode, nextState, tenantId);
      res.json({ product: updated, activities: nextState.activities });
    } catch (err) {
      next(err);
    }
  });

  app.patch(
    '/api/products/:id/adjust',
    async (req: Request, res: Response, next: NextFunction) => {
      try {
        const mode = resolveMode(req.query.mode);
        const tenantId = resolveOrIssueSessionId(req, res);
        const id = sanitizeText(req.params.id, 64);
        const state = await getWorkspace(mode, tenantId);
        if (isFreshLocked(mode, state, tenantId)) {
          res.status(423).json({ error: 'Shop is locked. Enter passcode in Settings to edit.' });
          return;
        }

        const idx = state.products.findIndex((p) => p.id === id);
        if (idx === -1) {
          res.status(404).json({ error: 'Product not found' });
          return;
        }

        const validation = validateStockAdjustment(req.body);
        if (!validation.valid || !validation.data) {
          res.status(400).json({
            error: validation.errors.delta || 'Invalid adjustment quantity',
            errors: validation.errors,
          });
          return;
        }

        const current = state.products[idx];
        const nextQty = current.quantity + validation.data.delta;
        if (nextQty < 0) {
          res.status(400).json({
            error: `Cannot deduct ${Math.abs(validation.data.delta)} units — only ${current.quantity} left in stock.`,
          });
          return;
        }
        if (nextQty > 1_000_000) {
          res.status(400).json({ error: 'Adjusted stock cannot exceed 1,000,000 units.' });
          return;
        }

        const updated: Product = {
          ...current,
          quantity: nextQty,
          updatedAt: new Date().toISOString(),
        };

        const products = [...state.products];
        products[idx] = updated;

        const isSale = validation.data.delta < 0;
        const absDelta = Math.abs(validation.data.delta);
        const activityDesc = isSale
          ? `Counter sale: ${absDelta} unit(s) of ${updated.name} (${nextQty} left)`
          : `Restocked: +${absDelta} unit(s) of ${updated.name} (${nextQty} now in stock)`;

        const nextState = {
          ...state,
          products,
          activities: appendActivity(state, isSale ? 'sold' : 'restocked', activityDesc),
        };
        await saveWorkspace(mode, nextState, tenantId);
        res.json({ product: updated, activities: nextState.activities });
      } catch (err) {
        next(err);
      }
    }
  );

  app.delete('/api/products/:id', async (req: Request, res: Response, next: NextFunction) => {
    try {
      const mode = resolveMode(req.query.mode);
      const tenantId = resolveOrIssueSessionId(req, res);
      const id = sanitizeText(req.params.id, 64);
      const state = await getWorkspace(mode, tenantId);
      if (isFreshLocked(mode, state, tenantId)) {
        res.status(423).json({ error: 'Shop is locked. Enter passcode in Settings to edit.' });
        return;
      }

      const existing = state.products.find((p) => p.id === id);
      if (!existing) {
        res.status(404).json({ error: 'Product not found' });
        return;
      }

      const nextState = {
        ...state,
        products: state.products.filter((p) => p.id !== id),
        activities: appendActivity(state, 'deleted', `Removed ${existing.name}`),
      };
      await saveWorkspace(mode, nextState, tenantId);
      res.json({ deletedId: id, activities: nextState.activities });
    } catch (err) {
      next(err);
    }
  });

  app.post('/api/products/import', async (req: Request, res: Response, next: NextFunction) => {
    try {
      const mode = resolveMode(req.query.mode);
      const tenantId = resolveOrIssueSessionId(req, res);
      const state = await getWorkspace(mode, tenantId);
      if (isFreshLocked(mode, state, tenantId)) {
        res.status(423).json({ error: 'Shop is locked. Enter passcode in Settings to edit.' });
        return;
      }

      const rows = Array.isArray(req.body?.rows) ? req.body.rows : null;
      if (!rows || rows.length === 0) {
        res.status(400).json({ error: 'No CSV rows provided for import.' });
        return;
      }
      if (rows.length > 500) {
        res.status(400).json({ error: 'Maximum 500 rows can be imported at once.' });
        return;
      }

      const validProducts: Product[] = [];
      const rowErrors: Array<{ row: number; errors: Record<string, string> }> = [];
      const now = new Date().toISOString();

      rows.forEach((row: Record<string, unknown>, index: number) => {
        const result = validateProductInput(row, state.settings);
        if (!result.valid || !result.data) {
          rowErrors.push({ row: index + 1, errors: result.errors });
        } else {
          validProducts.push({
            id: `prd-${Date.now()}-${index}-${Math.random().toString(36).slice(2, 5)}`,
            ...result.data,
            createdAt: now,
            updatedAt: now,
          });
        }
      });

      if (validProducts.length === 0) {
        res.status(400).json({
          error: 'All imported rows failed validation.',
          rowErrors,
        });
        return;
      }

      const nextState = {
        ...state,
        products: [...validProducts, ...state.products],
        activities: appendActivity(
          state,
          'imported',
          `Imported ${validProducts.length} product(s) via CSV / ledger paste`
        ),
      };
      await saveWorkspace(mode, nextState, tenantId);
      res.status(201).json({
        importedCount: validProducts.length,
        skippedCount: rowErrors.length,
        rowErrors,
        products: nextState.products,
        activities: nextState.activities,
      });
    } catch (err) {
      next(err);
    }
  });

  app.put('/api/settings', async (req: Request, res: Response, next: NextFunction) => {
    try {
      const mode = resolveMode(req.query.mode);
      const tenantId = resolveOrIssueSessionId(req, res);
      const state = await getWorkspace(mode, tenantId);
      if (isFreshLocked(mode, state, tenantId)) {
        res.status(423).json({ error: 'Shop is locked. Enter passcode in Settings to edit.' });
        return;
      }

      const validation = validateSettingsInput(req.body);
      if (!validation.valid || !validation.data) {
        res.status(400).json({
          error: 'Invalid settings',
          errors: validation.errors,
        });
        return;
      }

      const nextState = {
        ...state,
        settings: validation.data,
      };
      await saveWorkspace(mode, nextState, tenantId);
      res.json({ settings: nextState.settings });
    } catch (err) {
      next(err);
    }
  });

  app.post('/api/demo/reset', async (req: Request, res: Response, next: NextFunction) => {
    try {
      const tenantId = resolveOrIssueSessionId(req, res);
      const rawPreset = req.body?.preset ?? req.query.preset;
      const preset: DemoPresetId =
        rawPreset === 'bakery' || rawPreset === 'pharmacy' ? rawPreset : 'kirana';
      const state = await resetDemoWorkspace(preset);
      res.json(serializeWorkspaceResponse('demo', state, tenantId));
    } catch (err) {
      next(err);
    }
  });

  app.post('/api/fresh/clear', async (req: Request, res: Response, next: NextFunction) => {
    try {
      const tenantId = resolveOrIssueSessionId(req, res);
      const current = await getWorkspace('fresh', tenantId);
      if (isFreshLocked('fresh', current, tenantId)) {
        res.status(423).json({ error: 'Shop is locked. Enter passcode in Settings to clear.' });
        return;
      }
      const state = await clearFreshWorkspace(tenantId);
      res.json(serializeWorkspaceResponse('fresh', state, tenantId));
    } catch (err) {
      next(err);
    }
  });

  app.get('/api/triage', aiApiLimiter, async (req: Request, res: Response, next: NextFunction) => {
    try {
      const mode = resolveMode(req.query.mode);
      const tenantId = resolveOrIssueSessionId(req, res);
      const useAi = req.query.useAi !== 'false';
      const state = await getWorkspace(mode, tenantId);
      const deterministic = runTriage(state.products, state.settings);

      if (!useAi) {
        res.json({
          ...deterministic,
          aiNarrative: '',
          aiSource: 'fallback',
          generatedAt: new Date().toISOString(),
        });
        return;
      }

      const aiResult = await enhanceTriageWithGemini({
        products: state.products,
        clearance: deterministic.clearance,
        restock: deterministic.restock,
        bundles: deterministic.bundles,
        settings: state.settings,
      });

      res.json({
        summary: {
          ...deterministic.summary,
          bundleCount: aiResult.bundles.length,
        },
        clearance: deterministic.clearance,
        restock: deterministic.restock,
        bundles: aiResult.bundles,
        aiNarrative: aiResult.aiNarrative,
        aiSource: aiResult.aiSource,
        aiNote: aiResult.aiNote,
        generatedAt: new Date().toISOString(),
      });
    } catch (err) {
      next(err);
    }
  });

  app.post('/api/advisor', aiApiLimiter, async (req: Request, res: Response, next: NextFunction) => {
    try {
      const mode = resolveMode(req.body?.mode ?? req.query.mode);
      const tenantId = resolveOrIssueSessionId(req, res);
      const validation = validateAdvisorQuestion(req.body ?? {});

      if (!validation.valid || !validation.data) {
        res.status(400).json({
          error: validation.errors.question || 'Invalid question',
          errors: validation.errors,
        });
        return;
      }

      const state = await getWorkspace(mode, tenantId);
      const deterministic = runTriage(state.products, state.settings);
      const reply = await askShopAdvisor({
        question: validation.data.question,
        products: state.products,
        clearance: deterministic.clearance,
        restock: deterministic.restock,
        bundles: deterministic.bundles,
        settings: state.settings,
      });

      res.json(reply);
    } catch (err) {
      next(err);
    }
  });

  app.post(
    '/api/promo/generate',
    aiApiLimiter,
    async (req: Request, res: Response, next: NextFunction) => {
      try {
        const body = req.body as Partial<PromoRequest>;
        const mode = resolveMode(body.mode ?? req.query.mode);
        const tenantId = resolveOrIssueSessionId(req, res);
        const state = await getWorkspace(mode, tenantId);

        const language =
          body.language === 'Hindi' || body.language === 'Marathi' ? body.language : 'English';
        const tone =
          body.tone === 'Urgent' || body.tone === 'Festive' || body.tone === 'Professional'
            ? body.tone
            : 'Friendly';
        const channel =
          body.channel === 'In-store Signboard' ? 'In-store Signboard' : 'WhatsApp Broadcast';

        const shopName = sanitizeText(body.shopName, 80) || state.settings.shopName;
        const locality = sanitizeText(body.locality, 80) || state.settings.locality;
        const approvedDiscount = sanitizeText(body.approvedDiscount, 50);
        const targetId = sanitizeText(body.targetId, 80);

        if (!targetId) {
          res.status(400).json({ error: 'Select a product or bundle first.' });
          return;
        }

        const today = getIsoToday();
        let itemTitle = '';
        let itemDetails = '';
        let verifiedPriceText = '';
        let urgencyText = '';

        if (body.targetType === 'bundle') {
          const deterministic = runTriage(state.products, state.settings);
          const bundle = deterministic.bundles.find((b) => b.id === targetId);
          if (!bundle) {
            res.status(404).json({ error: 'Selected bundle not found in current inventory.' });
            return;
          }
          itemTitle = `${bundle.title} (${bundle.productNames.join(' + ')})`;
          itemDetails = `Includes ${bundle.productNames.join(' and ')}`;
          verifiedPriceText = `Combined MRP ₹${bundle.combinedOriginalPrice}`;
          urgencyText = bundle.movesExcessOrExpiring
            ? 'Limited neighborhood combo while fresh & surplus stock lasts.'
            : 'Available today at the counter.';
        } else {
          const product = state.products.find((p) => p.id === targetId);
          if (!product) {
            res.status(404).json({ error: 'Selected product not found in inventory.' });
            return;
          }
          itemTitle = product.name;
          itemDetails = `${product.category} • ${product.quantity} units available`;
          verifiedPriceText = `₹${product.unitPrice} per unit`;

          if (product.dateType === 'expiry') {
            const days = calcDaysBetween(today, product.relevantDate);
            urgencyText =
              days <= 0
                ? `Fresh batch — today's final counter clearance (${product.quantity} packs left).`
                : days <= state.settings.expiryWarningDays
                  ? `Fresh batch — best before ${product.relevantDate} (${product.quantity} packs remaining).`
                  : `${product.quantity} units freshly stocked.`;
          } else {
            urgencyText = `${product.quantity} units in stock today.`;
          }
        }

        const promo = await generatePromoMessage({
          itemTitle,
          itemDetails,
          verifiedPriceText,
          urgencyText,
          language,
          tone,
          channel,
          approvedDiscount,
          shopName,
          locality,
        });

        res.json(promo);
      } catch (err) {
        next(err);
      }
    }
  );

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
