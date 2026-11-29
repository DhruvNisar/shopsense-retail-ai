import type {
  BundleRecommendation,
  ClearanceItem,
  InventorySummary,
  Product,
  RestockAlert,
  ShopSettings,
  StockStatus,
} from './types.js';

export function daysBetween(fromIsoDate: string, toIsoDate: string): number {
  const a = new Date(`${fromIsoDate}T00:00:00Z`).getTime();
  const b = new Date(`${toIsoDate}T00:00:00Z`).getTime();
  return Math.round((b - a) / (1000 * 60 * 60 * 24));
}

export function getTodayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

export function getProductStatus(
  product: Product,
  settings: ShopSettings,
  referenceDate = getTodayIso()
): StockStatus {
  if (product.dateType === 'expiry') {
    const days = daysBetween(referenceDate, product.relevantDate);
    if (days < 0) return 'expired';
    if (days <= settings.expiryWarningDays) return 'near_expiry';
  }

  if (product.quantity <= product.minThreshold) {
    return 'low_stock';
  }

  const excessCutoff = Math.max(
    Math.round(product.maxStock * settings.excessStockMultiplier),
    product.minThreshold * 3
  );
  if (product.quantity > excessCutoff) {
    return 'excess_stock';
  }

  return 'healthy';
}

interface PairingRule {
  id: string;
  title: string;
  keywordsA: string[];
  keywordsB: string[];
  reason: string;
  discount: string;
}

const PAIRING_RULES: PairingRule[] = [
  {
    id: 'bundle-tea-biscuits',
    title: 'Evening Chai & Biscuit Combo',
    keywordsA: ['tea', 'chai'],
    keywordsB: ['biscuit', 'cookie', 'rusk'],
    reason: 'Classic neighborhood tea-time pairing that accelerates biscuit stock turnover.',
    discount: '10–15% off combo',
  },
  {
    id: 'bundle-bread-butter',
    title: 'Morning Breakfast Bread & Butter Pack',
    keywordsA: ['bread', 'pav', 'bun'],
    keywordsB: ['butter', 'jam', 'paneer', 'cheese'],
    reason: 'High-frequency breakfast staple pairing to clear fresh bakery items before expiry.',
    discount: '15–20% off combo',
  },
  {
    id: 'bundle-chips-drink',
    title: 'Match-Night Snacks & Cold Drink Bundle',
    keywordsA: ['chips', 'namkeen', 'snack', 'nachos'],
    keywordsB: ['soda', 'cola', 'drink', 'juice', 'lemon'],
    reason: 'Impulse snack-and-beverage pairing ideal for clearing surplus snack inventory.',
    discount: '10–15% off combo',
  },
  {
    id: 'bundle-rice-oil',
    title: 'Monthly Kitchen Staples Duo',
    keywordsA: ['rice', 'basmati', 'atta', 'flour'],
    keywordsB: ['oil', 'ghee', 'dal'],
    reason: 'Essential household staple bundle that increases basket size for regular shoppers.',
    discount: '5–8% off combo',
  },
];

function computeDiscountedPrices(
  unitPrice: number,
  discountRange: string | null
): { min: number | null; max: number | null } {
  if (!discountRange) return { min: null, max: null };
  const nums = discountRange.match(/\d+/g)?.map(Number) ?? [];
  if (nums.length === 0) return { min: null, max: null };
  const minPct = Math.min(...nums);
  const maxPct = Math.max(...nums);
  const round2 = (n: number) => Math.round(n * 100) / 100;
  return {
    min: round2(unitPrice * (1 - maxPct / 100)),
    max: round2(unitPrice * (1 - minPct / 100)),
  };
}

function matchesKeywords(product: Product, keywords: string[]): boolean {
  const hay = `${product.name} ${product.category}`.toLowerCase();
  return keywords.some((kw) => hay.includes(kw));
}

export function runDeterministicTriage(
  products: Product[],
  settings: ShopSettings,
  referenceDate = getTodayIso()
): {
  summary: InventorySummary;
  clearance: ClearanceItem[];
  restock: RestockAlert[];
  bundles: BundleRecommendation[];
} {
  const clearance: ClearanceItem[] = [];
  const restock: RestockAlert[] = [];

  let totalUnits = 0;
  let totalValue = 0;
  let healthyCount = 0;
  let excessCount = 0;
  let expiringCount = 0;

  for (const p of products) {
    totalUnits += p.quantity;
    totalValue += p.quantity * p.unitPrice;
    const status = getProductStatus(p, settings, referenceDate);

    if (status === 'healthy') {
      healthyCount += 1;
    }

    if (status === 'expired' || status === 'near_expiry') {
      expiringCount += 1;
      const days = daysBetween(referenceDate, p.relevantDate);
      const urgency: ClearanceItem['urgency'] =
        days <= 1 ? 'critical' : days <= 3 ? 'high' : 'medium';
      const discountRange =
        days < 0 ? null : days <= 1 ? '25–40%' : days <= 3 ? '15–25%' : '10–15%';
      const computed = computeDiscountedPrices(p.unitPrice, discountRange);

      clearance.push({
        productId: p.id,
        productName: p.name,
        category: p.category,
        quantity: p.quantity,
        unitPrice: p.unitPrice,
        urgency,
        daysUntilExpiry: days,
        reason:
          days < 0
            ? `Expired ${Math.abs(days)} day(s) ago (${p.relevantDate}). Immediate shelf inspection required.`
            : days === 0
              ? `Expires today (${p.relevantDate}) with ${p.quantity} units remaining.`
              : `Expires in ${days} day(s) (${p.relevantDate}) with ${p.quantity} units in stock.`,
        suggestedAction:
          days < 0
            ? 'Remove from active shelf immediately and verify disposal/return policy.'
            : days <= 1
              ? 'Run same-day counter flash deal and neighborhood WhatsApp alert.'
              : 'Feature at checkout counter and pair in a hyperlocal combo offer.',
        suggestedDiscountRange: discountRange,
        discountedPriceMin: computed.min,
        discountedPriceMax: computed.max,
        isAssumptionBased: true,
      });
    } else if (status === 'excess_stock') {
      excessCount += 1;
      const ratio = Math.round((p.quantity / Math.max(p.maxStock, 1)) * 10) / 10;
      const computed = computeDiscountedPrices(p.unitPrice, '10–15%');
      clearance.push({
        productId: p.id,
        productName: p.name,
        category: p.category,
        quantity: p.quantity,
        unitPrice: p.unitPrice,
        urgency: ratio >= 2.2 ? 'high' : 'medium',
        daysUntilExpiry:
          p.dateType === 'expiry' ? daysBetween(referenceDate, p.relevantDate) : null,
        reason: `Stock (${p.quantity} units) is ${ratio}x your target max (${p.maxStock} units), tying up ₹${(
          p.quantity * p.unitPrice
        ).toLocaleString('en-IN')} in working capital.`,
        suggestedAction: 'Promote as a multi-buy or bundle with a complementary fast-moving item.',
        suggestedDiscountRange: '10–15%',
        discountedPriceMin: computed.min,
        discountedPriceMax: computed.max,
        isAssumptionBased: true,
      });
    }

    if (status === 'low_stock' || (p.quantity <= p.minThreshold && status !== 'expired')) {
      const target = Math.max(p.maxStock, p.minThreshold * 2);
      const suggestedReorderQty = Math.max(target - p.quantity, 1);
      restock.push({
        productId: p.id,
        productName: p.name,
        category: p.category,
        currentStock: p.quantity,
        minThreshold: p.minThreshold,
        suggestedReorderQty,
        explanation:
          p.quantity === 0
            ? `Out of stock (minimum threshold is ${p.minThreshold} units). Reorder from ${p.supplierName}.`
            : `Only ${p.quantity} unit(s) left, at or below your ${p.minThreshold}-unit minimum threshold.`,
      });
    }
  }

  const urgencyRank = { critical: 0, high: 1, medium: 2 };
  clearance.sort((a, b) => urgencyRank[a.urgency] - urgencyRank[b.urgency]);
  restock.sort((a, b) => a.currentStock - b.currentStock);

  const clearanceIds = new Set(clearance.map((c) => c.productId));
  const bundles: BundleRecommendation[] = [];

  for (const rule of PAIRING_RULES) {
    const candidatesA = products.filter(
      (p) => p.quantity > 0 && matchesKeywords(p, rule.keywordsA)
    );
    const candidatesB = products.filter(
      (p) => p.quantity > 0 && matchesKeywords(p, rule.keywordsB)
    );
    if (candidatesA.length === 0 || candidatesB.length === 0) continue;

    const pickA = candidatesA.find((p) => clearanceIds.has(p.id)) ?? candidatesA[0];
    const pickB =
      candidatesB.find((p) => p.id !== pickA.id && clearanceIds.has(p.id)) ??
      candidatesB.find((p) => p.id !== pickA.id);

    if (!pickB) continue;

    const movesExcessOrExpiring = clearanceIds.has(pickA.id) || clearanceIds.has(pickB.id);
    bundles.push({
      id: rule.id,
      title: rule.title,
      productIds: [pickA.id, pickB.id],
      productNames: [pickA.name, pickB.name],
      combinedOriginalPrice: Math.round((pickA.unitPrice + pickB.unitPrice) * 100) / 100,
      suggestedDiscountRange: rule.discount,
      reason: rule.reason,
      movesExcessOrExpiring,
      source: 'fallback',
    });
  }

  bundles.sort((a, b) => Number(b.movesExcessOrExpiring) - Number(a.movesExcessOrExpiring));

  let healthScore = 100;
  if (products.length > 0) {
    const penalty =
      clearance.filter((c) => c.urgency === 'critical').length * 16 +
      clearance.filter((c) => c.urgency === 'high').length * 10 +
      clearance.filter((c) => c.urgency === 'medium').length * 5 +
      restock.length * 8;
    healthScore = Math.max(15, Math.min(100, Math.round(100 - penalty)));
  }

  const healthLabel: InventorySummary['healthLabel'] =
    healthScore >= 80 ? 'Optimal' : healthScore >= 55 ? 'Attention Needed' : 'Action Required';

  return {
    summary: {
      totalItems: products.length,
      totalUnits,
      totalValue: Math.round(totalValue * 100) / 100,
      urgentClearanceCount: clearance.length,
      lowStockCount: restock.length,
      bundleCount: bundles.length,
      healthScore,
      healthLabel,
      healthyCount,
      excessCount,
      expiringCount,
    },
    clearance,
    restock,
    bundles,
  };
}

export function buildDeterministicAdvisorAnswer(
  question: string,
  products: Product[],
  settings: ShopSettings,
  referenceDate = getTodayIso()
): { answer: string; highlights: string[] } {
  if (products.length === 0) {
    return {
      answer: `Your ledger for ${settings.shopName} has no products yet. Add stock manually or import a CSV first so I can calculate clearance priorities, restock quantities, and combos.`,
      highlights: ['0 products in current workspace'],
    };
  }

  const triage = runDeterministicTriage(products, settings, referenceDate);
  const q = question.toLowerCase();
  const highlights: string[] = [];

  if (q.includes('restock') || q.includes('reorder') || q.includes('low') || q.includes('order')) {
    if (triage.restock.length === 0) {
      return {
        answer: `All ${products.length} products at ${settings.shopName} are currently above their minimum stock thresholds. No urgent restocking needed today.`,
        highlights: ['0 low-stock alerts'],
      };
    }
    const top = triage.restock.slice(0, 3);
    top.forEach((r) =>
      highlights.push(`${r.productName}: ${r.currentStock} left -> reorder ${r.suggestedReorderQty}`)
    );
    return {
      answer: `${triage.restock.length} item(s) are at or below minimum threshold. Start by reordering ${top
        .map((r) => `${r.productName} (+${r.suggestedReorderQty} units)`)
        .join(', ')}.`,
      highlights,
    };
  }

  if (q.includes('bundle') || q.includes('combo') || q.includes('offer') || q.includes('promo')) {
    if (triage.bundles.length === 0) {
      const topClearance = triage.clearance[0];
      return {
        answer: topClearance
          ? `No preset pairing matched your stock, so feature ${topClearance.productName} (₹${topClearance.unitPrice}, ${topClearance.quantity} units) directly in Promo Studio.`
          : `All items are moving evenly; pick any hero staple in Promo Studio to run a friendly neighborhood broadcast.`,
        highlights: topClearance ? [`Top promo pick: ${topClearance.productName}`] : [],
      };
    }
    triage.bundles.slice(0, 3).forEach((b) =>
      highlights.push(`${b.title} (₹${b.combinedOriginalPrice}, ${b.suggestedDiscountRange})`)
    );
    const first = triage.bundles[0];
    return {
      answer: `Best combo today is "${first.title}" (${first.productNames.join(' + ')}) at ₹${first.combinedOriginalPrice} combined MRP (${first.suggestedDiscountRange}). Open Promo Studio to generate WhatsApp or counter signboard copy.`,
      highlights,
    };
  }

  const topClear = triage.clearance.slice(0, 2);
  const topRestock = triage.restock.slice(0, 2);
  topClear.forEach((c) => highlights.push(`Clear: ${c.productName} (${c.quantity}u @ ₹${c.unitPrice})`));
  topRestock.forEach((r) => highlights.push(`Reorder: ${r.productName} (${r.currentStock}/${r.minThreshold})`));

  return {
    answer: `${settings.shopName} holds ${triage.summary.totalUnits} units worth ₹${triage.summary.totalValue.toLocaleString('en-IN')} (Health ${triage.summary.healthScore}/100). Focus on ${triage.clearance.length} clearance item(s)${
      topClear[0] ? ` led by ${topClear[0].productName}` : ''
    } and ${triage.restock.length} low-stock alert(s)${
      topRestock[0] ? ` starting with ${topRestock[0].productName}` : ''
    }.`,
    highlights: highlights.slice(0, 4),
  };
}
