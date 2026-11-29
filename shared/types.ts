export type DateType = 'expiry' | 'restock';

export type WorkspaceMode = 'demo' | 'fresh';

export type UiLanguage = 'en' | 'hi' | 'mr';

export interface Product {
  id: string;
  name: string;
  quantity: number;
  unitPrice: number; // INR
  dateType: DateType;
  relevantDate: string; // YYYY-MM-DD
  category: string;
  sku: string;
  minThreshold: number;
  maxStock: number;
  supplierName: string;
  createdAt: string;
  updatedAt: string;
}

export interface ProductInput {
  name: string;
  quantity: number | string;
  unitPrice: number | string;
  dateType: DateType;
  relevantDate: string;
  category?: string;
  sku?: string;
  minThreshold?: number | string;
  maxStock?: number | string;
  supplierName?: string;
}

export interface StockAdjustRequest {
  delta: number;
  reason?: string;
}

export interface ShopSettings {
  shopName: string;
  locality: string;
  expiryWarningDays: number;
  excessStockMultiplier: number;
  defaultMinThreshold: number;
  currency: 'INR';
}

export type StockStatus =
  | 'expired'
  | 'near_expiry'
  | 'low_stock'
  | 'excess_stock'
  | 'healthy';

export interface ClearanceItem {
  productId: string;
  productName: string;
  category: string;
  quantity: number;
  unitPrice: number;
  urgency: 'critical' | 'high' | 'medium';
  reason: string;
  suggestedAction: string;
  suggestedDiscountRange: string | null;
  discountedPriceMin?: number | null;
  discountedPriceMax?: number | null;
  daysUntilExpiry: number | null;
  isAssumptionBased: boolean;
}

export interface RestockAlert {
  productId: string;
  productName: string;
  category: string;
  currentStock: number;
  minThreshold: number;
  suggestedReorderQty: number;
  explanation: string;
}

export interface BundleRecommendation {
  id: string;
  title: string;
  productIds: string[];
  productNames: string[];
  combinedOriginalPrice: number;
  suggestedDiscountRange: string;
  reason: string;
  movesExcessOrExpiring: boolean;
  source: 'gemini' | 'fallback';
}

export interface InventorySummary {
  totalItems: number;
  totalUnits: number;
  totalValue: number;
  urgentClearanceCount: number;
  lowStockCount: number;
  bundleCount: number;
  healthScore: number;
  healthLabel: 'Optimal' | 'Attention Needed' | 'Action Required';
  healthyCount: number;
  excessCount: number;
  expiringCount: number;
}

export interface TriageResult {
  summary: InventorySummary;
  clearance: ClearanceItem[];
  restock: RestockAlert[];
  bundles: BundleRecommendation[];
  aiNarrative: string;
  aiSource: 'gemini' | 'fallback';
  aiNote?: string;
  generatedAt: string;
}

export type PromoLanguage = 'English' | 'Hindi' | 'Marathi';
export type PromoTone = 'Friendly' | 'Urgent' | 'Festive' | 'Professional';
export type PromoChannel = 'WhatsApp Broadcast' | 'In-store Signboard';

export interface PromoRequest {
  targetType: 'product' | 'bundle';
  targetId: string;
  language: PromoLanguage;
  tone: PromoTone;
  channel: PromoChannel;
  approvedDiscount?: string;
  shopName?: string;
  locality?: string;
  mode?: WorkspaceMode;
}

export interface PromoResponse {
  message: string;
  headline?: string;
  source: 'gemini' | 'fallback';
  note?: string;
  verifiedPriceText: string;
  generatedAt: string;
}

export interface AdvisorRequest {
  question: string;
  mode?: WorkspaceMode;
}

export interface AdvisorResponse {
  answer: string;
  highlights: string[];
  source: 'gemini' | 'fallback';
  note?: string;
  generatedAt: string;
}

export interface ActivityEntry {
  id: string;
  action: 'added' | 'updated' | 'deleted' | 'imported' | 'reset' | 'sold' | 'restocked';
  description: string;
  timestamp: string;
}
