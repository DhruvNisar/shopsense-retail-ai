import type {
  ActivityEntry,
  AdvisorResponse,
  Product,
  ProductInput,
  PromoRequest,
  PromoResponse,
  ShopSettings,
  TriageResult,
  WorkspaceMode,
} from '../../shared/types';

export interface WorkspacePayload {
  mode: WorkspaceMode;
  products: Product[];
  settings: ShopSettings;
  activities: ActivityEntry[];
  geminiConfigured: boolean;
  persistenceMode: 'firestore' | 'local';
  pinProtected?: boolean;
  pinUnlocked?: boolean;
  demoPreset?: 'kirana' | 'bakery' | 'pharmacy';
}

async function request<T>(url: string, options?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    credentials: 'same-origin',
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(options?.headers ?? {}),
    },
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(data.error || `Request failed (${res.status})`) as Error & {
      errors?: Record<string, string>;
      rowErrors?: Array<{ row: number; errors: Record<string, string> }>;
    };
    err.errors = data.errors;
    err.rowErrors = data.rowErrors;
    throw err;
  }
  return data as T;
}

export const api = {
  getWorkspace(mode: WorkspaceMode) {
    return request<WorkspacePayload>(`/api/workspace?mode=${mode}`);
  },
  setPin(pin: string | null) {
    return request<{ pinProtected: boolean; pinUnlocked: boolean }>('/api/auth/pin', {
      method: 'POST',
      body: JSON.stringify({ pin }),
    });
  },
  unlockPin(pin: string) {
    return request<{ pinProtected: boolean; pinUnlocked: boolean }>('/api/auth/unlock', {
      method: 'POST',
      body: JSON.stringify({ pin }),
    });
  },
  lockPin() {
    return request<{ pinProtected: boolean; pinUnlocked: boolean }>('/api/auth/lock', {
      method: 'POST',
    });
  },
  addProduct(mode: WorkspaceMode, input: ProductInput) {
    return request<{ product: Product; activities: ActivityEntry[] }>(
      `/api/products?mode=${mode}`,
      { method: 'POST', body: JSON.stringify(input) }
    );
  },
  updateProduct(mode: WorkspaceMode, id: string, input: ProductInput) {
    return request<{ product: Product; activities: ActivityEntry[] }>(
      `/api/products/${encodeURIComponent(id)}?mode=${mode}`,
      { method: 'PUT', body: JSON.stringify(input) }
    );
  },
  adjustStock(mode: WorkspaceMode, id: string, delta: number, reason?: string) {
    return request<{ product: Product; activities: ActivityEntry[] }>(
      `/api/products/${encodeURIComponent(id)}/adjust?mode=${mode}`,
      { method: 'PATCH', body: JSON.stringify({ delta, reason }) }
    );
  },
  deleteProduct(mode: WorkspaceMode, id: string) {
    return request<{ deletedId: string; activities: ActivityEntry[] }>(
      `/api/products/${encodeURIComponent(id)}?mode=${mode}`,
      { method: 'DELETE' }
    );
  },
  importCsvRows(mode: WorkspaceMode, rows: Partial<ProductInput>[]) {
    return request<{
      importedCount: number;
      skippedCount: number;
      products: Product[];
      activities: ActivityEntry[];
    }>(`/api/products/import?mode=${mode}`, {
      method: 'POST',
      body: JSON.stringify({ rows }),
    });
  },
  updateSettings(mode: WorkspaceMode, settings: ShopSettings) {
    return request<{ settings: ShopSettings }>(`/api/settings?mode=${mode}`, {
      method: 'PUT',
      body: JSON.stringify(settings),
    });
  },
  resetDemo(preset: 'kirana' | 'bakery' | 'pharmacy' = 'kirana') {
    return request<WorkspacePayload>('/api/demo/reset', {
      method: 'POST',
      body: JSON.stringify({ preset }),
    });
  },
  clearFresh() {
    return request<WorkspacePayload>('/api/fresh/clear', { method: 'POST' });
  },
  getTriage(mode: WorkspaceMode, useAi: boolean) {
    return request<TriageResult>(`/api/triage?mode=${mode}&useAi=${useAi}`);
  },
  askAdvisor(mode: WorkspaceMode, question: string) {
    return request<AdvisorResponse>('/api/advisor', {
      method: 'POST',
      body: JSON.stringify({ mode, question }),
    });
  },
  generatePromo(payload: PromoRequest) {
    return request<PromoResponse>('/api/promo/generate', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },
};
