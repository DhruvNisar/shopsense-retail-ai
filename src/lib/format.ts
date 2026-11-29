import type { ProductInput } from '../../shared/types';
import { sanitizeCsvCell } from '../../shared/validation';

export function formatINR(amount: number): string {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: amount % 1 === 0 ? 0 : 2,
  }).format(amount);
}

export function formatIndianDate(isoDate: string): string {
  if (!isoDate) return '—';
  const parts = isoDate.split('-');
  if (parts.length !== 3) return isoDate;
  const [y, m, d] = parts;
  const dateObj = new Date(Date.UTC(Number(y), Number(m) - 1, Number(d)));
  if (Number.isNaN(dateObj.getTime())) return isoDate;
  return dateObj.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

export function parseCsvText(csvText: string): Partial<ProductInput>[] {
  const lines = csvText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  if (lines.length === 0) return [];

  const splitLine = (line: string): string[] => {
    const result: string[] = [];
    let current = '';
    let inQuotes = false;
    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if (ch === '"') {
        inQuotes = !inQuotes;
      } else if (ch === ',' && !inQuotes) {
        result.push(current.trim());
        current = '';
      } else {
        current += ch;
      }
    }
    result.push(current.trim());
    return result;
  };

  const firstCols = splitLine(lines[0]).map((h) => h.toLowerCase().replace(/\s+/g, ''));
  const hasHeader =
    firstCols.includes('name') ||
    firstCols.includes('productname') ||
    firstCols.includes('product');

  if (hasHeader && lines.length >= 2) {
    const rows: Partial<ProductInput>[] = [];
    for (let i = 1; i < lines.length; i++) {
      const cols = splitLine(lines[i]);
      const get = (aliases: string[]): string => {
        const idx = firstCols.findIndex((h) => aliases.includes(h));
        return idx >= 0 ? cols[idx] ?? '' : '';
      };

      const rawDateType = get(['datetype', 'type']).toLowerCase();
      rows.push({
        name: get(['name', 'productname', 'product']),
        quantity: get(['quantity', 'qty', 'stock']),
        unitPrice: get(['unitprice', 'price', 'mrp']),
        dateType: rawDateType === 'restock' ? 'restock' : 'expiry',
        relevantDate: get(['relevantdate', 'date', 'expirydate', 'restockdate']),
        category: get(['category', 'dept']),
        sku: get(['sku', 'code']),
        minThreshold: get(['minthreshold', 'min', 'minimum']),
        maxStock: get(['maxstock', 'max', 'target']),
        supplierName: get(['suppliername', 'supplier']),
      });
    }
    return rows;
  }

  // Also parse quick supplier bill / ledger lines: "Name, qty, price[, date][, category]"
  const defaultDate = new Date(Date.now() + 14 * 86400000).toISOString().slice(0, 10);
  const quickRows: Partial<ProductInput>[] = [];
  for (const line of lines) {
    const parts = line.includes(',')
      ? splitLine(line)
      : line.split(/\s*[|;-]\s*/).map((p) => p.trim());
    if (parts.length < 3) continue;
    const qtyClean = parts[1].replace(/[^\d.-]/g, '');
    const priceClean = parts[2].replace(/[^\d.]/g, '');
    quickRows.push({
      name: parts[0],
      quantity: qtyClean,
      unitPrice: priceClean,
      dateType: 'expiry',
      relevantDate: parts[3] || defaultDate,
      category: parts[4] || 'General Grocery',
    });
  }
  return quickRows;
}

export function downloadCsv(
  filename: string,
  headers: string[],
  rows: Array<Array<string | number>>
): void {
  const csv = [
    headers.map(sanitizeCsvCell).join(','),
    ...rows.map((r) => r.map(sanitizeCsvCell).join(',')),
  ].join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}
