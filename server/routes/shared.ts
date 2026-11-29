import type { Request } from 'express';
import type { WorkspaceMode } from '../../shared/types.js';
import { isGeminiConfigured } from '../gemini.js';
import { isPinUnlockCookieValid } from '../security.js';
import { getPersistenceMode, type getWorkspace } from '../storage.js';

/**
 * Resolves workspace mode cleanly to `'fresh'` or `'demo'`.
 */
export function resolveMode(raw: unknown): WorkspaceMode {
  return raw === 'fresh' ? 'fresh' : 'demo';
}

/**
 * Returns true when `My Shop` has a passcode hash configured and no valid unlock cookie.
 */
export function isFreshLocked(
  mode: WorkspaceMode,
  state: Awaited<ReturnType<typeof getWorkspace>>,
  req: Request,
  tenantId: string
): boolean {
  return mode === 'fresh' && Boolean(state.pinHash) && !isPinUnlockCookieValid(req, tenantId);
}

/**
 * Serializes workspace state for API consumers while redacting locked `My Shop` records.
 */
export function serializeWorkspaceResponse(
  mode: WorkspaceMode,
  state: Awaited<ReturnType<typeof getWorkspace>>,
  req: Request,
  tenantId: string
) {
  const locked = isFreshLocked(mode, state, req, tenantId);
  return {
    mode,
    products: locked ? [] : state.products,
    settings: locked
      ? {
          ...state.settings,
          locality: 'Locked Shop',
        }
      : state.settings,
    activities: locked ? [] : state.activities,
    geminiConfigured: isGeminiConfigured(),
    persistenceMode: getPersistenceMode(),
    demoPreset: mode === 'demo' ? state.demoPreset ?? 'kirana' : undefined,
    pinProtected: mode === 'fresh' && Boolean(state.pinHash),
    pinUnlocked: !locked,
  };
}
