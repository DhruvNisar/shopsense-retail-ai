import { useMemo } from 'react';
import { Download } from 'lucide-react';
import type { Product, ShopSettings, TriageResult, UiLanguage } from '../../shared/types';
import { downloadCsv, formatINR, formatIndianDate } from '../lib/format';
import { getDictionary } from '../lib/i18n';

interface ReportsPageProps {
  products: Product[];
  triage: TriageResult;
  settings: ShopSettings;
  uiLang: UiLanguage;
}

export function ReportsPage({ products, triage, settings, uiLang }: ReportsPageProps) {
  const { summary, clearance, restock, bundles } = triage;
  const d = getDictionary(uiLang);
  const rp = d.reports;

  const categoryBreakdown = useMemo(() => {
    const map = new Map<string, { items: number; units: number; value: number }>();
    for (const p of products) {
      const cur = map.get(p.category) ?? { items: 0, units: 0, value: 0 };
      cur.items += 1;
      cur.units += p.quantity;
      cur.value += p.quantity * p.unitPrice;
      map.set(p.category, cur);
    }
    return Array.from(map.entries())
      .map(([category, data]) => ({ category, ...data }))
      .sort((a, b) => b.value - a.value);
  }, [products]);

  const clearanceValue = useMemo(
    () => clearance.reduce((sum, c) => sum + c.quantity * c.unitPrice, 0),
    [clearance]
  );

  const maxCatValue = Math.max(...categoryBreakdown.map((c) => c.value), 1);

  const totalCount = Math.max(summary.totalItems, 1);
  const healthyPct = (summary.healthyCount / totalCount) * 100;
  const riskPct = ((summary.expiringCount + summary.excessCount) / totalCount) * 100;
  const lowPct = Math.max(0, 100 - healthyPct - riskPct);

  const radius = 44;
  const circumference = 2 * Math.PI * radius;
  const healthyArc = (healthyPct / 100) * circumference;
  const riskArc = (riskPct / 100) * circumference;
  const lowArc = (lowPct / 100) * circumference;

  const handleExportCsv = () => {
    downloadCsv(
      `${settings.shopName.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-inventory-report.csv`,
      [
        'SKU',
        'Product Name',
        'Category',
        'Quantity',
        'Unit Price (INR)',
        'Stock Value (INR)',
        'Date Type',
        'Relevant Date',
        'Min Threshold',
        'Max Stock',
        'Supplier',
      ],
      products.map((p) => [
        p.sku,
        p.name,
        p.category,
        p.quantity,
        p.unitPrice,
        p.quantity * p.unitPrice,
        p.dateType,
        p.relevantDate,
        p.minThreshold,
        p.maxStock,
        p.supplierName,
      ])
    );
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <p className="section-kicker">{rp.kicker}</p>
          <h1 className="page-title">{rp.title}</h1>
          <p className="page-subtitle">
            {rp.subtitlePrefix} {settings.shopName} ({formatIndianDate(new Date().toISOString().slice(0, 10))})
          </p>
        </div>

        <button
          type="button"
          className="btn btn-primary"
          onClick={handleExportCsv}
          disabled={products.length === 0}
        >
          <Download size={16} /> {rp.exportCsvBtn}
        </button>
      </div>

      {/* Valuation & Donut Breakdown */}
      <section className="surface surface-pad" style={{ marginBottom: 22 }}>
        <p className="section-kicker">{rp.q1Kicker}</p>
        <h2 style={{ fontFamily: 'var(--font-display)', fontSize: '1.28rem', margin: '0 0 14px' }}>
          {rp.q1Title}
        </h2>

        <div className="kpi-grid" style={{ marginBottom: 18 }}>
          <div className="kpi-card">
            <div className="kpi-label">{rp.totalStockVal}</div>
            <div className="kpi-value">{formatINR(summary.totalValue)}</div>
            <div className="kpi-sub">
              {summary.totalItems} SKUs • {summary.totalUnits.toLocaleString('en-IN')} {d.common.units}
            </div>
          </div>

          <div className="kpi-card">
            <div className="kpi-label">{rp.clearanceVal}</div>
            <div
              className="kpi-value"
              style={{ color: clearanceValue > 0 ? 'var(--crimson)' : 'var(--jade)' }}
            >
              {formatINR(clearanceValue)}
            </div>
            <div className="kpi-sub">{clearance.length} flagged SKU(s)</div>
          </div>

          <div className="kpi-card">
            <div className="kpi-label">{rp.shelfHealth}</div>
            <div className="kpi-value">{summary.healthScore} / 100</div>
            <div className="kpi-sub">{d.healthLabel[summary.healthLabel]}</div>
          </div>
        </div>

        {summary.totalItems > 0 && (
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 24,
              flexWrap: 'wrap',
              padding: '14px 16px',
              background: 'var(--bg-subtle)',
              border: '1px solid var(--border-light)',
              borderRadius: '12px',
            }}
          >
            <svg width="112" height="112" viewBox="0 0 112 112" role="img" aria-label={rp.shelfHealth}>
              <circle cx="56" cy="56" r={radius} fill="none" stroke="#dbeafe" strokeWidth="14" />
              <circle
                cx="56"
                cy="56"
                r={radius}
                fill="none"
                stroke="#059669"
                strokeWidth="14"
                strokeDasharray={`${healthyArc} ${circumference}`}
                transform="rotate(-90 56 56)"
              />
              <circle
                cx="56"
                cy="56"
                r={radius}
                fill="none"
                stroke="#e11d48"
                strokeWidth="14"
                strokeDasharray={`${riskArc} ${circumference}`}
                strokeDashoffset={-healthyArc}
                transform="rotate(-90 56 56)"
              />
              <circle
                cx="56"
                cy="56"
                r={radius}
                fill="none"
                stroke="#d97706"
                strokeWidth="14"
                strokeDasharray={`${lowArc} ${circumference}`}
                strokeDashoffset={-(healthyArc + riskArc)}
                transform="rotate(-90 56 56)"
              />
              <text
                x="56"
                y="60"
                textAnchor="middle"
                style={{ fontFamily: 'var(--font-mono)', fontSize: '15px', fontWeight: 700, fill: 'var(--ink-primary)' }}
              >
                {summary.healthScore}%
              </text>
            </svg>

            <div style={{ display: 'grid', gap: 6, fontSize: '0.9rem' }}>
              <div>
                <span style={{ display: 'inline-block', width: 10, height: 10, background: '#059669', borderRadius: 3, marginRight: 8 }} />
                <strong>{summary.healthyCount}</strong> {d.overview.healthyLbl}
              </div>
              <div>
                <span style={{ display: 'inline-block', width: 10, height: 10, background: '#e11d48', borderRadius: 3, marginRight: 8 }} />
                <strong>{summary.expiringCount + summary.excessCount}</strong> {d.overview.clearSoonLbl}
              </div>
              <div>
                <span style={{ display: 'inline-block', width: 10, height: 10, background: '#d97706', borderRadius: 3, marginRight: 8 }} />
                <strong>{summary.lowStockCount}</strong> {d.overview.lowLbl}
              </div>
            </div>
          </div>
        )}
      </section>

      {/* Category Capital Bars */}
      <section className="surface surface-pad" style={{ marginBottom: 22 }}>
        <p className="section-kicker">{rp.q2Kicker}</p>
        <h2 style={{ fontFamily: 'var(--font-display)', fontSize: '1.28rem', margin: '0 0 6px' }}>
          {rp.q2Title}
        </h2>
        <p style={{ margin: '0 0 18px', fontSize: '0.9rem', color: 'var(--ink-secondary)' }}>
          {rp.q2Sub}
        </p>

        {categoryBreakdown.length === 0 ? (
          <p style={{ color: 'var(--ink-muted)', margin: 0 }}>{rp.q3Empty}</p>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            {categoryBreakdown.map((c) => {
              const pct = Math.round((c.value / maxCatValue) * 100);
              return (
                <div key={c.category}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.9rem', marginBottom: 6, gap: 10, flexWrap: 'wrap' }}>
                    <strong>{c.category}</strong>
                    <span className="mono">
                      {formatINR(c.value)} • {c.units} {d.common.units} ({c.items})
                    </span>
                  </div>
                  <div style={{ height: 10, background: 'var(--bg-subtle)', borderRadius: 999, overflow: 'hidden' }}>
                    <div style={{ width: `${pct}%`, height: '100%', background: 'var(--brand)', borderRadius: 999 }} />
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Clearance & Replenishment Lists */}
      <div className="two-col" style={{ marginBottom: 22 }}>
        <section className="surface surface-pad">
          <p className="section-kicker">{rp.q3Kicker}</p>
          <h2 style={{ fontFamily: 'var(--font-display)', fontSize: '1.2rem', margin: '0 0 12px' }}>
            {rp.q3Title}
          </h2>
          {clearance.length === 0 ? (
            <p style={{ color: 'var(--ink-secondary)', margin: 0 }}>{rp.q3Empty}</p>
          ) : (
            <ul style={{ margin: 0, paddingLeft: 18, display: 'grid', gap: 8, fontSize: '0.9rem' }}>
              {clearance.map((c) => (
                <li key={c.productId}>
                  <strong>{c.productName}</strong> — {c.quantity} ({formatINR(c.quantity * c.unitPrice)})
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="surface surface-pad">
          <p className="section-kicker">{rp.q4Kicker}</p>
          <h2 style={{ fontFamily: 'var(--font-display)', fontSize: '1.2rem', margin: '0 0 12px' }}>
            {rp.q4Title}
          </h2>
          {restock.length === 0 ? (
            <p style={{ color: 'var(--ink-secondary)', margin: 0 }}>{rp.q4Empty}</p>
          ) : (
            <ul style={{ margin: 0, paddingLeft: 18, display: 'grid', gap: 8, fontSize: '0.9rem' }}>
              {restock.map((r) => (
                <li key={r.productId}>
                  <strong>{r.productName}</strong> — {r.currentStock}/{r.minThreshold} (+{r.suggestedReorderQty})
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <section className="surface surface-pad">
        <p className="section-kicker">{rp.q5Kicker}</p>
        <h2 style={{ fontFamily: 'var(--font-display)', fontSize: '1.2rem', margin: '0 0 12px' }}>
          {rp.q5Title}
        </h2>
        <ol style={{ margin: 0, paddingLeft: 20, display: 'grid', gap: 8, fontSize: '0.92rem' }}>
          <li>
            {clearance.length > 0
              ? `${clearance[0].productName} (${clearance.length} flagged)`
              : rp.q3Empty}
          </li>
          <li>
            {restock.length > 0
              ? `${restock[0].productName} (+${restock[0].suggestedReorderQty} ${d.common.units})`
              : rp.q4Empty}
          </li>
          <li>
            {bundles.length > 0 ? bundles[0].title : d.intelligence.bundlesEmpty}
          </li>
        </ol>
      </section>
    </div>
  );
}
