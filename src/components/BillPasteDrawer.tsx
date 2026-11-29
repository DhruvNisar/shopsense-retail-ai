import { useMemo, useState } from 'react';
import type { ProductInput } from '../../shared/types';
import { parseCsvText } from '../lib/format';
import type { UiDictionary } from '../lib/i18n';

interface BillPasteDrawerProps {
  strings: UiDictionary['inventory'];
  cancelLabel: string;
  importing: boolean;
  onImport: (rows: Partial<ProductInput>[]) => Promise<void>;
  onClose: () => void;
}

export function BillPasteDrawer({
  strings,
  cancelLabel,
  importing,
  onImport,
  onClose,
}: BillPasteDrawerProps) {
  const [pasteText, setPasteText] = useState('');
  const parsedRows = useMemo(
    () => (pasteText.trim() ? parseCsvText(pasteText) : []),
    [pasteText]
  );

  const handleSubmit = async () => {
    if (parsedRows.length === 0) return;
    await onImport(parsedRows);
    setPasteText('');
    onClose();
  };

  return (
    <section
      className="surface surface-pad"
      style={{ marginBottom: 18, borderColor: 'var(--brand-border)' }}
      aria-label={strings.pasteTitle}
    >
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          marginBottom: 8,
          flexWrap: 'wrap',
          gap: 8,
        }}
      >
        <strong style={{ fontSize: '0.96rem' }}>{strings.pasteTitle}</strong>
        <span className="mono" style={{ fontSize: '0.8rem', color: 'var(--ink-muted)' }}>
          {strings.pasteHint}
        </span>
      </div>
      <textarea
        className="textarea"
        rows={4}
        value={pasteText}
        onChange={(e) => setPasteText(e.target.value)}
        placeholder={'Amul Salted Butter 500g, 18, 275, 2026-12-18\nTata Salt 1kg, 40, 28, 2027-06-01'}
        aria-label={strings.pasteTitle}
      />
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          marginTop: 10,
          gap: 10,
          flexWrap: 'wrap',
        }}
      >
        <span className="mono" style={{ fontSize: '0.82rem', color: 'var(--ink-secondary)' }}>
          {parsedRows.length} rows
        </span>
        <div style={{ display: 'flex', gap: 8 }}>
          <button type="button" className="btn btn-secondary btn-sm" onClick={onClose}>
            {cancelLabel}
          </button>
          <button
            type="button"
            className="btn btn-primary btn-sm"
            disabled={parsedRows.length === 0 || importing}
            onClick={() => void handleSubmit()}
          >
            {strings.pasteBtn} ({parsedRows.length})
          </button>
        </div>
      </div>
    </section>
  );
}
