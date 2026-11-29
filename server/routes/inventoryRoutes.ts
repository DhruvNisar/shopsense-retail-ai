import { type NextFunction, type Request, type Response, Router } from 'express';
import type { Product } from '../../shared/types.js';
import {
  sanitizeText,
  validateProductInput,
  validateSettingsInput,
  validateStockAdjustment,
} from '../../shared/validation.js';
import type { DemoPresetId } from '../demoData.js';
import { clearPinUnlockCookie, resolveOrIssueSessionId } from '../security.js';
import {
  appendActivity,
  clearFreshWorkspace,
  getWorkspace,
  resetDemoWorkspace,
  saveWorkspace,
} from '../storage.js';
import { isFreshLocked, resolveMode, serializeWorkspaceResponse } from './shared.js';

/**
 * Mounts product CRUD, counter stock adjustments, bulk import, settings, and demo/fresh resets.
 */
export function createInventoryRouter(): Router {
  const router = Router();

  router.post('/products', async (req: Request, res: Response, next: NextFunction) => {
    try {
      const mode = resolveMode(req.query.mode);
      const tenantId = resolveOrIssueSessionId(req, res);
      const state = await getWorkspace(mode, tenantId);
      if (isFreshLocked(mode, state, req, tenantId)) {
        res.status(423).json({ error: 'Shop is locked. Enter passcode in Settings to edit.' });
        return;
      }

      const validation = validateProductInput(req.body, state.settings);
      if (!validation.valid || !validation.data) {
        res.status(400).json({ error: 'Validation failed', errors: validation.errors });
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

  router.put('/products/:id', async (req: Request, res: Response, next: NextFunction) => {
    try {
      const mode = resolveMode(req.query.mode);
      const tenantId = resolveOrIssueSessionId(req, res);
      const id = sanitizeText(req.params.id, 64);
      const state = await getWorkspace(mode, tenantId);
      if (isFreshLocked(mode, state, req, tenantId)) {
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
        res.status(400).json({ error: 'Validation failed', errors: validation.errors });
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

  router.patch('/products/:id/adjust', async (req: Request, res: Response, next: NextFunction) => {
    try {
      const mode = resolveMode(req.query.mode);
      const tenantId = resolveOrIssueSessionId(req, res);
      const id = sanitizeText(req.params.id, 64);
      const state = await getWorkspace(mode, tenantId);
      if (isFreshLocked(mode, state, req, tenantId)) {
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

      const updated: Product = { ...current, quantity: nextQty, updatedAt: new Date().toISOString() };
      const products = [...state.products];
      products[idx] = updated;

      const isSale = validation.data.delta < 0;
      const absDelta = Math.abs(validation.data.delta);
      const desc = isSale
        ? `Counter sale: ${absDelta} unit(s) of ${updated.name} (${nextQty} left)`
        : `Restocked: +${absDelta} unit(s) of ${updated.name} (${nextQty} now in stock)`;

      const nextState = {
        ...state,
        products,
        activities: appendActivity(state, isSale ? 'sold' : 'restocked', desc),
      };
      await saveWorkspace(mode, nextState, tenantId);
      res.json({ product: updated, activities: nextState.activities });
    } catch (err) {
      next(err);
    }
  });

  router.delete('/products/:id', async (req: Request, res: Response, next: NextFunction) => {
    try {
      const mode = resolveMode(req.query.mode);
      const tenantId = resolveOrIssueSessionId(req, res);
      const id = sanitizeText(req.params.id, 64);
      const state = await getWorkspace(mode, tenantId);
      if (isFreshLocked(mode, state, req, tenantId)) {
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

  router.post('/products/import', async (req: Request, res: Response, next: NextFunction) => {
    try {
      const mode = resolveMode(req.query.mode);
      const tenantId = resolveOrIssueSessionId(req, res);
      const state = await getWorkspace(mode, tenantId);
      if (isFreshLocked(mode, state, req, tenantId)) {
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
        res.status(400).json({ error: 'All imported rows failed validation.', rowErrors });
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

  router.put('/settings', async (req: Request, res: Response, next: NextFunction) => {
    try {
      const mode = resolveMode(req.query.mode);
      const tenantId = resolveOrIssueSessionId(req, res);
      const state = await getWorkspace(mode, tenantId);
      if (isFreshLocked(mode, state, req, tenantId)) {
        res.status(423).json({ error: 'Shop is locked. Enter passcode in Settings to edit.' });
        return;
      }

      const validation = validateSettingsInput(req.body);
      if (!validation.valid || !validation.data) {
        res.status(400).json({ error: 'Invalid settings', errors: validation.errors });
        return;
      }

      const nextState = {
        ...state,
        settings: validation.data,
        activities: appendActivity(
          state,
          'updated',
          `Updated shop settings (${validation.data.shopName})`
        ),
      };
      await saveWorkspace(mode, nextState, tenantId);
      res.json({ settings: nextState.settings });
    } catch (err) {
      next(err);
    }
  });

  router.post('/demo/reset', async (req: Request, res: Response, next: NextFunction) => {
    try {
      const tenantId = resolveOrIssueSessionId(req, res);
      const rawPreset = req.body?.preset ?? req.query.preset;
      const preset: DemoPresetId =
        rawPreset === 'bakery' || rawPreset === 'pharmacy' ? rawPreset : 'kirana';
      const state = await resetDemoWorkspace(preset);
      res.json(serializeWorkspaceResponse('demo', state, req, tenantId));
    } catch (err) {
      next(err);
    }
  });

  router.post('/fresh/clear', async (req: Request, res: Response, next: NextFunction) => {
    try {
      const tenantId = resolveOrIssueSessionId(req, res);
      const current = await getWorkspace('fresh', tenantId);
      if (isFreshLocked('fresh', current, req, tenantId)) {
        res.status(423).json({ error: 'Shop is locked. Enter passcode in Settings to clear.' });
        return;
      }
      const state = await clearFreshWorkspace(tenantId);
      clearPinUnlockCookie(res);
      res.json(serializeWorkspaceResponse('fresh', state, req, tenantId));
    } catch (err) {
      next(err);
    }
  });

  return router;
}
