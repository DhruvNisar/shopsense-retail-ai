import {
  AlertTriangle,
  ArrowRight,
  Megaphone,
  PackagePlus,
  Sparkles,
  TrendingDown,
} from 'lucide-react';
import type { ActivityEntry, ShopSettings, TriageResult, UiLanguage } from '../../shared/types';
import { formatINR } from '../lib/format';
import { getDictionary } from '../lib/i18n';

interface OverviewPageProps {
  settings: ShopSettings;
  triage: TriageResult;
  activities: ActivityEntry[];
  uiLang?: UiLanguage;
  onAddInventory: () => void;
  onNavigate: (tab: 'inventory' | 'intelligence' | 'promo' | 'reports') => void;
  onPromoteProduct: (productId: string) => void;
  onPromoteBundle?: (bundleId: string) => void;
}

export function OverviewPage({
  settings,
  triage,
  activities,
  uiLang = 'en',
  onAddInventory,
  onNavigate,
  onPromoteProduct,
  onPromoteBundle,
}: OverviewPageProps) {
  const { summary, clearance, restock, bundles } = triage;
  const d = getDictionary(uiLang);
  const ov = d.overview;

  const attentionCount = summary.urgentClearanceCount + summary.lowStockCount;
  const totalCategorized = Math.max(summary.totalItems, 1);
  const healthyPct = Math.round((summary.healthyCount / totalCategorized) * 100);
  const riskPct = Math.round(
    ((summary.expiringCount + summary.excessCount) / totalCategorized) * 100
  );
  const lowPct = Math.max(0, 100 - healthyPct - riskPct);

  const healthBadgeClass =
    summary.healthLabel === 'Optimal'
      ? 'badge badge-healthy'
      : summary.healthLabel === 'Attention Needed'
        ? 'badge badge-amber'
        : 'badge badge-critical';

  const ringRadius = 38;
  const ringCirc = 2 * Math.PI * ringRadius;
  const ringDash = (summary.healthScore / 100) * ringCirc;

  return (
    <div>
      {/* Midnight Indigo Hero Command Deck */}
      <section className="hero-deck" aria-label={ov.title}>
        <div>
          <p
            style={{
              margin: '0 0 6px',
              fontSize: '0.76rem',
              fontWeight: 700,
              letterSpacing: '0.1em',
              textTransform: 'uppercase',
              color: '#93c5fd',
            }}
          >
            {ov.kicker} • {settings.shopName}
          </p>
          <h1
            style={{
              fontFamily: 'var(--font-display)',
              fontSize: '2.05rem',
              fontWeight: 700,
              margin: '0 0 8px',
              lineHeight: 1.15,
              letterSpacing: '-0.03em',
            }}
          >
            {ov.title}
          </h1>
          <p style={{ margin: '0 0 20px', color: '#cbd5e1', maxWidth: 620, fontSize: '0.96rem' }}>
            {ov.subtitle}
          </p>

          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
            <button type="button" className="btn btn-accent" onClick={onAddInventory}>
              <PackagePlus size={16} /> {d.common.addProduct}
            </button>
            <button
              type="button"
              className="btn btn-secondary"
              style={{
                background: 'rgba(255,255,255,0.12)',
                borderColor: 'rgba(255,255,255,0.24)',
                color: '#ffffff',
              }}
              onClick={() => onNavigate('intelligence')}
            >
              <Sparkles size={16} /> {ov.askAiBtn}
            </button>
            <button
              type="button"
              className="btn btn-secondary"
              style={{
                background: 'rgba(255,255,255,0.12)',
                borderColor: 'rgba(255,255,255,0.24)',
                color: '#ffffff',
              }}
              onClick={() => onNavigate('promo')}
            >
              <Megaphone size={16} /> {ov.createPromoBtn}
            </button>
          </div>
        </div>

        {/* Circular Health Gauge Card */}
        <div
          style={{
            background: 'rgba(15, 23, 42, 0.52)',
            border: '1px solid rgba(255, 255, 255, 0.16)',
            borderRadius: '14px',
            padding: '18px 22px',
            display: 'flex',
            alignItems: 'center',
            gap: 18,
            zIndex: 1,
          }}
        >
          <svg width="96" height="96" viewBox="0 0 96 96" aria-hidden="true">
            <circle
              cx="48"
              cy="48"
              r={ringRadius}
              fill="none"
              stroke="rgba(255,255,255,0.14)"
              strokeWidth="9"
            />
            <circle
              cx="48"
              cy="48"
              r={ringRadius}
              fill="none"
              stroke={summary.healthScore >= 80 ? '#34d399' : summary.healthScore >= 55 ? '#fbbf24' : '#fb7185'}
              strokeWidth="9"
              strokeLinecap="round"
              strokeDasharray={`${ringDash} ${ringCirc}`}
              transform="rotate(-90 48 48)"
            />
            <text
              x="48"
              y="53"
              textAnchor="middle"
              style={{ fill: '#ffffff', fontFamily: 'var(--font-mono)', fontSize: '20px', fontWeight: 700 }}
            >
              {summary.healthScore}
            </text>
          </svg>
          <div>
            <div style={{ fontSize: '0.76rem', color: '#93c5fd', fontWeight: 700, textTransform: 'uppercase' }}>
              {ov.heroScoreLabel}
            </div>
            <div style={{ fontSize: '1.15rem', fontWeight: 700, margin: '4px 0' }}>
              {d.healthLabel[summary.healthLabel]}
            </div>
            <div className="mono" style={{ fontSize: '0.84rem', color: '#fde68a' }}>
              {formatINR(summary.totalValue)}
            </div>
          </div>
        </div>
      </section>

      {/* Four Primary KPI Tiles */}
      <div className="kpi-grid-4">
        <div className="kpi-card">
          <div>
            <div className="kpi-label">{ov.kpiProducts}</div>
            <div className="kpi-value">{summary.totalItems}</div>
          </div>
          <div className="kpi-sub">{ov.kpiProductsSub}</div>
        </div>

        <div className="kpi-card">
          <div>
            <div className="kpi-label">{ov.kpiUnits}</div>
            <div className="kpi-value">{summary.totalUnits.toLocaleString('en-IN')}</div>
          </div>
          <div className="kpi-sub">{ov.kpiUnitsSub}</div>
        </div>

        <div className="kpi-card">
          <div>
            <div className="kpi-label">{ov.kpiValue}</div>
            <div className="kpi-value">{formatINR(summary.totalValue)}</div>
          </div>
          <div className="kpi-sub">{ov.kpiValueSub}</div>
        </div>

        <div className="kpi-card">
          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6 }}>
              <span className="kpi-label">{ov.kpiAttention}</span>
              <span className={healthBadgeClass}>{d.healthLabel[summary.healthLabel]}</span>
            </div>
            <div
              className="kpi-value"
              style={{ color: attentionCount > 0 ? 'var(--crimson)' : 'var(--jade)' }}
            >
              {attentionCount}
            </div>
          </div>
          <div className="kpi-sub">
            {summary.urgentClearanceCount} {ov.toClear} • {summary.lowStockCount} {ov.runningLow}
          </div>
        </div>
      </div>

      {summary.totalItems === 0 ? (
        <div className="surface surface-pad" style={{ textAlign: 'center', padding: '48px 24px' }}>
          <p className="section-kicker">{ov.emptyKicker}</p>
          <h2 style={{ fontFamily: 'var(--font-display)', margin: '6px 0 10px' }}>
            {ov.emptyTitle}
          </h2>
          <p style={{ color: 'var(--ink-secondary)', maxWidth: 460, margin: '0 auto 22px' }}>
            {ov.emptySub}
          </p>
          <button type="button" className="btn btn-primary" onClick={onAddInventory}>
            <PackagePlus size={17} /> {ov.emptyBtn}
          </button>
        </div>
      ) : (
        <div className="deck-split">
          {/* Left: Today's Priority Actions */}
          <section className="surface surface-pad" aria-labelledby="todays-priorities-heading">
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 12,
                marginBottom: 16,
                flexWrap: 'wrap',
              }}
            >
              <div>
                <p className="section-kicker">{ov.prioritiesKicker}</p>
                <h2
                  id="todays-priorities-heading"
                  style={{ fontFamily: 'var(--font-display)', fontSize: '1.3rem', margin: 0 }}
                >
                  {ov.prioritiesTitle}
                </h2>
              </div>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => onNavigate('intelligence')}
              >
                {ov.seeAllAi} <ArrowRight size={14} />
              </button>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              {clearance.slice(0, 3).map((item) => (
                <div key={item.productId} className="priority-row urgent">
                  <div style={{ flex: '1 1 260px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                      <AlertTriangle size={15} color="#e11d48" />
                      <span className="badge badge-critical">{ov.urgentTag}</span>
                      <strong style={{ fontSize: '0.98rem' }}>{item.productName}</strong>
                    </div>
                    <p style={{ margin: '5px 0 2px', color: 'var(--ink-primary)', fontSize: '0.88rem' }}>
                      {item.reason}
                    </p>
                    <p style={{ margin: 0, color: 'var(--ink-secondary)', fontSize: '0.84rem' }}>
                      <strong>{ov.recommendedAction}</strong> {item.suggestedAction}
                    </p>
                  </div>
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    onClick={() => onPromoteProduct(item.productId)}
                  >
                    {ov.createClearanceOffer}
                  </button>
                </div>
              ))}

              {restock.slice(0, 2).map((alert) => (
                <div key={alert.productId} className="priority-row restock">
                  <div style={{ flex: '1 1 260px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                      <TrendingDown size={15} color="#d97706" />
                      <span className="badge badge-amber">{ov.restockTag}</span>
                      <strong style={{ fontSize: '0.98rem' }}>{alert.productName}</strong>
                    </div>
                    <p style={{ margin: '5px 0 0', color: 'var(--ink-secondary)', fontSize: '0.86rem' }}>
                      {alert.explanation} (+{alert.suggestedReorderQty} {d.common.units})
                    </p>
                  </div>
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() => onNavigate('intelligence')}
                  >
                    {ov.viewRestockList}
                  </button>
                </div>
              ))}

              {bundles.slice(0, 2).map((bundle) => (
                <div key={bundle.id} className="priority-row opportunity">
                  <div style={{ flex: '1 1 260px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                      <Sparkles size={15} color="#059669" />
                      <span className="badge badge-healthy">{ov.comboTag}</span>
                      <strong style={{ fontSize: '0.98rem' }}>{bundle.title}</strong>
                    </div>
                    <p style={{ margin: '5px 0 0', color: 'var(--ink-secondary)', fontSize: '0.86rem' }}>
                      {bundle.productNames.join(' + ')} ({formatINR(bundle.combinedOriginalPrice)})
                    </p>
                  </div>
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() =>
                      onPromoteBundle ? onPromoteBundle(bundle.id) : onNavigate('promo')
                    }
                  >
                    {ov.createBundleOffer}
                  </button>
                </div>
              ))}
            </div>
          </section>

          {/* Right Column: Shelf Balance + Store Activity Feed */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
            <section className="surface surface-pad">
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  marginBottom: 12,
                }}
              >
                <div>
                  <p className="section-kicker">{ov.shelfBalanceKicker}</p>
                  <h2 style={{ fontFamily: 'var(--font-display)', fontSize: '1.16rem', margin: 0 }}>
                    {ov.shelfBalanceTitle}
                  </h2>
                </div>
                <span className={healthBadgeClass}>{summary.healthScore} / 100</span>
              </div>

              <div
                aria-label={ov.shelfBalanceTitle}
                style={{
                  display: 'flex',
                  height: 12,
                  borderRadius: 999,
                  overflow: 'hidden',
                  background: 'var(--bg-subtle)',
                  marginBottom: 14,
                }}
              >
                <div style={{ width: `${healthyPct}%`, background: 'var(--jade)' }} />
                <div style={{ width: `${lowPct}%`, background: 'var(--saffron)' }} />
                <div style={{ width: `${riskPct}%`, background: 'var(--crimson)' }} />
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 8, fontSize: '0.84rem' }}>
                <div>
                  <span style={{ color: 'var(--jade)', fontWeight: 700 }}>● {ov.healthyLbl}:</span>{' '}
                  <strong>{summary.healthyCount}</strong>
                </div>
                <div>
                  <span style={{ color: 'var(--saffron)', fontWeight: 700 }}>● {ov.lowLbl}:</span>{' '}
                  <strong>{summary.lowStockCount}</strong>
                </div>
                <div>
                  <span style={{ color: 'var(--crimson)', fontWeight: 700 }}>● {ov.clearSoonLbl}:</span>{' '}
                  <strong>{summary.expiringCount + summary.excessCount}</strong>
                </div>
              </div>
            </section>

            <section className="surface surface-pad">
              <p className="section-kicker">{ov.recentKicker}</p>
              <h2
                style={{
                  fontFamily: 'var(--font-display)',
                  fontSize: '1.16rem',
                  margin: '0 0 12px',
                }}
              >
                {ov.recentTitle}
              </h2>
              {activities.length === 0 ? (
                <p style={{ fontSize: '0.88rem', color: 'var(--ink-muted)', margin: 0 }}>
                  {ov.noRecentUpdates}
                </p>
              ) : (
                <ul
                  style={{
                    listStyle: 'none',
                    padding: 0,
                    margin: 0,
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 10,
                  }}
                >
                  {activities.slice(0, 5).map((act) => (
                    <li
                      key={act.id}
                      style={{
                        fontSize: '0.88rem',
                        paddingBottom: 9,
                        borderBottom: '1px solid var(--border-light)',
                      }}
                    >
                      <div style={{ color: 'var(--ink-primary)', fontWeight: 500 }}>
                        {act.description}
                      </div>
                      <div className="mono" style={{ fontSize: '0.76rem', color: 'var(--ink-muted)' }}>
                        {new Date(act.timestamp).toLocaleString('en-IN', {
                          day: '2-digit',
                          month: 'short',
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>
        </div>
      )}
    </div>
  );
}
