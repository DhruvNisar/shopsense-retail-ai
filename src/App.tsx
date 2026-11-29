import { Suspense, lazy, useCallback, useEffect, useMemo, useState } from 'react';
import {
  BarChart3,
  Boxes,
  LayoutDashboard,
  Megaphone,
  Moon,
  Settings,
  Sparkles,
  Sun,
} from 'lucide-react';
import { getProductStatus, runDeterministicTriage } from '../shared/triage';
import type {
  ActivityEntry,
  Product,
  ProductInput,
  ShopSettings,
  TriageResult,
  UiLanguage,
  WorkspaceMode,
} from '../shared/types';
import { ConfirmDialog } from './components/ConfirmDialog';
import { ProductDetailModal } from './components/ProductDetailModal';
import { ProductModal } from './components/ProductModal';
import { ShopSenseLogo } from './components/ShopSenseLogo';
import { api } from './lib/api';
import type { parseCsvText } from './lib/format';
import { useDictionary } from './lib/i18n';
import { OverviewPage } from './pages/OverviewPage';

const InventoryPage = lazy(() =>
  import('./pages/InventoryPage').then((m) => ({ default: m.InventoryPage }))
);
const StockIntelligencePage = lazy(() =>
  import('./pages/StockIntelligencePage').then((m) => ({ default: m.StockIntelligencePage }))
);
const PromoStudioPage = lazy(() =>
  import('./pages/PromoStudioPage').then((m) => ({ default: m.PromoStudioPage }))
);
const ReportsPage = lazy(() =>
  import('./pages/ReportsPage').then((m) => ({ default: m.ReportsPage }))
);
const SettingsPage = lazy(() =>
  import('./pages/SettingsPage').then((m) => ({ default: m.SettingsPage }))
);

type NavTab = 'overview' | 'inventory' | 'intelligence' | 'promo' | 'reports' | 'settings';

interface ToastItem {
  id: number;
  message: string;
  type: 'success' | 'error';
}

const DEFAULT_SETTINGS: ShopSettings = {
  shopName: 'Annapurna Kirana & Daily Needs',
  locality: 'Indiranagar, Bengaluru',
  expiryWarningDays: 5,
  excessStockMultiplier: 1.5,
  defaultMinThreshold: 10,
  currency: 'INR',
};

export function App() {
  const [mode, setMode] = useState<WorkspaceMode>(() => {
    const saved = localStorage.getItem('shopsense_mode');
    return saved === 'fresh' ? 'fresh' : 'demo';
  });
  const [uiLang, setUiLang] = useState<UiLanguage>(() => {
    const saved = localStorage.getItem('shopsense_lang');
    return saved === 'hi' || saved === 'mr' ? saved : 'en';
  });
  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    const saved = localStorage.getItem('shopsense_theme');
    return saved === 'dark' ? 'dark' : 'light';
  });
  const [demoPreset, setDemoPreset] = useState<'kirana' | 'bakery' | 'pharmacy'>('kirana');
  const [tab, setTab] = useState<NavTab>('overview');

  const [products, setProducts] = useState<Product[]>([]);
  const [settings, setSettings] = useState<ShopSettings>(DEFAULT_SETTINGS);
  const [activities, setActivities] = useState<ActivityEntry[]>([]);
  const [geminiConfigured, setGeminiConfigured] = useState(false);
  const [persistenceMode, setPersistenceMode] = useState<'firestore' | 'local'>('local');
  const [pinProtected, setPinProtected] = useState(false);
  const [pinUnlocked, setPinUnlocked] = useState(true);

  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [aiTriage, setAiTriage] = useState<TriageResult | null>(null);
  const [loadingAi, setLoadingAi] = useState(false);

  const [productModalOpen, setProductModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [viewingProduct, setViewingProduct] = useState<Product | null>(null);

  const [confirmState, setConfirmState] = useState<
    | { kind: 'delete'; product: Product }
    | { kind: 'resetDemo' }
    | { kind: 'clearFresh' }
    | null
  >(null);
  const [confirmBusy, setConfirmBusy] = useState(false);

  const [promoTarget, setPromoTarget] = useState<{
    type: 'product' | 'bundle';
    id: string;
  } | null>(null);

  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const t = useDictionary(uiLang);

  const addToast = useCallback((message: string, type: 'success' | 'error' = 'success') => {
    const id = Date.now() + Math.random();
    setToasts((prev) => [...prev, { id, message, type }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((item) => item.id !== id));
    }, 3600);
  }, []);

  const loadWorkspace = useCallback(async (targetMode: WorkspaceMode) => {
    setLoading(true);
    setLoadError(null);
    try {
      const data = await api.getWorkspace(targetMode);
      setProducts(data.products);
      setSettings(data.settings);
      setActivities(data.activities);
      setGeminiConfigured(data.geminiConfigured);
      setPersistenceMode(data.persistenceMode);
      setPinProtected(Boolean(data.pinProtected));
      setPinUnlocked(data.pinUnlocked !== false);
      if (data.demoPreset) setDemoPreset(data.demoPreset);
      setAiTriage(null);
    } catch (err) {
      setLoadError((err as Error).message || 'Unable to connect to ShopSense server.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    localStorage.setItem('shopsense_mode', mode);
    void loadWorkspace(mode);
  }, [mode, loadWorkspace]);

  useEffect(() => {
    localStorage.setItem('shopsense_lang', uiLang);
    document.documentElement.lang = uiLang;
  }, [uiLang]);

  useEffect(() => {
    localStorage.setItem('shopsense_theme', theme);
    document.documentElement.setAttribute('data-theme', theme);
  }, [theme]);

  const deterministicTriage = useMemo(
    () => runDeterministicTriage(products, settings),
    [products, settings]
  );

  const effectiveTriage: TriageResult = useMemo(() => {
    if (aiTriage) return aiTriage;
    return {
      ...deterministicTriage,
      aiNarrative:
        products.length === 0
          ? 'Add products to your inventory to generate stock intelligence.'
          : `${deterministicTriage.clearance.length} clearance item(s), ${deterministicTriage.restock.length} restock alert(s), and ${deterministicTriage.bundles.length} smart bundle(s) identified.`,
      aiSource: 'fallback',
      aiNote: geminiConfigured
        ? 'Click "Refresh AI Insights" for live Gemini contextual commentary.'
        : 'Showing deterministic ShopSense retail rules.',
      generatedAt: new Date().toISOString(),
    };
  }, [aiTriage, deterministicTriage, products.length, geminiConfigured]);

  const refreshAiInsights = useCallback(async () => {
    setLoadingAi(true);
    try {
      const res = await api.getTriage(mode, true);
      setAiTriage(res);
    } catch (err) {
      addToast((err as Error).message || 'Could not refresh AI insights.', 'error');
    } finally {
      setLoadingAi(false);
    }
  }, [mode, addToast]);

  useEffect(() => {
    if (tab === 'intelligence' && !aiTriage && products.length > 0 && !loadingAi) {
      void refreshAiInsights();
    }
  }, [tab, aiTriage, products.length, loadingAi, refreshAiInsights]);

  const handleSaveProduct = async (input: ProductInput, existingId?: string) => {
    if (existingId) {
      const res = await api.updateProduct(mode, existingId, input);
      setProducts((prev) => prev.map((p) => (p.id === existingId ? res.product : p)));
      setActivities(res.activities);
      setAiTriage(null);
      addToast(`Updated ${res.product.name}`, 'success');
    } else {
      const res = await api.addProduct(mode, input);
      setProducts((prev) => [res.product, ...prev]);
      setActivities(res.activities);
      setAiTriage(null);
      addToast(`Added ${res.product.name} to inventory`, 'success');
    }
  };

  const handleAdjustStock = async (product: Product, delta: number) => {
    try {
      const res = await api.adjustStock(mode, product.id, delta);
      setProducts((prev) => prev.map((p) => (p.id === product.id ? res.product : p)));
      setActivities(res.activities);
      setAiTriage(null);
      const label =
        delta < 0
          ? `Sold ${Math.abs(delta)} unit(s) of ${res.product.name} (${res.product.quantity} left)`
          : `Restocked +${delta} unit(s) of ${res.product.name} (${res.product.quantity} now)`;
      addToast(label, 'success');
    } catch (err) {
      addToast((err as Error).message || 'Could not adjust stock.', 'error');
    }
  };

  const handleDeleteProduct = async (product: Product) => {
    try {
      const res = await api.deleteProduct(mode, product.id);
      setProducts((prev) => prev.filter((p) => p.id !== product.id));
      setActivities(res.activities);
      setAiTriage(null);
      addToast(`Removed ${product.name}`, 'success');
    } catch (err) {
      addToast((err as Error).message || 'Failed to delete product.', 'error');
    }
  };

  const handleImportCsv = async (rows: ReturnType<typeof parseCsvText>) => {
    if (rows.length === 0) {
      addToast('No valid rows found in CSV or pasted ledger.', 'error');
      return;
    }
    try {
      const res = await api.importCsvRows(mode, rows);
      setProducts(res.products);
      setActivities(res.activities);
      setAiTriage(null);
      addToast(
        `Imported ${res.importedCount} item(s)${res.skippedCount ? ` (${res.skippedCount} skipped)` : ''}`,
        'success'
      );
    } catch (err) {
      addToast((err as Error).message || 'CSV import failed.', 'error');
    }
  };

  const handleSaveSettings = async (nextSettings: ShopSettings) => {
    try {
      const res = await api.updateSettings(mode, nextSettings);
      setSettings(res.settings);
      setAiTriage(null);
      addToast('Shop settings saved.', 'success');
    } catch (err) {
      addToast((err as Error).message || 'Failed to save settings.', 'error');
    }
  };

  const handleResetDemo = async (preset: 'kirana' | 'bakery' | 'pharmacy' = demoPreset) => {
    try {
      const res = await api.resetDemo(preset);
      setDemoPreset(preset);
      if (mode === 'demo') {
        setProducts(res.products);
        setSettings(res.settings);
        setActivities(res.activities);
        setAiTriage(null);
      }
      addToast(`Loaded ${preset} demo catalog.`, 'success');
    } catch (err) {
      addToast((err as Error).message || 'Failed to reset demo.', 'error');
    }
  };

  const handleClearFresh = async () => {
    try {
      const res = await api.clearFresh();
      if (mode === 'fresh') {
        setProducts(res.products);
        setSettings(res.settings);
        setActivities(res.activities);
        setAiTriage(null);
      }
      addToast('Fresh shop inventory cleared.', 'success');
    } catch (err) {
      addToast((err as Error).message || 'Failed to clear fresh shop.', 'error');
    }
  };

  const openPromoForProduct = (productId: string) => {
    setPromoTarget({ type: 'product', id: productId });
    setTab('promo');
  };

  const openPromoForBundle = (bundleId: string) => {
    setPromoTarget({ type: 'bundle', id: bundleId });
    setTab('promo');
  };

  const urgentBadge =
    effectiveTriage.summary.urgentClearanceCount + effectiveTriage.summary.lowStockCount;

  const navItems: Array<{ id: NavTab; label: string; icon: React.ReactNode; badge?: number }> = [
    { id: 'overview', label: t.nav.overview, icon: <LayoutDashboard size={15} /> },
    { id: 'inventory', label: t.nav.inventory, icon: <Boxes size={15} /> },
    {
      id: 'intelligence',
      label: t.nav.intelligence,
      icon: <Sparkles size={15} />,
      badge: urgentBadge > 0 ? urgentBadge : undefined,
    },
    { id: 'promo', label: t.nav.promo, icon: <Megaphone size={15} /> },
    { id: 'reports', label: t.nav.reports, icon: <BarChart3 size={15} /> },
    { id: 'settings', label: t.nav.settings, icon: <Settings size={15} /> },
  ];

  const todayFormatted = new Date().toLocaleDateString(
    uiLang === 'hi' ? 'hi-IN' : uiLang === 'mr' ? 'mr-IN' : 'en-IN',
    {
      weekday: 'short',
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    }
  );

  return (
    <div className="app-shell">
      <a href="#main-content" className="skip-link">
        {t.skipToContent}
      </a>

      {/* Sticky Top Header Navigation */}
      <header className="top-nav">
        <div className="top-nav-inner">
          <div className="brand-cluster">
            <ShopSenseLogo size={40} />
            <div>
              <div className="brand-title">ShopSense</div>
              <div className="brand-sub">{t.brandSub}</div>
            </div>
          </div>

          <nav className="nav-pills" aria-label="Main navigation">
            {navItems.map((item) => (
              <button
                key={item.id}
                type="button"
                className={`nav-pill-btn ${tab === item.id ? 'active' : ''}`}
                aria-current={tab === item.id ? 'page' : undefined}
                onClick={() => setTab(item.id)}
              >
                {item.icon}
                <span>{item.label}</span>
                {item.badge !== undefined && <span className="nav-count-badge">{item.badge}</span>}
              </button>
            ))}
          </nav>

          <div className="top-controls">
            <div
              className="segmented-control"
              role="group"
              aria-label="Display language switcher"
            >
              {(
                [
                  { code: 'en', label: 'EN' },
                  { code: 'hi', label: 'हिं' },
                  { code: 'mr', label: 'म' },
                ] as const
              ).map((langOpt) => (
                <button
                  key={langOpt.code}
                  type="button"
                  className={`seg-btn ${uiLang === langOpt.code ? 'active' : ''}`}
                  onClick={() => setUiLang(langOpt.code)}
                  aria-pressed={uiLang === langOpt.code}
                >
                  {langOpt.label}
                </button>
              ))}
            </div>

            <div className="segmented-control" role="group" aria-label="Workspace mode switcher">
              <button
                type="button"
                className={`seg-btn ${mode === 'demo' ? 'active-dark' : ''}`}
                onClick={() => setMode('demo')}
              >
                {t.demoShop}
              </button>
              <button
                type="button"
                className={`seg-btn ${mode === 'fresh' ? 'active-dark' : ''}`}
                onClick={() => setMode('fresh')}
              >
                {t.myShop}
              </button>
            </div>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              style={{ padding: '6px 9px' }}
              onClick={() => setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'))}
              aria-label={t.themeToggleLabel}
              title={t.themeToggleLabel}
            >
              {theme === 'dark' ? <Sun size={15} /> : <Moon size={15} />}
            </button>
          </div>
        </div>
      </header>

      {/* Store Identity & Context Strip */}
      <div className="sub-strip">
        <div className="sub-strip-inner">
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
            <strong style={{ color: 'var(--ink-primary)' }}>{settings.shopName}</strong>
            <span style={{ color: 'var(--ink-muted)' }}>•</span>
            <span style={{ color: 'var(--ink-secondary)' }}>{settings.locality}</span>
            <span className={mode === 'demo' ? 'badge badge-amber' : 'badge badge-healthy'}>
              {mode === 'demo' ? t.demoBadge : t.liveBadge}
            </span>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <span className="mono" style={{ fontSize: '0.8rem', color: 'var(--ink-muted)' }}>
              {todayFormatted}
            </span>
            {mode === 'demo' && (
              <>
                <div className="segmented-control" role="group" aria-label="Sample store preset switcher">
                  {(
                    [
                      { id: 'kirana', label: t.presetKirana },
                      { id: 'bakery', label: t.presetBakery },
                      { id: 'pharmacy', label: t.presetPharmacy },
                    ] as const
                  ).map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      className={`seg-btn ${demoPreset === p.id ? 'active' : ''}`}
                      onClick={() => void handleResetDemo(p.id)}
                    >
                      {p.label}
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => void handleResetDemo(demoPreset)}
                >
                  {t.resetDemo}
                </button>
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  onClick={() => setMode('fresh')}
                >
                  {t.startFreshShop}
                </button>
              </>
            )}
          </div>
        </div>
      </div>

      <main id="main-content" className="page-content">
        {loading ? (
          <div className="surface surface-pad" style={{ textAlign: 'center', padding: '56px 20px' }}>
            <p style={{ margin: 0, color: 'var(--ink-secondary)' }}>{t.loadingLedger}</p>
          </div>
        ) : loadError ? (
          <div className="surface surface-pad" role="alert">
            <h2 style={{ marginTop: 0, color: 'var(--crimson)' }}>{t.connectionError}</h2>
            <p>{loadError}</p>
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => void loadWorkspace(mode)}
            >
              {t.retry}
            </button>
          </div>
        ) : (
          <Suspense
            fallback={
              <div className="surface surface-pad" style={{ textAlign: 'center', padding: '48px 20px' }}>
                <p style={{ margin: 0, color: 'var(--ink-secondary)' }}>{t.loadingLedger}</p>
              </div>
            }
          >
            {tab === 'overview' && (
              <OverviewPage
                settings={settings}
                triage={effectiveTriage}
                activities={activities}
                uiLang={uiLang}
                onAddInventory={() => {
                  setEditingProduct(null);
                  setProductModalOpen(true);
                }}
                onNavigate={(nextTab) => setTab(nextTab)}
                onPromoteProduct={openPromoForProduct}
                onPromoteBundle={openPromoForBundle}
              />
            )}

            {tab === 'inventory' && (
              <InventoryPage
                products={products}
                settings={settings}
                uiLang={uiLang}
                getStatus={(p) => getProductStatus(p, settings)}
                onAdd={() => {
                  setEditingProduct(null);
                  setProductModalOpen(true);
                }}
                onEdit={(p) => {
                  setEditingProduct(p);
                  setProductModalOpen(true);
                }}
                onDelete={(p) => setConfirmState({ kind: 'delete', product: p })}
                onView={(p) => setViewingProduct(p)}
                onAdjustStock={handleAdjustStock}
                onImportCsv={handleImportCsv}
              />
            )}

            {tab === 'intelligence' && (
              <StockIntelligencePage
                mode={mode}
                uiLang={uiLang}
                triage={effectiveTriage}
                loadingAi={loadingAi}
                onRefreshAi={() => void refreshAiInsights()}
                onPromoteProduct={openPromoForProduct}
                onPromoteBundle={openPromoForBundle}
              />
            )}

            {tab === 'promo' && (
              <PromoStudioPage
                mode={mode}
                uiLang={uiLang}
                products={products}
                bundles={effectiveTriage.bundles}
                settings={settings}
                preselectedTarget={promoTarget}
                onToast={addToast}
              />
            )}

            {tab === 'reports' && (
              <ReportsPage
                products={products}
                triage={effectiveTriage}
                settings={settings}
                uiLang={uiLang}
              />
            )}

            {tab === 'settings' && (
              <SettingsPage
                mode={mode}
                uiLang={uiLang}
                settings={settings}
                geminiConfigured={geminiConfigured}
                persistenceMode={persistenceMode}
                pinProtected={pinProtected}
                pinUnlocked={pinUnlocked}
                onSaveSettings={handleSaveSettings}
                onSwitchMode={setMode}
                onResetDemo={async () => setConfirmState({ kind: 'resetDemo' })}
                onClearFresh={async () => setConfirmState({ kind: 'clearFresh' })}
                onSetPin={async (pin) => {
                  try {
                    const res = await api.setPin(pin);
                    setPinProtected(res.pinProtected);
                    setPinUnlocked(res.pinUnlocked);
                    addToast(pin ? 'Shop passcode saved.' : 'Shop passcode removed.', 'success');
                  } catch (err) {
                    addToast((err as Error).message || 'Could not update passcode.', 'error');
                  }
                }}
                onUnlockPin={async (pin) => {
                  try {
                    const res = await api.unlockPin(pin);
                    setPinProtected(res.pinProtected);
                    setPinUnlocked(res.pinUnlocked);
                    addToast('My Shop unlocked.', 'success');
                  } catch (err) {
                    addToast((err as Error).message || 'Incorrect passcode.', 'error');
                  }
                }}
                onLockPin={async () => {
                  const res = await api.lockPin();
                  setPinProtected(res.pinProtected);
                  setPinUnlocked(res.pinUnlocked);
                  addToast('My Shop locked.', 'success');
                }}
              />
            )}
          </Suspense>
        )}
      </main>

      <ProductModal
        isOpen={productModalOpen}
        editingProduct={editingProduct}
        settings={settings}
        uiLang={uiLang}
        onClose={() => setProductModalOpen(false)}
        onSave={handleSaveProduct}
      />

      <ProductDetailModal
        product={viewingProduct}
        status={viewingProduct ? getProductStatus(viewingProduct, settings) : null}
        settings={settings}
        uiLang={uiLang}
        onClose={() => setViewingProduct(null)}
        onEdit={(p) => {
          setEditingProduct(p);
          setProductModalOpen(true);
        }}
        onPromote={openPromoForProduct}
      />

      <ConfirmDialog
        isOpen={confirmState !== null}
        danger
        busy={confirmBusy}
        title={
          confirmState?.kind === 'delete'
            ? `${t.modals.deleteTitlePrefix} ${confirmState.product.name}?`
            : confirmState?.kind === 'resetDemo'
              ? t.modals.resetTitle
              : t.modals.clearTitle
        }
        description={
          confirmState?.kind === 'delete'
            ? `${confirmState.product.name} (${confirmState.product.quantity} ${t.common.units})`
            : confirmState?.kind === 'resetDemo'
              ? t.modals.resetDesc
              : t.modals.clearDesc
        }
        confirmLabel={
          confirmState?.kind === 'delete'
            ? t.modals.deleteBtn
            : confirmState?.kind === 'resetDemo'
              ? t.modals.resetBtn
              : t.modals.clearBtn
        }
        cancelLabel={t.modals.keepItBtn}
        onCancel={() => setConfirmState(null)}
        onConfirm={async () => {
          if (!confirmState) return;
          setConfirmBusy(true);
          try {
            if (confirmState.kind === 'delete') {
              await handleDeleteProduct(confirmState.product);
            } else if (confirmState.kind === 'resetDemo') {
              await handleResetDemo();
            } else {
              await handleClearFresh();
            }
            setConfirmState(null);
          } finally {
            setConfirmBusy(false);
          }
        }}
      />

      <div className="toast-stack" role="status" aria-live="polite">
        {toasts.map((toast) => (
          <div key={toast.id} className={`toast ${toast.type}`}>
            {toast.message}
          </div>
        ))}
      </div>
    </div>
  );
}
export default App;
