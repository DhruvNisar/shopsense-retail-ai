import type {
  DateType,
  ProductInput,
  ShopSettings,
  StockAdjustRequest,
} from './types.js';

export interface ValidationResult<T> {
  valid: boolean;
  data?: T;
  errors: Record<string, string>;
}

/**
 * Strips HTML tags, control characters, and collapses whitespace to prevent XSS/injection.
 */
export function sanitizeText(value: unknown, maxLength = 120): string {
  if (typeof value !== 'string') return '';
  let cleaned = '';
  for (const ch of value.replace(/<[^>]*>/g, '')) {
    const code = ch.charCodeAt(0);
    if (code >= 32 && code !== 127) {
      cleaned += ch;
    }
  }
  return cleaned.replace(/\s+/g, ' ').trim().slice(0, maxLength);
}

/**
 * Escapes spreadsheet formula prefixes (=, +, -, @, tab, CR) and quotes CSV cells safely.
 */
export function sanitizeCsvCell(val: string | number | null | undefined): string {
  let str = String(val ?? '');
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  if (str.includes(',') || str.includes('"') || str.includes('\n') || str.includes('\r')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

/**
 * Parses a YYYY-MM-DD or DD/MM/YYYY date string into canonical YYYY-MM-DD.
 * Returns null if invalid.
 */
export function parseValidDate(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;

  let year: number;
  let month: number;
  let day: number;

  const isoMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(trimmed);
  const inMatch = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(trimmed);

  if (isoMatch) {
    year = Number(isoMatch[1]);
    month = Number(isoMatch[2]);
    day = Number(isoMatch[3]);
  } else if (inMatch) {
    day = Number(inMatch[1]);
    month = Number(inMatch[2]);
    year = Number(inMatch[3]);
  } else {
    return null;
  }

  if (year < 2000 || year > 2100 || month < 1 || month > 12 || day < 1 || day > 31) {
    return null;
  }

  const d = new Date(Date.UTC(year, month - 1, day));
  if (
    d.getUTCFullYear() !== year ||
    d.getUTCMonth() !== month - 1 ||
    d.getUTCDate() !== day
  ) {
    return null;
  }

  const mm = String(month).padStart(2, '0');
  const dd = String(day).padStart(2, '0');
  return `${year}-${mm}-${dd}`;
}

export interface SanitizedProductFields {
  name: string;
  quantity: number;
  unitPrice: number;
  dateType: DateType;
  relevantDate: string;
  category: string;
  sku: string;
  minThreshold: number;
  maxStock: number;
  supplierName: string;
}

export function validateProductInput(
  input: Partial<ProductInput>,
  defaults: Partial<ShopSettings> = {}
): ValidationResult<SanitizedProductFields> {
  const errors: Record<string, string> = {};

  const name = sanitizeText(input.name, 100);
  if (!name || name.length < 2) {
    errors.name = 'Product name must be at least 2 characters.';
  }

  const rawQty =
    typeof input.quantity === 'string' && input.quantity.trim() === ''
      ? NaN
      : Number(input.quantity);
  if (!Number.isFinite(rawQty) || !Number.isInteger(rawQty) || rawQty < 0 || rawQty > 1_000_000) {
    errors.quantity = 'Quantity must be a whole number of 0 or greater.';
  }

  const rawPrice =
    typeof input.unitPrice === 'string' && input.unitPrice.trim() === ''
      ? NaN
      : Number(input.unitPrice);
  if (!Number.isFinite(rawPrice) || rawPrice < 0 || rawPrice > 10_000_000) {
    errors.unitPrice = 'Unit price must be ₹0 or greater.';
  }

  const dateType: DateType =
    input.dateType === 'expiry' || input.dateType === 'restock' ? input.dateType : 'expiry';
  if (input.dateType !== 'expiry' && input.dateType !== 'restock') {
    errors.dateType = 'Date type must be either expiry or restock.';
  }

  const relevantDate = parseValidDate(input.relevantDate);
  if (!relevantDate) {
    errors.relevantDate = 'Enter a valid date (YYYY-MM-DD or DD/MM/YYYY).';
  }

  const defaultMin = defaults.defaultMinThreshold ?? 10;
  const rawMin =
    input.minThreshold === undefined || input.minThreshold === ''
      ? defaultMin
      : Number(input.minThreshold);
  if (!Number.isFinite(rawMin) || !Number.isInteger(rawMin) || rawMin < 0 || rawMin > 100_000) {
    errors.minThreshold = 'Minimum threshold must be a whole number of 0 or greater.';
  }

  const rawMax =
    input.maxStock === undefined || input.maxStock === ''
      ? Math.max(rawMin * 3 || 30, 30)
      : Number(input.maxStock);
  if (!Number.isFinite(rawMax) || !Number.isInteger(rawMax) || rawMax < 1 || rawMax > 1_000_000) {
    errors.maxStock = 'Target max stock must be a whole number of 1 or greater.';
  } else if (Number.isFinite(rawMin) && rawMax < rawMin) {
    errors.maxStock = 'Target max stock cannot be less than minimum threshold.';
  }

  const category = sanitizeText(input.category, 50) || 'General Grocery';
  const sku =
    sanitizeText(input.sku, 32).toUpperCase() ||
    `SKU-${Math.random().toString(36).slice(2, 7).toUpperCase()}`;
  const supplierName = sanitizeText(input.supplierName, 80) || 'Local Supplier';

  if (Object.keys(errors).length > 0) {
    return { valid: false, errors };
  }

  return {
    valid: true,
    errors: {},
    data: {
      name,
      quantity: rawQty,
      unitPrice: Math.round(rawPrice * 100) / 100,
      dateType,
      relevantDate: relevantDate!,
      category,
      sku,
      minThreshold: rawMin,
      maxStock: rawMax,
      supplierName,
    },
  };
}

export function validateStockAdjustment(
  input: Partial<StockAdjustRequest>
): ValidationResult<{ delta: number; reason?: string }> {
  const errors: Record<string, string> = {};
  const delta = Number(input.delta);

  if (
    !Number.isFinite(delta) ||
    !Number.isInteger(delta) ||
    delta === 0 ||
    Math.abs(delta) > 100_000
  ) {
    errors.delta = 'Adjustment quantity must be a non-zero whole number.';
  }

  const reason = sanitizeText(input.reason, 120) || undefined;
  if (Object.keys(errors).length > 0) {
    return { valid: false, errors };
  }

  return { valid: true, errors: {}, data: { delta, reason } };
}

export function validateAdvisorQuestion(input: {
  question?: unknown;
}): ValidationResult<{ question: string }> {
  const question = sanitizeText(input.question, 300);
  if (question.length < 3) {
    return {
      valid: false,
      errors: { question: 'Please ask a question with at least 3 characters.' },
    };
  }
  return { valid: true, errors: {}, data: { question } };
}

export function validatePinInput(input: { pin?: unknown }): ValidationResult<{ pin: string }> {
  const raw = typeof input.pin === 'string' ? input.pin.trim() : '';
  if (!/^\d{4,8}$/.test(raw)) {
    return {
      valid: false,
      errors: { pin: 'Passcode must be 4 to 8 digits.' },
    };
  }
  return { valid: true, errors: {}, data: { pin: raw } };
}

export function validateSettingsInput(
  input: Partial<ShopSettings>
): ValidationResult<ShopSettings> {
  const errors: Record<string, string> = {};
  const shopName = sanitizeText(input.shopName, 80);
  if (!shopName || shopName.length < 2) {
    errors.shopName = 'Shop name must be at least 2 characters.';
  }
  const locality = sanitizeText(input.locality, 80) || 'Neighborhood Market';
  const expiryWarningDays = Number(input.expiryWarningDays ?? 5);
  if (!Number.isInteger(expiryWarningDays) || expiryWarningDays < 1 || expiryWarningDays > 60) {
    errors.expiryWarningDays = 'Expiry warning window must be between 1 and 60 days.';
  }
  const excessStockMultiplier = Number(input.excessStockMultiplier ?? 1.5);
  if (
    !Number.isFinite(excessStockMultiplier) ||
    excessStockMultiplier < 1.1 ||
    excessStockMultiplier > 10
  ) {
    errors.excessStockMultiplier = 'Excess stock multiplier must be between 1.1 and 10.';
  }
  const defaultMinThreshold = Number(input.defaultMinThreshold ?? 10);
  if (
    !Number.isInteger(defaultMinThreshold) ||
    defaultMinThreshold < 1 ||
    defaultMinThreshold > 1000
  ) {
    errors.defaultMinThreshold = 'Default minimum threshold must be between 1 and 1000.';
  }

  if (Object.keys(errors).length > 0) {
    return { valid: false, errors };
  }

  return {
    valid: true,
    errors: {},
    data: {
      shopName,
      locality,
      expiryWarningDays,
      excessStockMultiplier,
      defaultMinThreshold,
      currency: 'INR',
    },
  };
}
