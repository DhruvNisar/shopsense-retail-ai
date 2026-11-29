import { type NextFunction, type Request, type RequestHandler, type Response, Router } from 'express';
import {
  daysBetween as calcDaysBetween,
  getTodayIso as getIsoToday,
  runDeterministicTriage as runTriage,
} from '../../shared/triage.js';
import type { PromoRequest } from '../../shared/types.js';
import { sanitizeText, validateAdvisorQuestion } from '../../shared/validation.js';
import { askShopAdvisor, enhanceTriageWithGemini, generatePromoMessage } from '../gemini.js';
import { resolveOrIssueSessionId } from '../security.js';
import { getWorkspace } from '../storage.js';
import { isFreshLocked, resolveMode } from './shared.js';

/**
 * Mounts AI-backed triage, Counter Advisor, and hyperlocal promo generation routes.
 */
export function createAiRouter(aiApiLimiter: RequestHandler): Router {
  const router = Router();

  router.get('/triage', aiApiLimiter, async (req: Request, res: Response, next: NextFunction) => {
    try {
      const mode = resolveMode(req.query.mode);
      const tenantId = resolveOrIssueSessionId(req, res);
      const useAi = req.query.useAi !== 'false';
      const state = await getWorkspace(mode, tenantId);
      if (isFreshLocked(mode, state, req, tenantId)) {
        res.status(423).json({ error: 'Shop is locked. Enter passcode in Settings to run triage.' });
        return;
      }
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

  router.post('/advisor', aiApiLimiter, async (req: Request, res: Response, next: NextFunction) => {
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
      if (isFreshLocked(mode, state, req, tenantId)) {
        res.status(423).json({ error: 'Shop is locked. Enter passcode to ask Counter Advisor.' });
        return;
      }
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

  router.post(
    '/promo/generate',
    aiApiLimiter,
    async (req: Request, res: Response, next: NextFunction) => {
      try {
        const body = req.body as Partial<PromoRequest>;
        const mode = resolveMode(body.mode ?? req.query.mode);
        const tenantId = resolveOrIssueSessionId(req, res);
        const state = await getWorkspace(mode, tenantId);
        if (isFreshLocked(mode, state, req, tenantId)) {
          res.status(423).json({ error: 'Shop is locked. Enter passcode to generate promos.' });
          return;
        }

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

  return router;
}
