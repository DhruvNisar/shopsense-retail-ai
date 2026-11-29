import { useState } from 'react';
import {
  AlertTriangle,
  Megaphone,
  MessageSquareText,
  RefreshCw,
  Send,
  Sparkles,
  TrendingDown,
} from 'lucide-react';
import type { AdvisorResponse, TriageResult, UiLanguage, WorkspaceMode } from '../../shared/types';
import { api } from '../lib/api';
import { formatINR } from '../lib/format';
import { getDictionary } from '../lib/i18n';

interface StockIntelligencePageProps {
  mode: WorkspaceMode;
  uiLang: UiLanguage;
  triage: TriageResult;
  loadingAi: boolean;
  onRefreshAi: () => void;
  onPromoteProduct: (productId: string) => void;
  onPromoteBundle: (bundleId: string) => void;
}

export function StockIntelligencePage({
  mode,
  uiLang,
  triage,
  loadingAi,
  onRefreshAi,
  onPromoteProduct,
  onPromoteBundle,
}: StockIntelligencePageProps) {
  const { clearance, restock, bundles, aiNarrative, aiSource, aiNote } = triage;
  const d = getDictionary(uiLang);
  const st = d.intelligence;

  const [question, setQuestion] = useState('');
  const [asking, setAsking] = useState(false);
  const [advisorError, setAdvisorError] = useState<string | null>(null);
  const [advisorReply, setAdvisorReply] = useState<AdvisorResponse | null>(null);

  const urgencyMap: Record<'critical' | 'high' | 'medium', { text: string; cls: string }> = {
    critical: { text: st.actToday, cls: 'badge badge-critical' },
    high: { text: st.actWeek, cls: 'badge badge-amber' },
    medium: { text: st.monitor, cls: 'badge badge-neutral' },
  };

  const submitQuestion = async (text: string) => {
    const clean = text.trim();
    if (clean.length < 3 || asking) return;
    setQuestion(clean);
    setAsking(true);
    setAdvisorError(null);
    try {
      const reply = await api.askAdvisor(mode, clean);
      setAdvisorReply(reply);
    } catch (err) {
      setAdvisorError((err as Error).message || 'Could not reach Counter Advisor.');
    } finally {
      setAsking(false);
    }
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <p className="section-kicker">{st.kicker}</p>
          <h1 className="page-title">{st.title}</h1>
          <p className="page-subtitle">{st.subtitle}</p>
        </div>
        <button
          type="button"
          className="btn btn-secondary"
          onClick={onRefreshAi}
          disabled={loadingAi}
        >
          <RefreshCw size={15} />
          {loadingAi ? st.refreshingBtn : st.refreshBtn}
        </button>
      </div>

      {/* Store Summary Banner */}
      <div
        className="surface surface-pad"
        style={{
          marginBottom: 20,
          borderLeft: `4px solid ${aiSource === 'gemini' ? 'var(--brand)' : 'var(--saffron)'}`,
        }}
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 10,
            marginBottom: 8,
            flexWrap: 'wrap',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <Sparkles size={16} color={aiSource === 'gemini' ? '#2563eb' : '#d97706'} />
            <strong style={{ fontSize: '0.98rem' }}>{st.summaryTitle}</strong>
          </div>
          <span className={aiSource === 'gemini' ? 'badge badge-brand' : 'badge badge-amber'}>
            {aiSource === 'gemini' ? st.liveGemini : st.smartRules}
          </span>
        </div>
        <p style={{ margin: 0, color: 'var(--ink-primary)', fontSize: '0.96rem' }}>
          {aiNarrative}
        </p>
        {aiNote && (
          <p style={{ margin: '6px 0 0', fontSize: '0.82rem', color: 'var(--ink-muted)' }}>
            {aiNote}
          </p>
        )}
      </div>

      {/* Two-Column Split: Priority Triage (Left) + Docked AI Counter Advisor (Right) */}
      <div className="deck-split">
        <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
          {/* A. Clearance */}
          <section aria-labelledby="triage-clearance-heading">
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}>
              <AlertTriangle size={18} color="#e11d48" />
              <h2
                id="triage-clearance-heading"
                style={{ fontFamily: 'var(--font-display)', fontSize: '1.3rem', margin: 0 }}
              >
                {st.clearanceHeading} ({clearance.length})
              </h2>
            </div>
            <p style={{ margin: '0 0 12px', fontSize: '0.9rem', color: 'var(--ink-secondary)' }}>
              {st.clearanceSub}
            </p>

            {clearance.length === 0 ? (
              <div className="surface surface-pad" style={{ color: 'var(--ink-secondary)' }}>
                {st.clearanceEmpty}
              </div>
            ) : (
              <div style={{ display: 'grid', gap: 12 }}>
                {clearance.map((item) => {
                  const urg = urgencyMap[item.urgency];
                  return (
                    <div
                      key={item.productId}
                      className="surface surface-pad"
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'flex-start',
                        gap: 14,
                        flexWrap: 'wrap',
                      }}
                    >
                      <div style={{ flex: '1 1 280px' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                          <strong style={{ fontSize: '1.02rem' }}>{item.productName}</strong>
                          <span className={urg.cls}>{urg.text}</span>
                          <span className="mono" style={{ fontSize: '0.84rem', color: 'var(--ink-muted)' }}>
                            {item.quantity} {d.common.units} • {formatINR(item.unitPrice)}
                          </span>
                        </div>
                        <p style={{ margin: '6px 0 4px', fontSize: '0.88rem', color: 'var(--ink-secondary)' }}>
                          {item.reason}
                        </p>
                        <p style={{ margin: 0, fontSize: '0.88rem', color: 'var(--ink-primary)' }}>
                          {item.suggestedAction}
                          {item.suggestedDiscountRange && (
                            <span className="badge badge-brand" style={{ marginLeft: 8 }}>
                              {item.suggestedDiscountRange}
                              {item.discountedPriceMin != null && item.discountedPriceMax != null
                                ? ` (${formatINR(item.discountedPriceMin)}–${formatINR(item.discountedPriceMax)})`
                                : ''}
                            </span>
                          )}
                        </p>
                      </div>

                      <button
                        type="button"
                        className="btn btn-primary btn-sm"
                        onClick={() => onPromoteProduct(item.productId)}
                      >
                        <Megaphone size={14} /> {st.createOffer}
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* B. Restocking */}
          <section aria-labelledby="triage-restock-heading">
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}>
              <TrendingDown size={18} color="#d97706" />
              <h2
                id="triage-restock-heading"
                style={{ fontFamily: 'var(--font-display)', fontSize: '1.3rem', margin: 0 }}
              >
                {st.restockHeading} ({restock.length})
              </h2>
            </div>
            <p style={{ margin: '0 0 12px', fontSize: '0.9rem', color: 'var(--ink-secondary)' }}>
              {st.restockSub}
            </p>

            {restock.length === 0 ? (
              <div className="surface surface-pad" style={{ color: 'var(--ink-secondary)' }}>
                {st.restockEmpty}
              </div>
            ) : (
              <div className="two-col">
                {restock.map((r) => {
                  const fillPct = Math.min(
                    100,
                    Math.round((r.currentStock / Math.max(r.minThreshold, 1)) * 100)
                  );
                  return (
                    <div key={r.productId} className="surface surface-pad">
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                        <strong style={{ fontSize: '0.98rem' }}>{r.productName}</strong>
                        <span className="badge badge-amber">{st.reorderTag}</span>
                      </div>
                      <div
                        style={{
                          height: 8,
                          background: 'var(--bg-subtle)',
                          borderRadius: 999,
                          overflow: 'hidden',
                          marginBottom: 12,
                        }}
                      >
                        <div
                          style={{
                            width: `${fillPct}%`,
                            height: '100%',
                            background: r.currentStock === 0 ? 'var(--crimson)' : 'var(--saffron)',
                          }}
                        />
                      </div>
                      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 8, fontSize: '0.82rem' }}>
                        <div>
                          <div style={{ color: 'var(--ink-muted)' }}>{st.availableLbl}</div>
                          <strong className="mono" style={{ color: 'var(--crimson)' }}>{r.currentStock}</strong>
                        </div>
                        <div>
                          <div style={{ color: 'var(--ink-muted)' }}>{st.minReqLbl}</div>
                          <strong className="mono">{r.minThreshold}</strong>
                        </div>
                        <div>
                          <div style={{ color: 'var(--ink-muted)' }}>{st.suggestedOrderLbl}</div>
                          <strong className="mono" style={{ color: 'var(--jade)' }}>+{r.suggestedReorderQty}</strong>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* C. Combos */}
          <section aria-labelledby="triage-bundle-heading">
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}>
              <Sparkles size={18} color="#2563eb" />
              <h2
                id="triage-bundle-heading"
                style={{ fontFamily: 'var(--font-display)', fontSize: '1.3rem', margin: 0 }}
              >
                {st.bundlesHeading} ({bundles.length})
              </h2>
            </div>
            <p style={{ margin: '0 0 12px', fontSize: '0.9rem', color: 'var(--ink-secondary)' }}>
              {st.bundlesSub}
            </p>

            {bundles.length === 0 ? (
              <div className="surface surface-pad" style={{ color: 'var(--ink-secondary)' }}>
                {st.bundlesEmpty}
              </div>
            ) : (
              <div className="two-col">
                {bundles.map((b) => (
                  <div
                    key={b.id}
                    className="surface surface-pad"
                    style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: 12 }}
                  >
                    <div>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, marginBottom: 8 }}>
                        <strong style={{ color: 'var(--brand-deep)', fontSize: '1rem' }}>{b.title}</strong>
                        {b.movesExcessOrExpiring && (
                          <span className="badge badge-amber">{st.helpsClearTag}</span>
                        )}
                      </div>
                      <div style={{ fontSize: '0.88rem', marginBottom: 6 }}>
                        <strong>{st.combineLbl}:</strong> {b.productNames.join(' + ')}
                      </div>
                      <div className="mono" style={{ fontSize: '0.82rem', color: 'var(--brand)', marginBottom: 6 }}>
                        {formatINR(b.combinedOriginalPrice)} • {b.suggestedDiscountRange}
                      </div>
                      <p style={{ margin: 0, fontSize: '0.86rem', color: 'var(--ink-secondary)' }}>
                        {b.reason}
                      </p>
                    </div>
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      onClick={() => onPromoteBundle(b.id)}
                    >
                      <Megaphone size={14} /> {st.createOffer}
                    </button>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>

        {/* Right Docked Panel: Ask ShopSense Counter Advisor */}
        <aside
          className="surface surface-pad"
          style={{ position: 'sticky', top: 82 }}
          aria-labelledby="counter-advisor-heading"
        >
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginBottom: 12, flexWrap: 'wrap' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <MessageSquareText size={18} color="#2563eb" />
              <h2
                id="counter-advisor-heading"
                style={{ fontFamily: 'var(--font-display)', fontSize: '1.15rem', margin: 0 }}
              >
                {st.advisorTitle}
              </h2>
            </div>
            {advisorReply && (
              <span className={advisorReply.source === 'gemini' ? 'badge badge-brand' : 'badge badge-amber'}>
                {advisorReply.source === 'gemini' ? st.liveGemini : st.smartRules}
              </span>
            )}
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 7, marginBottom: 14 }}>
            {st.quickPrompts.map((prompt) => (
              <button
                key={prompt}
                type="button"
                className="btn btn-secondary btn-sm"
                style={{ justifyContent: 'flex-start', textAlign: 'left', whiteSpace: 'normal' }}
                disabled={asking}
                onClick={() => void submitQuestion(prompt)}
              >
                {prompt}
              </button>
            ))}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              void submitQuestion(question);
            }}
            style={{ display: 'flex', flexDirection: 'column', gap: 8 }}
          >
            <label htmlFor="advisor-question-input" className="skip-link">
              {st.advisorTitle}
            </label>
            <input
              id="advisor-question-input"
              type="text"
              className="input"
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              placeholder={st.advisorPlaceholder}
              maxLength={280}
            />
            <button
              type="submit"
              className="btn btn-primary"
              disabled={asking || question.trim().length < 3}
            >
              <Send size={15} />
              {asking ? st.advisorThinking : st.advisorBtn}
            </button>
          </form>

          {advisorError && (
            <p role="alert" style={{ color: 'var(--crimson)', fontSize: '0.86rem', margin: '10px 0 0' }}>
              {advisorError}
            </p>
          )}

          {advisorReply && (
            <div
              style={{
                marginTop: 14,
                padding: '14px',
                background: 'var(--bg-subtle)',
                border: '1px solid var(--border-light)',
                borderRadius: '10px',
              }}
            >
              <p style={{ margin: '0 0 8px', fontSize: '0.92rem', color: 'var(--ink-primary)' }}>
                {advisorReply.answer}
              </p>
              {advisorReply.highlights.length > 0 && (
                <ul style={{ margin: 0, paddingLeft: 18, fontSize: '0.84rem', color: 'var(--ink-secondary)' }}>
                  {advisorReply.highlights.map((h) => (
                    <li key={h}>{h}</li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}
