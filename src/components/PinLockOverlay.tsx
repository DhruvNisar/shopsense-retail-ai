import { useEffect, useRef, useState } from 'react';
import { Lock, Unlock } from 'lucide-react';
import type { UiDictionary } from '../lib/i18n';

interface PinLockOverlayProps {
  shopName: string;
  strings: UiDictionary['settings'];
  onUnlock: (pin: string) => Promise<boolean>;
  onSwitchToDemo: () => void;
}

/**
 * Full-screen accessible passcode gate rendered whenever My Shop is PIN-locked,
 * ensuring shop inventory and financial insights stay hidden until unlocked.
 */
export function PinLockOverlay({
  shopName,
  strings,
  onUnlock,
  onSwitchToDemo,
}: PinLockOverlayProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [pin, setPin] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!/^\d{4,8}$/.test(pin.trim())) {
      setError(strings.pinPlaceholder);
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const ok = await onUnlock(pin.trim());
      if (!ok) {
        setError('Incorrect shop passcode.');
      } else {
        setPin('');
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="shopsense-pin-lock-title"
    >
      <div className="modal-panel" style={{ maxWidth: 420 }}>
        <div className="modal-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <span
              style={{
                width: 36,
                height: 36,
                borderRadius: 10,
                background: '#1e3a8a',
                color: '#ffffff',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Lock size={18} aria-hidden="true" />
            </span>
            <div>
              <h2 id="shopsense-pin-lock-title" className="modal-title" style={{ margin: 0 }}>
                {strings.lockedBadge}
              </h2>
              <p style={{ margin: '2px 0 0', fontSize: '0.82rem', color: 'var(--ink-secondary)' }}>
                {shopName}
              </p>
            </div>
          </div>
        </div>

        <p style={{ margin: '0 0 14px', fontSize: '0.88rem', color: 'var(--ink-secondary)' }}>
          {strings.securityDesc}
        </p>

        {error && (
          <p
            role="alert"
            style={{
              margin: '0 0 12px',
              padding: '8px 12px',
              borderRadius: 10,
              background: '#fee2e2',
              color: '#991b1b',
              fontSize: '0.84rem',
              fontWeight: 600,
            }}
          >
            {error}
          </p>
        )}

        <form onSubmit={handleSubmit}>
          <div className="field" style={{ marginBottom: 14 }}>
            <label htmlFor="overlay-pin-input">{strings.pinLabel}</label>
            <input
              ref={inputRef}
              id="overlay-pin-input"
              type="password"
              inputMode="numeric"
              pattern="[0-9]*"
              maxLength={8}
              required
              value={pin}
              onChange={(e) => {
                setPin(e.target.value.replace(/\D/g, '').slice(0, 8));
                setError(null);
              }}
              placeholder={strings.pinPlaceholder}
              className="input mono"
              style={{ textAlign: 'center', letterSpacing: '0.35em', fontSize: '1.1rem' }}
            />
          </div>

          <button
            type="submit"
            className="btn btn-primary"
            style={{ width: '100%', justifyContent: 'center', marginBottom: 10 }}
            disabled={busy}
          >
            <Unlock size={15} aria-hidden="true" />
            {busy ? 'Unlocking…' : strings.unlockBtn}
          </button>
        </form>

        <button
          type="button"
          className="btn btn-secondary btn-sm"
          style={{ width: '100%', justifyContent: 'center' }}
          onClick={onSwitchToDemo}
        >
          Switch to Demo Store
        </button>
      </div>
    </div>
  );
}
