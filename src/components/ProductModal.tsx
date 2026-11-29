import { useEffect, useRef, useState } from 'react';
import { X } from 'lucide-react';
import type { DateType, Product, ProductInput, ShopSettings, UiLanguage } from '../../shared/types';
import { validateProductInput } from '../../shared/validation';
import { getDictionary } from '../lib/i18n';

interface ProductModalProps {
  isOpen: boolean;
  editingProduct: Product | null;
  settings: ShopSettings;
  uiLang: UiLanguage;
  onClose: () => void;
  onSave: (input: ProductInput, existingId?: string) => Promise<void>;
}

const CATEGORIES = [
  'Bakery & Breads',
  'Dairy & Chilled',
  'Snacks & Biscuits',
  'Beverages',
  'Staples & Grains',
  'Fruits & Vegetables',
  'Personal Care',
  'General Grocery',
];

export function ProductModal({
  isOpen,
  editingProduct,
  settings,
  uiLang,
  onClose,
  onSave,
}: ProductModalProps) {
  const d = getDictionary(uiLang);
  const m = d.modals;

  const [name, setName] = useState('');
  const [quantity, setQuantity] = useState('10');
  const [unitPrice, setUnitPrice] = useState('50');
  const [dateType, setDateType] = useState<DateType>('expiry');
  const [relevantDate, setRelevantDate] = useState('');
  const [category, setCategory] = useState('General Grocery');
  const [sku, setSku] = useState('');
  const [minThreshold, setMinThreshold] = useState(String(settings.defaultMinThreshold));
  const [maxStock, setMaxStock] = useState('40');
  const [supplierName, setSupplierName] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const nameInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!isOpen) return;
    if (editingProduct) {
      setName(editingProduct.name);
      setQuantity(String(editingProduct.quantity));
      setUnitPrice(String(editingProduct.unitPrice));
      setDateType(editingProduct.dateType);
      setRelevantDate(editingProduct.relevantDate);
      setCategory(editingProduct.category);
      setSku(editingProduct.sku);
      setMinThreshold(String(editingProduct.minThreshold));
      setMaxStock(String(editingProduct.maxStock));
      setSupplierName(editingProduct.supplierName);
    } else {
      const future = new Date();
      future.setUTCDate(future.getUTCDate() + 14);
      setName('');
      setQuantity('12');
      setUnitPrice('45');
      setDateType('expiry');
      setRelevantDate(future.toISOString().slice(0, 10));
      setCategory('General Grocery');
      setSku('');
      setMinThreshold(String(settings.defaultMinThreshold));
      setMaxStock(String(Math.max(settings.defaultMinThreshold * 3, 30)));
      setSupplierName('');
    }
    setErrors({});
    setTimeout(() => nameInputRef.current?.focus(), 0);
  }, [isOpen, editingProduct, settings.defaultMinThreshold]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const payload: ProductInput = {
      name,
      quantity,
      unitPrice,
      dateType,
      relevantDate,
      category,
      sku,
      minThreshold,
      maxStock,
      supplierName,
    };

    const check = validateProductInput(payload, settings);
    if (!check.valid) {
      setErrors(check.errors);
      return;
    }

    setSaving(true);
    setErrors({});
    try {
      await onSave(payload, editingProduct?.id);
      onClose();
    } catch (err) {
      const apiErr = err as Error & { errors?: Record<string, string> };
      if (apiErr.errors) {
        setErrors(apiErr.errors);
      } else {
        setErrors({ form: apiErr.message || 'Could not save product.' });
      }
    } finally {
      setSaving(false);
    }
  };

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
        aria-labelledby="product-modal-title"
      >
        <div className="modal-header">
          <h2 id="product-modal-title" className="modal-title">
            {editingProduct ? m.editTitle : m.addTitle}
          </h2>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={onClose}
            aria-label={d.common.close}
          >
            <X size={16} />
          </button>
        </div>

        <form onSubmit={handleSubmit} noValidate>
          {errors.form && (
            <div
              role="alert"
              style={{
                padding: '10px 12px',
                background: 'var(--crimson-soft)',
                border: '1px solid var(--crimson-border)',
                color: 'var(--crimson)',
                borderRadius: '8px',
                marginBottom: '14px',
                fontSize: '0.86rem',
              }}
            >
              {errors.form}
            </div>
          )}

          <div className="form-grid">
            <div className="field full">
              <label htmlFor="prod-name">{m.nameLbl}</label>
              <input
                ref={nameInputRef}
                id="prod-name"
                className="input"
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g., Whole Wheat Sandwich Bread"
                required
              />
              {errors.name && <span className="field-error">{errors.name}</span>}
            </div>

            <div className="field">
              <label htmlFor="prod-qty">{m.qtyLbl}</label>
              <input
                id="prod-qty"
                className="input mono"
                type="number"
                min={0}
                step={1}
                value={quantity}
                onChange={(e) => setQuantity(e.target.value)}
                required
              />
              {errors.quantity && <span className="field-error">{errors.quantity}</span>}
            </div>

            <div className="field">
              <label htmlFor="prod-price">{m.priceLbl}</label>
              <input
                id="prod-price"
                className="input mono"
                type="number"
                min={0}
                step="0.5"
                value={unitPrice}
                onChange={(e) => setUnitPrice(e.target.value)}
                required
              />
              {errors.unitPrice && <span className="field-error">{errors.unitPrice}</span>}
            </div>

            <div className="field">
              <label htmlFor="prod-date-type">{m.dateTypeLbl}</label>
              <select
                id="prod-date-type"
                className="select"
                value={dateType}
                onChange={(e) => setDateType(e.target.value as DateType)}
              >
                <option value="expiry">{m.expiryOption}</option>
                <option value="restock">{m.restockOption}</option>
              </select>
              {errors.dateType && <span className="field-error">{errors.dateType}</span>}
            </div>

            <div className="field">
              <label htmlFor="prod-date">
                {dateType === 'expiry' ? m.expiryDateLbl : m.restockDateLbl}
              </label>
              <input
                id="prod-date"
                className="input mono"
                type="date"
                value={relevantDate}
                onChange={(e) => setRelevantDate(e.target.value)}
                required
              />
              {errors.relevantDate && (
                <span className="field-error">{errors.relevantDate}</span>
              )}
            </div>

            <div className="field">
              <label htmlFor="prod-cat">{m.categoryLbl}</label>
              <select
                id="prod-cat"
                className="select"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
              >
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            <div className="field">
              <label htmlFor="prod-sku">{m.skuLbl}</label>
              <input
                id="prod-sku"
                className="input mono"
                type="text"
                value={sku}
                onChange={(e) => setSku(e.target.value)}
                placeholder={m.skuPlaceholder}
              />
            </div>

            <div className="field">
              <label htmlFor="prod-min">{m.minLbl}</label>
              <input
                id="prod-min"
                className="input mono"
                type="number"
                min={0}
                step={1}
                value={minThreshold}
                onChange={(e) => setMinThreshold(e.target.value)}
              />
              {errors.minThreshold && (
                <span className="field-error">{errors.minThreshold}</span>
              )}
            </div>

            <div className="field">
              <label htmlFor="prod-max">{m.maxLbl}</label>
              <input
                id="prod-max"
                className="input mono"
                type="number"
                min={1}
                step={1}
                value={maxStock}
                onChange={(e) => setMaxStock(e.target.value)}
              />
              {errors.maxStock && <span className="field-error">{errors.maxStock}</span>}
            </div>

            <div className="field full">
              <label htmlFor="prod-supplier">{m.supplierLbl}</label>
              <input
                id="prod-supplier"
                className="input"
                type="text"
                value={supplierName}
                onChange={(e) => setSupplierName(e.target.value)}
                placeholder="e.g., Daily Oven Bakers"
              />
            </div>
          </div>

          <div
            style={{
              display: 'flex',
              justifyContent: 'flex-end',
              gap: '10px',
              marginTop: '22px',
              paddingTop: '14px',
              borderTop: '1px solid var(--border-light)',
            }}
          >
            <button type="button" className="btn btn-secondary" onClick={onClose}>
              {d.common.cancel}
            </button>
            <button type="submit" className="btn btn-primary" disabled={saving}>
              {saving ? m.savingBtn : editingProduct ? m.saveChangesBtn : m.addItemBtn}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
