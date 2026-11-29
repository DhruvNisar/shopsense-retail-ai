import fs from 'node:fs/promises';
import path from 'node:path';
import type { ActivityEntry, Product, ShopSettings, WorkspaceMode } from '../shared/types.js';
import {
  createDemoActivities,
  createDemoProducts,
  getDefaultDemoSettings,
  getDefaultFreshSettings,
  type DemoPresetId,
} from './demoData.js';

export interface WorkspaceState {
  products: Product[];
  settings: ShopSettings;
  activities: ActivityEntry[];
  pinHash?: string;
  demoPreset?: DemoPresetId;
}

interface StoreData {
  demo: WorkspaceState;
  fresh: WorkspaceState;
  freshTenants?: Record<string, WorkspaceState>;
}

interface FirestoreLike {
  collection(name: string): {
    doc(id: string): {
      get(): Promise<{ exists: boolean; data(): unknown }>;
      set(data: unknown): Promise<void>;
    };
  };
}

function getStoreFilePath(): string {
  const override = process.env.SHOPSENSE_STORE_FILE?.trim();
  if (override) return path.resolve(override);
  if (process.env.VERCEL) {
    return path.join('/tmp', 'shopsense-store.json');
  }
  return path.resolve(process.cwd(), 'data', 'shopsense-store.json');
}

let firestoreDb: FirestoreLike | null = null;
let persistenceMode: 'firestore' | 'local' = 'local';
let initializedPath: string | null = null;
let writeQueue: Promise<void> = Promise.resolve();

function createFreshState(): WorkspaceState {
  return {
    products: [],
    settings: getDefaultFreshSettings(),
    activities: [],
  };
}

function createInitialStore(): StoreData {
  return {
    demo: {
      products: createDemoProducts(),
      settings: getDefaultDemoSettings(),
      activities: createDemoActivities(),
    },
    fresh: createFreshState(),
    freshTenants: {},
  };
}

let memoryStore: StoreData = createInitialStore();

async function initFirestoreIfConfigured(): Promise<void> {
  if (process.env.SHOPSENSE_DISABLE_FIRESTORE === 'true') {
    persistenceMode = 'local';
    firestoreDb = null;
    return;
  }

  const projectId = process.env.FIREBASE_PROJECT_ID?.trim();
  const clientEmail = process.env.FIREBASE_CLIENT_EMAIL?.trim();
  const privateKey = process.env.FIREBASE_PRIVATE_KEY?.replace(/\\n/g, '\n').trim();

  if (!projectId || !clientEmail || !privateKey) {
    persistenceMode = 'local';
    return;
  }

  try {
    const pkgName = 'firebase-admin';
    const adminModule = await import(pkgName);
    const admin = adminModule.default ?? adminModule;
    if (!admin.apps.length) {
      admin.initializeApp({
        credential: admin.credential.cert({
          projectId,
          clientEmail,
          privateKey,
        }),
      });
    }
    firestoreDb = admin.firestore() as FirestoreLike;
    persistenceMode = 'firestore';
  } catch (err) {
    console.warn('Firestore initialization unavailable, using local atomic persistence:', err);
    firestoreDb = null;
    persistenceMode = 'local';
  }
}

export async function initStorage(): Promise<void> {
  const storeFile = getStoreFilePath();
  if (initializedPath === storeFile) return;

  await initFirestoreIfConfigured();

  if (persistenceMode === 'firestore' && firestoreDb) {
    try {
      const demoDoc = await firestoreDb.collection('shopsense_workspaces').doc('demo').get();
      const freshDoc = await firestoreDb.collection('shopsense_workspaces').doc('fresh').get();
      if (demoDoc.exists && freshDoc.exists) {
        memoryStore = {
          demo: demoDoc.data() as WorkspaceState,
          fresh: freshDoc.data() as WorkspaceState,
          freshTenants: {},
        };
      } else {
        memoryStore = createInitialStore();
        await persistWorkspace('demo');
        await persistWorkspace('fresh');
      }
      initializedPath = storeFile;
      return;
    } catch (err) {
      console.warn('Firestore read failed, falling back to local file persistence:', err);
      persistenceMode = 'local';
      firestoreDb = null;
    }
  }

  try {
    await fs.mkdir(path.dirname(storeFile), { recursive: true });
    const raw = await fs.readFile(storeFile, 'utf-8');
    const parsed = JSON.parse(raw) as Partial<StoreData>;
    const defaults = createInitialStore();
    memoryStore = {
      demo: parsed.demo ?? defaults.demo,
      fresh: parsed.fresh ?? defaults.fresh,
      freshTenants: parsed.freshTenants ?? {},
    };
  } catch {
    memoryStore = createInitialStore();
    await persistLocal();
  }
  initializedPath = storeFile;
}

async function persistLocal(): Promise<void> {
  const storeFile = getStoreFilePath();
  await fs.mkdir(path.dirname(storeFile), { recursive: true });
  const tmpFile = `${storeFile}.${process.pid}.${Date.now()}.tmp`;
  await fs.writeFile(tmpFile, JSON.stringify(memoryStore, null, 2), 'utf-8');
  await fs.rename(tmpFile, storeFile);
}

async function persistWorkspace(mode: WorkspaceMode, tenantId?: string): Promise<void> {
  writeQueue = writeQueue.then(async () => {
    if (persistenceMode === 'firestore' && firestoreDb) {
      if (mode === 'fresh' && tenantId) {
        const docState = memoryStore.freshTenants?.[tenantId] ?? memoryStore.fresh;
        await firestoreDb.collection('shopsense_workspaces').doc(`fresh_${tenantId}`).set(docState);
      } else {
        await firestoreDb.collection('shopsense_workspaces').doc(mode).set(memoryStore[mode]);
      }
    } else {
      await persistLocal();
    }
  });
  await writeQueue;
}

export function getPersistenceMode(): 'firestore' | 'local' {
  return persistenceMode;
}

export async function getWorkspace(
  mode: WorkspaceMode,
  tenantId?: string
): Promise<WorkspaceState> {
  await initStorage();
  if (mode === 'fresh' && tenantId) {
    memoryStore.freshTenants ??= {};
    if (!memoryStore.freshTenants[tenantId]) {
      const keys = Object.keys(memoryStore.freshTenants);
      if (keys.length >= 200) {
        delete memoryStore.freshTenants[keys[0]];
      }
      memoryStore.freshTenants[tenantId] = createFreshState();
    }
    return memoryStore.freshTenants[tenantId];
  }
  return memoryStore[mode];
}

export async function saveWorkspace(
  mode: WorkspaceMode,
  state: WorkspaceState,
  tenantId?: string
): Promise<void> {
  await initStorage();
  if (mode === 'fresh' && tenantId) {
    memoryStore.freshTenants ??= {};
    memoryStore.freshTenants[tenantId] = state;
  } else {
    memoryStore[mode] = state;
  }
  await persistWorkspace(mode, tenantId);
}

export async function resetDemoWorkspace(
  preset: DemoPresetId = 'kirana'
): Promise<WorkspaceState> {
  await initStorage();
  const presetLabel =
    preset === 'bakery' ? 'Bakery' : preset === 'pharmacy' ? 'Pharmacy' : 'Kirana';
  memoryStore.demo = {
    products: createDemoProducts(preset),
    settings: getDefaultDemoSettings(preset),
    demoPreset: preset,
    activities: [
      {
        id: `act-${Date.now()}`,
        action: 'reset',
        description: `Loaded ${presetLabel} demo store inventory`,
        timestamp: new Date().toISOString(),
      },
    ],
  };
  await persistWorkspace('demo');
  return memoryStore.demo;
}

export async function clearFreshWorkspace(tenantId?: string): Promise<WorkspaceState> {
  await initStorage();
  const current = await getWorkspace('fresh', tenantId);
  const nextState: WorkspaceState = {
    products: [],
    settings: current.settings ?? getDefaultFreshSettings(),
    pinHash: current.pinHash,
    activities: [
      {
        id: `act-${Date.now()}`,
        action: 'reset',
        description: 'Cleared shop inventory for a fresh start',
        timestamp: new Date().toISOString(),
      },
    ],
  };
  await saveWorkspace('fresh', nextState, tenantId);
  return nextState;
}

export function appendActivity(
  state: WorkspaceState,
  action: ActivityEntry['action'],
  description: string
): ActivityEntry[] {
  const entry: ActivityEntry = {
    id: `act-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    action,
    description,
    timestamp: new Date().toISOString(),
  };
  return [entry, ...state.activities].slice(0, 25);
}
