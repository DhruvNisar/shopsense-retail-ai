import type { ActivityEntry, Product, ShopSettings } from '../shared/types.js';

export type DemoPresetId = 'kirana' | 'bakery' | 'pharmacy';

function offsetDate(daysFromToday: number): string {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() + daysFromToday);
  return d.toISOString().slice(0, 10);
}

export function getDefaultDemoSettings(preset: DemoPresetId = 'kirana'): ShopSettings {
  if (preset === 'bakery') {
    return {
      shopName: 'Sunrise Artisanal Bakery',
      locality: 'Bandra West, Mumbai',
      expiryWarningDays: 3,
      excessStockMultiplier: 1.4,
      defaultMinThreshold: 8,
      currency: 'INR',
    };
  }
  if (preset === 'pharmacy') {
    return {
      shopName: 'Arogya Community Pharmacy',
      locality: 'Kothrud, Pune',
      expiryWarningDays: 14,
      excessStockMultiplier: 1.5,
      defaultMinThreshold: 10,
      currency: 'INR',
    };
  }
  return {
    shopName: 'Annapurna Kirana & Daily Needs',
    locality: 'Indiranagar 12th Main, Bengaluru',
    expiryWarningDays: 5,
    excessStockMultiplier: 1.5,
    defaultMinThreshold: 10,
    currency: 'INR',
  };
}

export function getDefaultFreshSettings(): ShopSettings {
  return {
    shopName: 'My Local Shop',
    locality: 'Neighborhood Market',
    expiryWarningDays: 5,
    excessStockMultiplier: 1.5,
    defaultMinThreshold: 10,
    currency: 'INR',
  };
}

export function createDemoProducts(preset: DemoPresetId = 'kirana'): Product[] {
  const now = new Date().toISOString();

  if (preset === 'bakery') {
    return [
      {
        id: 'bk-sourdough-1',
        name: 'Multigrain Sourdough Loaf',
        quantity: 12,
        unitPrice: 120,
        dateType: 'expiry',
        relevantDate: offsetDate(1),
        category: 'Artisan Breads',
        sku: 'BKR-201',
        minThreshold: 5,
        maxStock: 16,
        supplierName: 'In-house Oven',
        createdAt: now,
        updatedAt: now,
      },
      {
        id: 'bk-croissant-2',
        name: 'Pure Butter Croissant (Pack of 2)',
        quantity: 26,
        unitPrice: 95,
        dateType: 'expiry',
        relevantDate: offsetDate(2),
        category: 'Pastries',
        sku: 'BKR-204',
        minThreshold: 6,
        maxStock: 14,
        supplierName: 'In-house Oven',
        createdAt: now,
        updatedAt: now,
      },
      {
        id: 'bk-coffee-3',
        name: 'Filter Coffee Roast 200g',
        quantity: 3,
        unitPrice: 185,
        dateType: 'restock',
        relevantDate: offsetDate(0),
        category: 'Beverages',
        sku: 'BEV-301',
        minThreshold: 10,
        maxStock: 25,
        supplierName: 'Chikmagalur Estates',
        createdAt: now,
        updatedAt: now,
      },
      {
        id: 'bk-rusk-4',
        name: 'Cardamom Tea Rusk 300g',
        quantity: 48,
        unitPrice: 70,
        dateType: 'expiry',
        relevantDate: offsetDate(35),
        category: 'Tea Accompaniments',
        sku: 'BKR-218',
        minThreshold: 8,
        maxStock: 24,
        supplierName: 'In-house Oven',
        createdAt: now,
        updatedAt: now,
      },
      {
        id: 'bk-butter-5',
        name: 'Cultured Table Butter 200g',
        quantity: 18,
        unitPrice: 130,
        dateType: 'expiry',
        relevantDate: offsetDate(12),
        category: 'Dairy & Spreads',
        sku: 'DRY-110',
        minThreshold: 6,
        maxStock: 20,
        supplierName: 'Amul Distributors',
        createdAt: now,
        updatedAt: now,
      },
    ];
  }

  if (preset === 'pharmacy') {
    return [
      {
        id: 'ph-vitc-1',
        name: 'Vitamin C Chewable Strips (15s)',
        quantity: 22,
        unitPrice: 95,
        dateType: 'expiry',
        relevantDate: offsetDate(8),
        category: 'OTC Wellness',
        sku: 'MED-101',
        minThreshold: 8,
        maxStock: 30,
        supplierName: 'Cipla Care Stockist',
        createdAt: now,
        updatedAt: now,
      },
      {
        id: 'ph-ors-2',
        name: 'Electrolyte ORS Hydration Packs',
        quantity: 65,
        unitPrice: 22,
        dateType: 'expiry',
        relevantDate: offsetDate(90),
        category: 'Hydration & Care',
        sku: 'MED-109',
        minThreshold: 15,
        maxStock: 35,
        supplierName: 'MedPlus Supply',
        createdAt: now,
        updatedAt: now,
      },
      {
        id: 'ph-paracetamol-3',
        name: 'Paracetamol 500mg Tablets',
        quantity: 4,
        unitPrice: 30,
        dateType: 'restock',
        relevantDate: offsetDate(0),
        category: 'Essential Relief',
        sku: 'MED-114',
        minThreshold: 20,
        maxStock: 50,
        supplierName: 'MedPlus Supply',
        createdAt: now,
        updatedAt: now,
      },
      {
        id: 'ph-sanitizer-4',
        name: 'Aloe Hand Sanitizer 250ml',
        quantity: 16,
        unitPrice: 125,
        dateType: 'expiry',
        relevantDate: offsetDate(120),
        category: 'Personal Care',
        sku: 'MED-132',
        minThreshold: 8,
        maxStock: 24,
        supplierName: 'Himalaya Herbals',
        createdAt: now,
        updatedAt: now,
      },
    ];
  }

  return [
    {
      id: 'demo-bread-1',
      name: 'Whole Wheat Sandwich Bread',
      quantity: 14,
      unitPrice: 45,
      dateType: 'expiry',
      relevantDate: offsetDate(2),
      category: 'Bakery & Breads',
      sku: 'BKR-101',
      minThreshold: 6,
      maxStock: 20,
      supplierName: 'Daily Oven Bakers',
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'demo-paneer-2',
      name: 'Fresh Malai Paneer 200g',
      quantity: 9,
      unitPrice: 90,
      dateType: 'expiry',
      relevantDate: offsetDate(1),
      category: 'Dairy & Chilled',
      sku: 'DRY-204',
      minThreshold: 5,
      maxStock: 18,
      supplierName: 'Nandini Dairy Depot',
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'demo-milk-3',
      name: 'Full Cream Milk 1L',
      quantity: 4,
      unitPrice: 68,
      dateType: 'restock',
      relevantDate: offsetDate(0),
      category: 'Dairy & Chilled',
      sku: 'DRY-102',
      minThreshold: 18,
      maxStock: 40,
      supplierName: 'Nandini Dairy Depot',
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'demo-eggs-4',
      name: 'Farm Fresh Eggs (6-Pack)',
      quantity: 3,
      unitPrice: 54,
      dateType: 'expiry',
      relevantDate: offsetDate(9),
      category: 'Dairy & Chilled',
      sku: 'DRY-118',
      minThreshold: 12,
      maxStock: 30,
      supplierName: 'Kaveri Poultry Farms',
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'demo-biscuits-5',
      name: 'Butter Crunch Tea Biscuits',
      quantity: 95,
      unitPrice: 30,
      dateType: 'expiry',
      relevantDate: offsetDate(45),
      category: 'Snacks & Biscuits',
      sku: 'SNK-301',
      minThreshold: 15,
      maxStock: 40,
      supplierName: 'Deccan Distributors',
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'demo-chips-6',
      name: 'Masala Potato Chips 90g',
      quantity: 78,
      unitPrice: 40,
      dateType: 'expiry',
      relevantDate: offsetDate(60),
      category: 'Snacks & Biscuits',
      sku: 'SNK-315',
      minThreshold: 12,
      maxStock: 35,
      supplierName: 'Deccan Distributors',
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'demo-tea-7',
      name: 'Assam Gold Leaf Tea 250g',
      quantity: 22,
      unitPrice: 145,
      dateType: 'restock',
      relevantDate: offsetDate(-3),
      category: 'Beverages',
      sku: 'BEV-402',
      minThreshold: 8,
      maxStock: 30,
      supplierName: 'Nilgiri Tea Co.',
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'demo-soda-8',
      name: 'Fresh Lime Soda 750ml',
      quantity: 24,
      unitPrice: 45,
      dateType: 'expiry',
      relevantDate: offsetDate(75),
      category: 'Beverages',
      sku: 'BEV-411',
      minThreshold: 10,
      maxStock: 36,
      supplierName: 'Metro Beverages',
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'demo-butter-9',
      name: 'Salted Table Butter 100g',
      quantity: 16,
      unitPrice: 58,
      dateType: 'expiry',
      relevantDate: offsetDate(18),
      category: 'Dairy & Chilled',
      sku: 'DRY-209',
      minThreshold: 6,
      maxStock: 25,
      supplierName: 'Nandini Dairy Depot',
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'demo-rice-10',
      name: 'Aged Basmati Rice 5kg',
      quantity: 18,
      unitPrice: 520,
      dateType: 'restock',
      relevantDate: offsetDate(-7),
      category: 'Staples & Grains',
      sku: 'STP-501',
      minThreshold: 6,
      maxStock: 24,
      supplierName: 'Karnataka Grain Mart',
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'demo-oil-11',
      name: 'Cold-Pressed Groundnut Oil 1L',
      quantity: 20,
      unitPrice: 235,
      dateType: 'expiry',
      relevantDate: offsetDate(120),
      category: 'Staples & Grains',
      sku: 'STP-518',
      minThreshold: 8,
      maxStock: 28,
      supplierName: 'Karnataka Grain Mart',
      createdAt: now,
      updatedAt: now,
    },
  ];
}

export function createDemoActivities(preset: DemoPresetId = 'kirana'): ActivityEntry[] {
  const now = Date.now();
  const label =
    preset === 'bakery'
      ? 'Loaded Sunrise Artisanal Bakery demo catalog'
      : preset === 'pharmacy'
        ? 'Loaded Arogya Community Pharmacy demo catalog'
        : 'Loaded Indiranagar Kirana demo catalog (11 items)';

  return [
    {
      id: 'act-demo-1',
      action: 'imported',
      description: label,
      timestamp: new Date(now - 1000 * 60 * 35).toISOString(),
    },
    {
      id: 'act-demo-2',
      action: 'updated',
      description: 'Checked counter stock thresholds and urgent expiry windows',
      timestamp: new Date(now - 1000 * 60 * 12).toISOString(),
    },
  ];
}
