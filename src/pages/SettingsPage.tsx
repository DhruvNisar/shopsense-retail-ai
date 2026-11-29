import { useEffect, useState } from 'react';
import { RotateCcw, Save, Trash2 } from 'lucide-react';
import type { ShopSettings, UiLanguage, WorkspaceMode } from '../../shared/types';
import { validateSettingsInput } from '../../shared/validation';
import { PasscodeCard } from '../components/PasscodeCard';
import { getDictionary } from '../lib/i18n';

interface SettingsPageProps {
  mode: WorkspaceMode;
  uiLang: UiLanguage;
  settings: ShopSettings;
  geminiConfigured: boolean;
  persistenceMode: 'firestore' | 'local';
  pinProtected: boolean;
  pinUnlocked: boolean;
  onSaveSettings: (s: ShopSettings) => Promise<void>;
  onSwitchMode: (m: WorkspaceMode) => void;
  onResetDemo: () => Promise<void>;
  onClearFresh: () => Promise<void>;
  onSetPin: (pin: string | null) => Promise<void>;
  onUnlockPin: (pin: string) => Promise<void>;
  onLockPin: () => Promise<void>;
}

export function SettingsPage({
  mode,
  uiLang,
  settings,
  geminiConfigured,
  persistenceMode,
  pinProtected,
  pinUnlocked,
  onSaveSettings,
  onSwitchMode,
  onResetDemo,
  onClearFresh,
  onSetPin,
  onUnlockPin,
  onLockPin,
}: SettingsPageProps) {
  const d = getDictionary(uiLang);
  const sg = d.settings;

  const [form, setForm] = useState<ShopSettings>(settings);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setForm(settings);
    setErrors({});
  }, [settings]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const check = validateSettingsInput(form);
    if (!check.valid || !check.data) {
      setErrors(check.errors);
      return;
    }
    setSaving(true);
    setErrors({});
    try {
      await onSaveSettings(check.data);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <p className="section-kicker">{sg.kicker}</p>
          <h1 className="page-title">{sg.title}</h1>
          <p className="page-subtitle">{sg.subtitle}</p>
        </div>
      </div>

      <div className="two-col">
        <form className="surface surface-pad" onSubmit={handleSubmit} noValidate>
          <h2 style={{ fontFamily: 'var(--font-display)', fontSize: '1.2rem', margin: '0 0 16px' }}>
            {sg.rulesHeading}
          </h2>

          <div className="form-grid">
            <div className="field full">
              <label htmlFor="set-shop-name">{sg.shopNameLbl}</label>
              <input
                id="set-shop-name"
                className="input"
                type="text"
                value={form.shopName}
                aria-invalid={Boolean(errors.shopName)}
                aria-describedby={errors.shopName ? 'err-shop-name' : undefined}
                onChange={(e) => setForm({ ...form, shopName: e.target.value })}
              />
              {errors.shopName && <span id="err-shop-name" className="field-error">{errors.shopName}</span>}
            </div>

            <div className="field full">
              <label htmlFor="set-locality">{sg.localityLbl}</label>
              <input
                id="set-locality"
                className="input"
                type="text"
                value={form.locality}
                onChange={(e) => setForm({ ...form, locality: e.target.value })}
              />
            </div>

            <div className="field">
              <label htmlFor="set-expiry-days">{sg.expiryDaysLbl}</label>
              <input
                id="set-expiry-days"
                className="input mono"
                type="number"
                min={1}
                max={60}
                value={form.expiryWarningDays}
                aria-invalid={Boolean(errors.expiryWarningDays)}
                onChange={(e) => setForm({ ...form, expiryWarningDays: Number(e.target.value) })}
              />
              {errors.expiryWarningDays && <span className="field-error">{errors.expiryWarningDays}</span>}
            </div>

            <div className="field">
              <label htmlFor="set-excess-mult">{sg.excessMultLbl}</label>
              <input
                id="set-excess-mult"
                className="input mono"
                type="number"
                min={1.1}
                max={10}
                step="0.1"
                value={form.excessStockMultiplier}
                aria-invalid={Boolean(errors.excessStockMultiplier)}
                onChange={(e) => setForm({ ...form, excessStockMultiplier: Number(e.target.value) })}
              />
              {errors.excessStockMultiplier && <span className="field-error">{errors.excessStockMultiplier}</span>}
            </div>

            <div className="field">
              <label htmlFor="set-default-min">{sg.defaultMinLbl}</label>
              <input
                id="set-default-min"
                className="input mono"
                type="number"
                min={1}
                max={1000}
                value={form.defaultMinThreshold}
                aria-invalid={Boolean(errors.defaultMinThreshold)}
                onChange={(e) => setForm({ ...form, defaultMinThreshold: Number(e.target.value) })}
              />
              {errors.defaultMinThreshold && <span className="field-error">{errors.defaultMinThreshold}</span>}
            </div>
          </div>

          <div style={{ marginTop: 18 }}>
            <button type="submit" className="btn btn-primary" disabled={saving}>
              <Save size={15} aria-hidden="true" /> {saving ? sg.savingBtn : sg.saveBtn}
            </button>
          </div>
        </form>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
          <PasscodeCard
            strings={sg}
            pinProtected={pinProtected}
            pinUnlocked={pinUnlocked}
            onSetPin={onSetPin}
            onUnlockPin={onUnlockPin}
            onLockPin={onLockPin}
          />

          <div className="surface surface-pad">
            <h2 style={{ fontFamily: 'var(--font-display)', fontSize: '1.2rem', margin: '0 0 10px' }}>
              {sg.workspaceHeading}
            </h2>
            <p style={{ fontSize: '0.88rem', color: 'var(--ink-secondary)', margin: '0 0 14px' }}>
              {sg.workspaceDesc}
            </p>
            <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginBottom: 14 }}>
              <button type="button" className={mode === 'demo' ? 'btn btn-primary btn-sm' : 'btn btn-secondary btn-sm'} onClick={() => onSwitchMode('demo')}>
                {sg.exploreDemoBtn}
              </button>
              <button type="button" className={mode === 'fresh' ? 'btn btn-primary btn-sm' : 'btn btn-secondary btn-sm'} onClick={() => onSwitchMode('fresh')}>
                {sg.startFreshBtn}
              </button>
            </div>
            <div style={{ paddingTop: 12, borderTop: '1px solid var(--border-light)', display: 'flex', gap: 10, flexWrap: 'wrap' }}>
              <button type="button" className="btn btn-secondary btn-sm" onClick={onResetDemo}>
                <RotateCcw size={14} aria-hidden="true" /> {sg.resetDemoBtn}
              </button>
              <button type="button" className="btn btn-danger btn-sm" onClick={onClearFresh}>
                <Trash2 size={14} aria-hidden="true" /> {sg.clearFreshBtn}
              </button>
            </div>
          </div>

          <div className="surface surface-pad">
            <h2 style={{ fontFamily: 'var(--font-display)', fontSize: '1.15rem', margin: '0 0 12px' }}>
              {sg.connectionsHeading}
            </h2>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10, fontSize: '0.88rem' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span>{sg.geminiLbl}</span>
                <span className={geminiConfigured ? 'badge badge-healthy' : 'badge badge-amber'}>
                  {geminiConfigured ? sg.connected : sg.fallbackMode}
                </span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span>{sg.persistenceLbl}</span>
                <span className={persistenceMode === 'firestore' ? 'badge badge-healthy' : 'badge badge-brand'}>
                  {persistenceMode === 'firestore' ? sg.firestoreMode : sg.localMode}
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
