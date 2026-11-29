import { useState } from 'react';
import { Lock, ShieldCheck, Unlock } from 'lucide-react';
import type { UiDictionary } from '../lib/i18n';

interface PasscodeCardProps {
  strings: UiDictionary['settings'];
  pinProtected: boolean;
  pinUnlocked: boolean;
  onSetPin: (pin: string | null) => Promise<void>;
  onUnlockPin: (pin: string) => Promise<void>;
  onLockPin: () => Promise<void>;
}

export function PasscodeCard({
  strings,
  pinProtected,
  pinUnlocked,
  onSetPin,
  onUnlockPin,
  onLockPin,
}: PasscodeCardProps) {
  const [pinInput, setPinInput] = useState('');
  const [pinBusy, setPinBusy] = useState(false);

  return (
    <div className="surface surface-pad">
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: 8,
          marginBottom: 8,
        }}
      >
        <h2
          style={{
            fontFamily: 'var(--font-display)',
            fontSize: '1.15rem',
            margin: 0,
            display: 'flex',
            alignItems: 'center',
            gap: 8,
          }}
        >
          <ShieldCheck size={18} color="#2563eb" aria-hidden="true" /> {strings.securityHeading}
        </h2>
        <span
          className={
            !pinProtected
              ? 'badge badge-neutral'
              : pinUnlocked
                ? 'badge badge-healthy'
                : 'badge badge-critical'
          }
        >
          {!pinProtected
            ? strings.noPinBadge
            : pinUnlocked
              ? strings.unlockedBadge
              : strings.lockedBadge}
        </span>
      </div>
      <p style={{ fontSize: '0.86rem', color: 'var(--ink-secondary)', margin: '0 0 12px' }}>
        {strings.securityDesc}
      </p>

      <div className="field" style={{ marginBottom: 10 }}>
        <label htmlFor="shop-pin-input">{strings.pinLabel}</label>
        <input
          id="shop-pin-input"
          type="password"
          inputMode="numeric"
          className="input mono"
          value={pinInput}
          onChange={(e) => setPinInput(e.target.value)}
          placeholder={strings.pinPlaceholder}
          maxLength={8}
        />
      </div>

      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
        {pinProtected && !pinUnlocked ? (
          <button
            type="button"
            className="btn btn-primary btn-sm"
            disabled={pinBusy || !pinInput.trim()}
            onClick={async () => {
              setPinBusy(true);
              try {
                await onUnlockPin(pinInput);
                setPinInput('');
              } finally {
                setPinBusy(false);
              }
            }}
          >
            <Unlock size={14} /> {strings.unlockBtn}
          </button>
        ) : (
          <button
            type="button"
            className="btn btn-primary btn-sm"
            disabled={pinBusy || !pinInput.trim()}
            onClick={async () => {
              setPinBusy(true);
              try {
                await onSetPin(pinInput);
                setPinInput('');
              } finally {
                setPinBusy(false);
              }
            }}
          >
            <Lock size={14} /> {strings.setPinBtn}
          </button>
        )}

        {pinProtected && pinUnlocked && (
          <>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              disabled={pinBusy}
              onClick={async () => {
                setPinBusy(true);
                try {
                  await onLockPin();
                } finally {
                  setPinBusy(false);
                }
              }}
            >
              <Lock size={14} /> {strings.lockBtn}
            </button>
            <button
              type="button"
              className="btn btn-danger btn-sm"
              disabled={pinBusy}
              onClick={async () => {
                setPinBusy(true);
                try {
                  await onSetPin(null);
                } finally {
                  setPinBusy(false);
                }
              }}
            >
              {strings.removePinBtn}
            </button>
          </>
        )}
      </div>
    </div>
  );
}
