import { useEffect } from 'react';
import { Megaphone, Pencil, X } from 'lucide-react';
import type { Product, ShopSettings, StockStatus, UiLanguage } from '../../shared/types';
import { formatINR, formatIndianDate } from '../lib/format';
import { getDictionary } from '../lib/i18n';

interface ProductDetailModalProps {
  product: Product | null;
  status: StockStatus | null;
  settings: ShopSettings;
  uiLang: UiLanguage;
  onClose: () => void;
  onEdit: (product: Product) => void;
  onPromote: (productId: string) => void;
}

const STATUS_BADGE_CLASS: Record<StockStatus, string> = {
  expired: 'badge badge-critical',
  near_expiry: 'badge badge-critical',
  low_stock: 'badge badge-amber',
  excess_stock: 'badge badge-brand',
  healthy: 'badge badge-healthy',
};

export function ProductDetailModal({
  product,
  status,
  settings,
  uiLang,
  onClose,
  onEdit,
  onPromote,
}: ProductDetailModalProps) {
  const d = getDictionary(uiLang);
  const m = d.modals;

  useEffect(() => {
    if (!product) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [product, onClose]);

  if (!product || !status) return null;

  return (
    <div
      className="modal-backdrop"
      role="presentation"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className="modal-panel"
        role="dialog"
        aria-modal="true"
        aria-labelledby="detail-modal-title"
      >
        <div className="modal-header">
          <div>
            <p className="section-kicker" style={{ marginBottom: 2 }}>
              {product.category} • <span className="mono">{product.sku}</span>
            </p>
            <h2 id="detail-modal-title" className="modal-title">
              {product.name}
            </h2>
          </div>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={onClose}
            aria-label={d.common.close}
          >
            <X size={16} />
          </button>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 18 }}>
          <span className={STATUS_BADGE_CLASS[status]}>{d.status[status]}</span>
          <span style={{ fontSize: '0.86rem', color: 'var(--ink-secondary)' }}>
            {m.totalStockValueLbl} <strong>{formatINR(product.quantity * product.unitPrice)}</strong>
          </span>
        </div>

        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
            gap: '12px',
            background: 'var(--bg-subtle)',
            border: '1px solid var(--border-light)',
            borderRadius: '10px',
            padding: '16px',
          }}
        >
          <div>
            <div className="kpi-label">{m.qtyOnShelfLbl}</div>
            <div className="mono" style={{ fontSize: '1.08rem', fontWeight: 700, marginTop: 4 }}>
              {product.quantity} {d.common.units}
            </div>
          </div>
          <div>
            <div className="kpi-label">{d.inventory.colPrice}</div>
            <div className="mono" style={{ fontSize: '1.08rem', fontWeight: 700, marginTop: 4 }}>
              {formatINR(product.unitPrice)}
            </div>
          </div>
          <div>
            <div className="kpi-label">
              {product.dateType === 'expiry' ? d.inventory.expiresOn : d.inventory.lastRestocked}
            </div>
            <div className="mono" style={{ fontSize: '0.94rem', marginTop: 4 }}>
              {formatIndianDate(product.relevantDate)}
            </div>
          </div>
          <div>
            <div className="kpi-label">{m.thresholdsLbl}</div>
            <div className="mono" style={{ fontSize: '0.94rem', marginTop: 4 }}>
              {product.minThreshold} / {product.maxStock} {d.common.units}
            </div>
          </div>
          <div style={{ gridColumn: '1 / -1' }}>
            <div className="kpi-label">{m.supplierLbl}</div>
            <div style={{ fontSize: '0.92rem', marginTop: 4 }}>{product.supplierName}</div>
          </div>
        </div>

        <p style={{ fontSize: '0.8rem', color: 'var(--ink-muted)', marginTop: 12 }}>
          {settings.expiryWarningDays}d • {settings.excessStockMultiplier}x
        </p>

        <div
          style={{
            display: 'flex',
            justifyContent: 'flex-end',
            gap: 10,
            marginTop: 18,
            paddingTop: 14,
            borderTop: '1px solid var(--border-light)',
          }}
        >
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => {
              onClose();
              onEdit(product);
            }}
          >
            <Pencil size={15} /> {d.common.edit}
          </button>
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => {
              onClose();
              onPromote(product.id);
            }}
          >
            <Megaphone size={15} /> {m.createPromoBtn}
          </button>
        </div>
      </div>
    </div>
  );
}
