import { useEffect, useState } from 'react';
import { Check, Copy, Download, ExternalLink, RefreshCw, Sparkles } from 'lucide-react';
import type {
  BundleRecommendation,
  Product,
  PromoChannel,
  PromoLanguage,
  PromoResponse,
  PromoTone,
  ShopSettings,
  UiLanguage,
  WorkspaceMode,
} from '../../shared/types';
import { api } from '../lib/api';
import { formatINR } from '../lib/format';
import { getDictionary } from '../lib/i18n';
import { downloadSignboardPoster } from '../lib/posterCanvas';

interface PromoStudioPageProps {
  mode: WorkspaceMode;
  uiLang: UiLanguage;
  products: Product[];
  bundles: BundleRecommendation[];
  settings: ShopSettings;
  preselectedTarget?: { type: 'product' | 'bundle'; id: string } | null;
  onToast: (msg: string, type?: 'success' | 'error') => void;
}

export function PromoStudioPage({
  mode,
  uiLang,
  products,
  bundles,
  settings,
  preselectedTarget,
  onToast,
}: PromoStudioPageProps) {
  const d = getDictionary(uiLang);
  const p = d.promo;

  const [targetType, setTargetType] = useState<'product' | 'bundle'>('product');
  const [targetId, setTargetId] = useState('');
  const [language, setLanguage] = useState<PromoLanguage>('English');
  const [tone, setTone] = useState<PromoTone>('Friendly');
  const [channel, setChannel] = useState<PromoChannel>('WhatsApp Broadcast');
  const [approvedDiscount, setApprovedDiscount] = useState('');
  const [generating, setGenerating] = useState(false);
  const [result, setResult] = useState<PromoResponse | null>(null);
  const [editableMessage, setEditableMessage] = useState('');
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (preselectedTarget) {
      setTargetType(preselectedTarget.type);
      setTargetId(preselectedTarget.id);
    } else if (!targetId) {
      if (bundles.length > 0) {
        setTargetType('bundle');
        setTargetId(bundles[0].id);
      } else if (products.length > 0) {
        setTargetType('product');
        setTargetId(products[0].id);
      }
    }
  }, [preselectedTarget, bundles, products, targetId]);

  const handleTargetTypeChange = (nextType: 'product' | 'bundle') => {
    setTargetType(nextType);
    if (nextType === 'bundle') {
      setTargetId(bundles[0]?.id ?? '');
    } else {
      setTargetId(products[0]?.id ?? '');
    }
  };

  const handleGenerate = async () => {
    if (!targetId) {
      onToast(p.chooseItem, 'error');
      return;
    }
    setGenerating(true);
    try {
      const res = await api.generatePromo({
        targetType,
        targetId,
        language,
        tone,
        channel,
        approvedDiscount: approvedDiscount.trim() || undefined,
        shopName: settings.shopName,
        locality: settings.locality,
        mode,
      });
      setResult(res);
      setEditableMessage(res.message);
    } catch (err) {
      onToast((err as Error).message || 'Could not generate promotion.', 'error');
    } finally {
      setGenerating(false);
    }
  };

  const handleCopy = async () => {
    if (!editableMessage) return;
    try {
      await navigator.clipboard.writeText(editableMessage);
      setCopied(true);
      onToast(p.copiedBtn, 'success');
      setTimeout(() => setCopied(false), 2000);
    } catch {
      onToast('Select the text and copy manually.', 'error');
    }
  };

  const whatsappUrl = editableMessage
    ? `https://wa.me/?text=${encodeURIComponent(editableMessage)}`
    : '#';

  const hasTargets = products.length > 0 || bundles.length > 0;

  return (
    <div>
      <div className="page-header">
        <div>
          <p className="section-kicker">{p.kicker}</p>
          <h1 className="page-title">{p.title}</h1>
          <p className="page-subtitle">{p.subtitle}</p>
        </div>
      </div>

      {!hasTargets ? (
        <div className="surface surface-pad" style={{ textAlign: 'center', padding: '44px 20px' }}>
          <p style={{ fontWeight: 600, fontSize: '1.05rem', margin: 0 }}>{p.noTargets}</p>
        </div>
      ) : (
        <div className="two-col">
          {/* Left Controls */}
          <div className="surface surface-pad" style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
            <div>
              <p className="section-kicker">{p.step1Kicker}</p>
              <h2 style={{ fontFamily: 'var(--font-display)', fontSize: '1.15rem', margin: '0 0 10px' }}>
                {p.step1Title}
              </h2>
              <div className="form-grid">
                <div className="field">
                  <label htmlFor="promo-type">{p.promotingWhat}</label>
                  <select
                    id="promo-type"
                    className="select"
                    value={targetType}
                    onChange={(e) => handleTargetTypeChange(e.target.value as 'product' | 'bundle')}
                  >
                    <option value="product">{p.singleProduct} ({products.length})</option>
                    <option value="bundle" disabled={bundles.length === 0}>
                      {p.smartBundle} ({bundles.length})
                    </option>
                  </select>
                </div>

                <div className="field">
                  <label htmlFor="promo-target">{p.chooseItem}</label>
                  <select
                    id="promo-target"
                    className="select"
                    value={targetId}
                    onChange={(e) => setTargetId(e.target.value)}
                  >
                    {targetType === 'bundle'
                      ? bundles.map((b) => (
                          <option key={b.id} value={b.id}>
                            {b.title} ({formatINR(b.combinedOriginalPrice)})
                          </option>
                        ))
                      : products.map((item) => (
                          <option key={item.id} value={item.id}>
                            {item.name} ({item.quantity} • {formatINR(item.unitPrice)})
                          </option>
                        ))}
                  </select>
                </div>
              </div>
            </div>

            <div style={{ borderTop: '1px solid var(--border-light)', paddingTop: 16 }}>
              <p className="section-kicker">{p.step23Kicker}</p>
              <h2 style={{ fontFamily: 'var(--font-display)', fontSize: '1.15rem', margin: '0 0 10px' }}>
                {p.step23Title}
              </h2>
              <div className="form-grid">
                <div className="field">
                  <label htmlFor="promo-lang">{p.languageLbl}</label>
                  <select
                    id="promo-lang"
                    className="select"
                    value={language}
                    onChange={(e) => setLanguage(e.target.value as PromoLanguage)}
                  >
                    <option value="English">English</option>
                    <option value="Hindi">Hindi (हिन्दी)</option>
                    <option value="Marathi">Marathi (मराठी)</option>
                  </select>
                </div>

                <div className="field">
                  <label htmlFor="promo-tone">{p.toneLbl}</label>
                  <select
                    id="promo-tone"
                    className="select"
                    value={tone}
                    onChange={(e) => setTone(e.target.value as PromoTone)}
                  >
                    <option value="Friendly">Friendly</option>
                    <option value="Urgent">Urgent</option>
                    <option value="Festive">Festive</option>
                    <option value="Professional">Professional</option>
                  </select>
                </div>
              </div>
            </div>

            <div style={{ borderTop: '1px solid var(--border-light)', paddingTop: 16 }}>
              <p className="section-kicker">{p.step4Kicker}</p>
              <h2 style={{ fontFamily: 'var(--font-display)', fontSize: '1.15rem', margin: '0 0 10px' }}>
                {p.step4Title}
              </h2>
              <div className="form-grid">
                <div className="field">
                  <label htmlFor="promo-channel">{p.channelLbl}</label>
                  <select
                    id="promo-channel"
                    className="select"
                    value={channel}
                    onChange={(e) => setChannel(e.target.value as PromoChannel)}
                  >
                    <option value="WhatsApp Broadcast">WhatsApp Broadcast</option>
                    <option value="In-store Signboard">In-store Signboard</option>
                  </select>
                </div>

                <div className="field">
                  <label htmlFor="promo-discount">{p.discountLbl}</label>
                  <input
                    id="promo-discount"
                    className="input"
                    type="text"
                    value={approvedDiscount}
                    onChange={(e) => setApprovedDiscount(e.target.value)}
                    placeholder={p.discountPlaceholder}
                  />
                </div>
              </div>
              <p style={{ fontSize: '0.82rem', color: 'var(--ink-muted)', margin: '8px 0 0' }}>
                {p.guardrailNote}
              </p>
            </div>

            <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', paddingTop: 4 }}>
              <button
                type="button"
                className="btn btn-primary"
                onClick={handleGenerate}
                disabled={generating || !targetId}
              >
                <Sparkles size={16} />
                {generating ? p.generatingBtn : p.generateBtn}
              </button>

              {result && (
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={handleGenerate}
                  disabled={generating}
                >
                  <RefreshCw size={15} /> {p.tryAnotherBtn}
                </button>
              )}
            </div>
          </div>

          {/* Right Preview & Poster Export */}
          <div className="surface surface-pad">
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                marginBottom: 14,
                gap: 8,
              }}
            >
              <div>
                <p className="section-kicker">{p.step5Kicker}</p>
                <h2 style={{ fontFamily: 'var(--font-display)', fontSize: '1.2rem', margin: 0 }}>
                  {p.step5Title}
                </h2>
              </div>
              {result && (
                <span className={result.source === 'gemini' ? 'badge badge-brand' : 'badge badge-amber'}>
                  {result.source === 'gemini' ? d.intelligence.liveGemini : p.verifiedTemplate}
                </span>
              )}
            </div>

            {!result ? (
              <div
                style={{
                  border: '1px dashed var(--border-strong)',
                  borderRadius: '12px',
                  padding: '52px 24px',
                  textAlign: 'center',
                  color: 'var(--ink-secondary)',
                }}
              >
                {p.emptyPreview}
              </div>
            ) : (
              <div>
                {channel === 'In-store Signboard' && (
                  <div className="signboard-preview" style={{ marginBottom: 16 }}>
                    <h3>{result.headline || settings.shopName}</h3>
                    <div style={{ whiteSpace: 'pre-line', fontSize: '0.94rem' }}>
                      {editableMessage}
                    </div>
                  </div>
                )}

                <div className="field" style={{ marginBottom: 14 }}>
                  <label htmlFor="promo-editor">{p.editLabel}</label>
                  <textarea
                    id="promo-editor"
                    className="textarea"
                    rows={8}
                    style={{ lineHeight: 1.65, fontSize: '0.94rem' }}
                    value={editableMessage}
                    onChange={(e) => setEditableMessage(e.target.value)}
                  />
                </div>

                {result.note && (
                  <p style={{ fontSize: '0.8rem', color: 'var(--ink-muted)', margin: '0 0 14px' }}>
                    {result.note}
                  </p>
                )}

                <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                  <button
                    type="button"
                    className="btn btn-secondary"
                    style={{ flex: '1 1 130px' }}
                    onClick={handleCopy}
                  >
                    {copied ? <Check size={16} /> : <Copy size={16} />}
                    {copied ? p.copiedBtn : p.copyBtn}
                  </button>

                  <button
                    type="button"
                    className="btn btn-secondary"
                    style={{ flex: '1 1 160px' }}
                    onClick={() => {
                      downloadSignboardPoster({
                        shopName: settings.shopName,
                        locality: settings.locality,
                        headline: result.headline || settings.shopName,
                        verifiedPriceText: result.verifiedPriceText,
                        approvedDiscount: approvedDiscount.trim() || undefined,
                        message: editableMessage,
                      });
                      onToast(p.posterBtn, 'success');
                    }}
                  >
                    <Download size={15} /> {p.posterBtn}
                  </button>

                  <a
                    href={whatsappUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="btn btn-primary"
                    style={{ flex: '1 1 150px' }}
                  >
                    {p.whatsappBtn} <ExternalLink size={15} />
                  </a>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
