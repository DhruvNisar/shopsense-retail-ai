import React from 'react';
import { Lock, Moon, Sun } from 'lucide-react';
import type { ShopSettings, UiLanguage, WorkspaceMode } from '../../shared/types';
import type { UiDictionary } from '../lib/i18n';
import { ShopSenseLogo } from './ShopSenseLogo';

export type NavTab = 'overview' | 'inventory' | 'intelligence' | 'promo' | 'reports' | 'settings';

interface NavItem {
  id: NavTab;
  label: string;
  icon: React.ReactNode;
  badge?: number;
}

interface TopNavHeaderProps {
  t: UiDictionary;
  tab: NavTab;
  setTab: (tab: NavTab) => void;
  navItems: NavItem[];
  uiLang: UiLanguage;
  setUiLang: (lang: UiLanguage) => void;
  mode: WorkspaceMode;
  setMode: (mode: WorkspaceMode) => void;
  theme: 'light' | 'dark';
  toggleTheme: () => void;
  pinProtected: boolean;
  pinUnlocked: boolean;
  onLockShop: () => void;
  settings: ShopSettings;
  todayFormatted: string;
  demoPreset: 'kirana' | 'bakery' | 'pharmacy';
  onResetDemo: (preset: 'kirana' | 'bakery' | 'pharmacy') => void;
}

/**
 * Sticky application header and store context strip handling navigation tabs,
 * EN/HI/MR locale toggles, Demo/My Shop switching, quick lock, and light/dark theme.
 */
export function TopNavHeader({
  t,
  tab,
  setTab,
  navItems,
  uiLang,
  setUiLang,
  mode,
  setMode,
  theme,
  toggleTheme,
  pinProtected,
  pinUnlocked,
  onLockShop,
  settings,
  todayFormatted,
  demoPreset,
  onResetDemo,
}: TopNavHeaderProps) {
  return (
    <>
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
            <div className="segmented-control" role="group" aria-label="Display language switcher">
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

            {mode === 'fresh' && pinProtected && pinUnlocked && (
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                style={{ padding: '6px 10px' }}
                onClick={onLockShop}
                aria-label="Lock My Shop"
                title="Lock My Shop"
              >
                <Lock size={14} aria-hidden="true" />
              </button>
            )}

            <button
              type="button"
              className="btn btn-secondary btn-sm"
              style={{ padding: '6px 9px' }}
              onClick={toggleTheme}
              aria-label={t.themeToggleLabel}
              title={t.themeToggleLabel}
            >
              {theme === 'dark' ? <Sun size={15} /> : <Moon size={15} />}
            </button>
          </div>
        </div>
      </header>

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
                      onClick={() => onResetDemo(p.id)}
                    >
                      {p.label}
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => onResetDemo(demoPreset)}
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
    </>
  );
}
