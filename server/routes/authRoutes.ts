import { type NextFunction, type Request, type RequestHandler, type Response, Router } from 'express';
import { validatePinInput } from '../../shared/validation.js';
import {
  clearPinUnlockCookie,
  hashPin,
  isPinUnlockCookieValid,
  resolveOrIssueSessionId,
  setPinUnlockCookie,
  verifyPin,
} from '../security.js';
import { getWorkspace, saveWorkspace } from '../storage.js';
import { resolveMode, serializeWorkspaceResponse } from './shared.js';

/**
 * Mounts workspace session bootstrap and passcode lock/unlock endpoints.
 */
export function createAuthRouter(authLimiter: RequestHandler): Router {
  const router = Router();

  router.get('/workspace', async (req: Request, res: Response, next: NextFunction) => {
    try {
      const mode = resolveMode(req.query.mode);
      const tenantId = resolveOrIssueSessionId(req, res);
      const state = await getWorkspace(mode, tenantId);
      res.json(serializeWorkspaceResponse(mode, state, req, tenantId));
    } catch (err) {
      next(err);
    }
  });

  router.post('/auth/pin', authLimiter, async (req: Request, res: Response, next: NextFunction) => {
    try {
      const tenantId = resolveOrIssueSessionId(req, res);
      const state = await getWorkspace('fresh', tenantId);
      const hasValidUnlock = isPinUnlockCookieValid(req, tenantId);

      if (req.body?.pin === null || req.body?.pin === '') {
        if (state.pinHash && !hasValidUnlock) {
          res.status(401).json({ error: 'Unlock shop before removing passcode.' });
          return;
        }
        const { pinHash: _removed, ...rest } = state;
        await saveWorkspace('fresh', rest, tenantId);
        clearPinUnlockCookie(res);
        res.json({ pinProtected: false, pinUnlocked: true });
        return;
      }

      const validation = validatePinInput(req.body ?? {});
      if (!validation.valid || !validation.data) {
        res.status(400).json({ error: validation.errors.pin, errors: validation.errors });
        return;
      }

      if (state.pinHash && !hasValidUnlock) {
        res.status(401).json({ error: 'Unlock current passcode before changing it.' });
        return;
      }

      const nextState = {
        ...state,
        pinHash: hashPin(validation.data.pin),
      };
      await saveWorkspace('fresh', nextState, tenantId);
      setPinUnlockCookie(res, tenantId);
      res.json({ pinProtected: true, pinUnlocked: true });
    } catch (err) {
      next(err);
    }
  });

  router.post(
    '/auth/unlock',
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

        setPinUnlockCookie(res, tenantId);
        res.json({ pinProtected: true, pinUnlocked: true });
      } catch (err) {
        next(err);
      }
    }
  );

  router.post('/auth/lock', async (req: Request, res: Response) => {
    const tenantId = resolveOrIssueSessionId(req, res);
    clearPinUnlockCookie(res);
    const state = await getWorkspace('fresh', tenantId);
    res.json({ pinProtected: Boolean(state.pinHash), pinUnlocked: !state.pinHash });
  });

  return router;
}
