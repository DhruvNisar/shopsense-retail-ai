import { useMemo, useRef, useState } from 'react';
import {
  ArrowUpDown,
  ClipboardPaste,
  Eye,
  FileSpreadsheet,
  Minus,
  PackagePlus,
  Pencil,
  Plus,
  Search,
  Trash2,
} from 'lucide-react';
import type { Product, ShopSettings, StockStatus, UiLanguage } from '../../shared/types';
import { BillPasteDrawer } from '../components/BillPasteDrawer';
import { downloadCsv, formatINR, formatIndianDate, parseCsvText } from '../lib/format';
import { getDictionary } from '../lib/i18n';

interface InventoryPageProps {
  products: Product[];
  settings: ShopSettings;
  uiLang: UiLanguage;
  getStatus: (p: Product) => StockStatus;
  onAdd: () => void;
  onEdit: (p: Product) => void;
  onDelete: (p: Product) => void;
  onView: (p: Product) => void;
  onAdjustStock: (p: Product, delta: number) => Promise<void>;
  onImportCsv: (rows: ReturnType<typeof parseCsvText>) => Promise<void>;
}

const STATUS_BADGE_CLASS: Record<StockStatus, string> = {
  expired: 'badge badge-critical',
  near_expiry: 'badge badge-critical',
  low_stock: 'badge badge-amber',
  excess_stock: 'badge badge-brand',
  healthy: 'badge badge-healthy',
};

type SortKey = 'name' | 'quantity' | 'unitPrice' | 'relevantDate';

export function InventoryPage({
  products,
  uiLang,
  getStatus,
  onAdd,
  onEdit,
  onDelete,
  onView,
  onAdjustStock,
  onImportCsv,
}: InventoryPageProps) {
  const d = getDictionary(uiLang);
  const inv = d.inventory;
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState<'ALL' | StockStatus>('ALL');
  const [sortKey, setSortKey] = useState<SortKey>('relevantDate');
  const [sortAsc, setSortAsc] = useState(true);
  const [importing, setImporting] = useState(false);
  const [adjustingId, setAdjustingId] = useState<string | null>(null);
  const [pasteOpen, setPasteOpen] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const categories = useMemo(() => {
    const set = new Set(products.map((p) => p.category));
    return ['ALL', ...Array.from(set).sort()];
  }, [products]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return products
      .filter((p) => {
        if (
          q &&
          !p.name.toLowerCase().includes(q) &&
          !p.sku.toLowerCase().includes(q) &&
          !p.supplierName.toLowerCase().includes(q)
        ) {
          return false;
        }
        if (categoryFilter !== 'ALL' && p.category !== categoryFilter) return false;
        if (statusFilter !== 'ALL' && getStatus(p) !== statusFilter) return false;
        return true;
      })
      .sort((a, b) => {
        let cmp: number;
        if (sortKey === 'name') cmp = a.name.localeCompare(b.name);
        else if (sortKey === 'quantity') cmp = a.quantity - b.quantity;
        else if (sortKey === 'unitPrice') cmp = a.unitPrice - b.unitPrice;
        else cmp = a.relevantDate.localeCompare(b.relevantDate);
        return sortAsc ? cmp : -cmp;
      });
  }, [products, search, categoryFilter, statusFilter, sortKey, sortAsc, getStatus]);

  const toggleSort = (key: SortKey) => {
    if (sortKey === key) setSortAsc(!sortAsc);
    else {
      setSortKey(key);
      setSortAsc(true);
    }
  };

  const triggerAdjust = async (p: Product, delta: number) => {
    setAdjustingId(p.id);
    try {
      await onAdjustStock(p, delta);
    } finally {
      setAdjustingId(null);
    }
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setImporting(true);
    try {
      const text = await file.text();
      await onImportCsv(parseCsvText(text));
    } finally {
      setImporting(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleDownloadSampleCsv = () => {
    downloadCsv(
      'shopsense-sample-import.csv',
      ['name', 'quantity', 'unitPrice', 'dateType', 'relevantDate', 'category', 'sku', 'minThreshold', 'maxStock', 'supplierName'],
      [
        ['Organic Brown Bread', 10, 55, 'expiry', new Date(Date.now() + 2 * 86400000).toISOString().slice(0, 10), 'Bakery & Breads', 'BKR-120', 5, 18, 'Daily Oven Bakers'],
        ['Filter Coffee Powder 200g', 22, 160, 'restock', new Date().toISOString().slice(0, 10), 'Beverages', 'BEV-420', 8, 30, 'Coorg Roasters'],
      ]
    );
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <p className="section-kicker">{inv.kicker}</p>
          <h1 className="page-title">{inv.title}</h1>
          <p className="page-subtitle">
            {inv.subtitle} ({filtered.length}/{products.length})
          </p>
        </div>

        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          <input
            ref={fileInputRef}
            type="file"
            accept=".csv,text/csv"
            style={{ display: 'none' }}
            onChange={handleFileChange}
            aria-label={inv.importCsv}
          />
          <button type="button" className="btn btn-secondary" onClick={handleDownloadSampleCsv}>
            {inv.sampleCsv}
          </button>
          <button type="button" className="btn btn-secondary" onClick={() => setPasteOpen((prev) => !prev)}>
            <ClipboardPaste size={15} /> {inv.pasteBill}
          </button>
          <button
            type="button"
            className="btn btn-secondary"
            disabled={importing}
            onClick={() => fileInputRef.current?.click()}
          >
            <FileSpreadsheet size={15} />
            {importing ? inv.importing : inv.importCsv}
          </button>
          <button type="button" className="btn btn-primary" onClick={onAdd}>
            <PackagePlus size={16} /> {d.common.addProduct}
          </button>
        </div>
      </div>

      {pasteOpen && (
        <BillPasteDrawer
          strings={inv}
          cancelLabel={d.common.cancel}
          importing={importing}
          onClose={() => setPasteOpen(false)}
          onImport={async (rows) => {
            setImporting(true);
            try {
              await onImportCsv(rows);
            } finally {
              setImporting(false);
            }
          }}
        />
      )}

      {/* Search & Filters */}
      <div className="surface surface-pad" style={{ marginBottom: 18, display: 'flex', gap: 12, flexWrap: 'wrap', alignItems: 'center' }}>
        <div style={{ position: 'relative', flex: '1 1 260px' }}>
          <Search size={16} aria-hidden="true" style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', color: 'var(--ink-muted)' }} />
          <input
            type="search"
            className="input"
            style={{ paddingLeft: 36 }}
            placeholder={inv.searchPlaceholder}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            aria-label={inv.searchPlaceholder}
          />
        </div>

        <select className="select" style={{ width: 'auto', minWidth: 180 }} value={categoryFilter} onChange={(e) => setCategoryFilter(e.target.value)} aria-label={inv.allCategories}>
          {categories.map((cat) => (
            <option key={cat} value={cat}>{cat === 'ALL' ? inv.allCategories : cat}</option>
          ))}
        </select>

        <select className="select" style={{ width: 'auto', minWidth: 170 }} value={statusFilter} onChange={(e) => setStatusFilter(e.target.value as 'ALL' | StockStatus)} aria-label={inv.allStatuses}>
          <option value="ALL">{inv.allStatuses}</option>
          <option value="near_expiry">{d.status.near_expiry}</option>
          <option value="expired">{d.status.expired}</option>
          <option value="low_stock">{d.status.low_stock}</option>
          <option value="excess_stock">{d.status.excess_stock}</option>
          <option value="healthy">{d.status.healthy}</option>
        </select>

        {(search || categoryFilter !== 'ALL' || statusFilter !== 'ALL') && (
          <button type="button" className="btn btn-secondary btn-sm" onClick={() => { setSearch(''); setCategoryFilter('ALL'); setStatusFilter('ALL'); }}>
            {inv.clearFilters}
          </button>
        )}
      </div>

      {/* Table & Mobile Cards */}
      <div className="surface" style={{ overflow: 'hidden' }}>
        {filtered.length === 0 ? (
          <div style={{ textAlign: 'center', padding: '48px 20px' }}>
            <p style={{ fontWeight: 700, fontSize: '1.05rem', margin: '0 0 8px' }}>
              {products.length === 0 ? inv.emptyTitle : inv.noMatchTitle}
            </p>
            {products.length === 0 && (
              <button type="button" className="btn btn-primary" onClick={onAdd}>
                <PackagePlus size={16} /> {d.common.addProduct}
              </button>
            )}
          </div>
        ) : (
          <>
            <div className="table-wrap">
              <table className="ledger-table">
                <caption className="skip-link">{inv.title}</caption>
                <thead>
                  <tr>
                    <th scope="col">
                      <button type="button" onClick={() => toggleSort('name')} style={{ background: 'none', border: 'none', padding: 0, font: 'inherit', color: 'inherit', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                        {inv.colProduct} <ArrowUpDown size={13} aria-hidden="true" />
                      </button>
                    </th>
                    <th scope="col">{inv.colCategory}</th>
                    <th scope="col">
                      <button type="button" onClick={() => toggleSort('quantity')} style={{ background: 'none', border: 'none', padding: 0, font: 'inherit', color: 'inherit', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                        {inv.colStock} <ArrowUpDown size={13} aria-hidden="true" />
                      </button>
                    </th>
                    <th scope="col">
                      <button type="button" onClick={() => toggleSort('unitPrice')} style={{ background: 'none', border: 'none', padding: 0, font: 'inherit', color: 'inherit', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                        {inv.colPrice} <ArrowUpDown size={13} aria-hidden="true" />
                      </button>
                    </th>
                    <th scope="col">
                      <button type="button" onClick={() => toggleSort('relevantDate')} style={{ background: 'none', border: 'none', padding: 0, font: 'inherit', color: 'inherit', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                        {inv.colDate} <ArrowUpDown size={13} aria-hidden="true" />
                      </button>
                    </th>
                    <th scope="col">{inv.colStatus}</th>
                    <th scope="col" style={{ textAlign: 'right' }}>{inv.colActions}</th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.map((p) => {
                    const st = getStatus(p);
                    const badgeClass = STATUS_BADGE_CLASS[st];
                    const busy = adjustingId === p.id;
                    return (
                      <tr key={p.id}>
                        <td>
                          <div style={{ fontWeight: 700, fontSize: '0.96rem', color: 'var(--ink-primary)' }}>{p.name}</div>
                          <div style={{ fontSize: '0.8rem', color: 'var(--ink-muted)', marginTop: 2 }}>
                            <span className="mono">{p.sku}</span> • {p.supplierName}
                          </div>
                        </td>
                        <td>{p.category}</td>
                        <td>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                            <button type="button" className="btn btn-secondary btn-sm" style={{ padding: '2px 7px' }} disabled={busy || p.quantity < 1} onClick={() => void triggerAdjust(p, -1)} aria-label={`${inv.sellOne} ${p.name}`}>
                              <Minus size={12} aria-hidden="true" />1
                            </button>
                            <span className="mono" style={{ fontWeight: 700, minWidth: 32, textAlign: 'center' }}>{p.quantity}</span>
                            <button type="button" className="btn btn-secondary btn-sm" style={{ padding: '2px 7px' }} disabled={busy} onClick={() => void triggerAdjust(p, 5)} aria-label={`${inv.restockFive} ${p.name}`}>
                              <Plus size={12} aria-hidden="true" />5
                            </button>
                          </div>
                          <div style={{ fontSize: '0.76rem', color: 'var(--ink-muted)', marginTop: 3 }}>
                            {inv.minLabel}: {p.minThreshold} • {inv.maxLabel}: {p.maxStock}
                          </div>
                        </td>
                        <td className="mono" style={{ fontWeight: 600 }}>{formatINR(p.unitPrice)}</td>
                        <td>
                          <div className="mono">{formatIndianDate(p.relevantDate)}</div>
                          <div style={{ fontSize: '0.78rem', color: 'var(--ink-muted)' }}>
                            {p.dateType === 'expiry' ? inv.expiresOn : inv.lastRestocked}
                          </div>
                        </td>
                        <td><span className={badgeClass}>{d.status[st]}</span></td>
                        <td style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>
                          <button type="button" className="btn btn-secondary btn-sm" onClick={() => onView(p)} style={{ marginRight: 6 }}>
                            <Eye size={14} aria-hidden="true" /> {d.common.view}
                          </button>
                          <button type="button" className="btn btn-secondary btn-sm" onClick={() => onEdit(p)} style={{ marginRight: 6 }}>
                            <Pencil size={14} aria-hidden="true" /> {d.common.edit}
                          </button>
                          <button type="button" className="btn btn-danger btn-sm" onClick={() => onDelete(p)} aria-label={`Delete ${p.name}`}>
                            <Trash2 size={14} aria-hidden="true" />
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <div className="inventory-cards">
              {filtered.map((p) => {
                const st = getStatus(p);
                const badgeClass = STATUS_BADGE_CLASS[st];
                const busy = adjustingId === p.id;
                return (
                  <div key={p.id} className="inventory-mobile-card">
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 10 }}>
                      <div>
                        <div style={{ fontWeight: 700, fontSize: '1.02rem' }}>{p.name}</div>
                        <div style={{ fontSize: '0.82rem', color: 'var(--ink-muted)' }}>{p.category} • <span className="mono">{p.sku}</span></div>
                      </div>
                      <span className={badgeClass}>{d.status[st]}</span>
                    </div>
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 8, background: 'var(--bg-subtle)', padding: '10px 12px', borderRadius: '8px', fontSize: '0.84rem' }}>
                      <div><div style={{ fontSize: '0.72rem', color: 'var(--ink-muted)' }}>{inv.colStock}</div><strong className="mono">{p.quantity} {d.common.units}</strong></div>
                      <div><div style={{ fontSize: '0.72rem', color: 'var(--ink-muted)' }}>{inv.colPrice}</div><strong className="mono">{formatINR(p.unitPrice)}</strong></div>
                      <div><div style={{ fontSize: '0.72rem', color: 'var(--ink-muted)' }}>{inv.colDate}</div><strong className="mono">{formatIndianDate(p.relevantDate)}</strong></div>
                    </div>
                    <div style={{ display: 'flex', gap: 8, justifyContent: 'space-between', flexWrap: 'wrap' }}>
                      <div style={{ display: 'flex', gap: 6 }}>
                        <button type="button" className="btn btn-secondary btn-sm" disabled={busy || p.quantity < 1} onClick={() => void triggerAdjust(p, -1)}>{inv.sellOne}</button>
                        <button type="button" className="btn btn-secondary btn-sm" disabled={busy} onClick={() => void triggerAdjust(p, 5)}>{inv.restockFive}</button>
                      </div>
                      <div style={{ display: 'flex', gap: 6 }}>
                        <button type="button" className="btn btn-secondary btn-sm" onClick={() => onView(p)}><Eye size={14} aria-hidden="true" /> {d.common.view}</button>
                        <button type="button" className="btn btn-secondary btn-sm" onClick={() => onEdit(p)}><Pencil size={14} aria-hidden="true" /> {d.common.edit}</button>
                        <button type="button" className="btn btn-danger btn-sm" onClick={() => onDelete(p)} aria-label={`Delete ${p.name}`}><Trash2 size={14} aria-hidden="true" /></button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
