import type {
  BundleRecommendation,
  ClearanceItem,
  PromoChannel,
  PromoLanguage,
  PromoResponse,
  PromoTone,
  RestockAlert,
  ShopSettings,
} from '../shared/types.js';

const USER_INPUT_TAG_RE = /<\/?\s*user_input\s*>/gi;

/**
 * Neutralizes XML delimiter breakout attempts before placing untrusted strings inside `<user_input>`.
 */
export function sanitizePromptDelimiter(value: string): string {
  return value.replace(USER_INPUT_TAG_RE, '[user_input_tag]');
}

/**
 * Generates deterministic triage narrative commentary when Gemini is unconfigured or unavailable.
 */
export function buildFallbackNarrative(
  clearance: ClearanceItem[],
  restock: RestockAlert[],
  bundles: BundleRecommendation[],
  settings: ShopSettings
): string {
  const parts: string[] = [];
  if (clearance.length > 0) {
    const top = clearance[0];
    parts.push(
      `Prioritize clearing ${clearance.length} flagged item(s), starting with ${top.productName} (${top.quantity} units).`
    );
  } else {
    parts.push(`No urgent expiry or excess stock risks detected at ${settings.shopName}.`);
  }
  if (restock.length > 0) {
    parts.push(
      `${restock.length} essential item(s) including ${restock[0].productName} are below minimum threshold and need restocking.`
    );
  }
  if (bundles.length > 0) {
    parts.push(
      `Use the "${bundles[0].title}" bundle in Promo Studio to turn slow-moving stock into neighborhood footfall.`
    );
  }
  return parts.join(' ');
}

/**
 * Builds verified EN/HI/MR WhatsApp or Signboard promotions using shopkeeper-approved offers only.
 */
export function buildFallbackPromo(
  params: {
    itemTitle: string;
    verifiedPriceText: string;
    urgencyText: string;
    language: PromoLanguage;
    tone: PromoTone;
    channel: PromoChannel;
    approvedDiscount?: string;
    shopName: string;
    locality: string;
  },
  fallbackNote?: string
): PromoResponse {
  const {
    itemTitle,
    verifiedPriceText,
    urgencyText,
    language,
    tone,
    channel,
    approvedDiscount,
    shopName,
    locality,
  } = params;

  const offer = approvedDiscount?.trim();
  let headline: string;
  let message: string;

  if (language === 'Hindi') {
    headline = offer ? `${itemTitle} — ${offer}` : `${itemTitle} — ताज़ा स्टॉक उपलब्ध`;
    const greeting =
      tone === 'Festive'
        ? `शुभ अवसर पर ${shopName} की ओर से विशेष सूचना!`
        : tone === 'Urgent'
          ? `सीमित समय और सीमित स्टॉक — ${shopName}!`
          : `${shopName} (${locality}) से नमस्ते!`;
    const offerLine = offer ? `विशेष ऑफर: ${offer}। ` : '';
    message =
      channel === 'In-store Signboard'
        ? `${headline}\n${verifiedPriceText}\n${offerLine}${urgencyText}\nकाउंटर पर आज ही प्राप्त करें — ${shopName}`
        : `${greeting}\n\n${itemTitle} अब उपलब्ध है (${verifiedPriceText})।\n${offerLine}${urgencyText}\n\nआज ही ${shopName}, ${locality} पर आएं या इस संदेश पर रिप्लाई कर अपना ऑर्डर बुक करें।`;
  } else if (language === 'Marathi') {
    headline = offer ? `${itemTitle} — ${offer}` : `${itemTitle} — ताजा साठा उपलब्ध`;
    const greeting =
      tone === 'Festive'
        ? `सणासुदीनिमित्त ${shopName} कडून खास ऑफर!`
        : tone === 'Urgent'
          ? `मर्यादित साठा! आजच लाभ घ्या — ${shopName}`
          : `${shopName} (${locality}) कडून नमस्कार!`;
    const offerLine = offer ? `खास सवलत: ${offer}. ` : '';
    message =
      channel === 'In-store Signboard'
        ? `${headline}\n${verifiedPriceText}\n${offerLine}${urgencyText}\nआजच काऊंटरवर विचारा — ${shopName}`
        : `${greeting}\n\n${itemTitle} आता उपलब्ध आहे (${verifiedPriceText}).\n${offerLine}${urgencyText}\n\nआजच ${shopName}, ${locality} येथे भेट द्या किंवा या मेसेजवर रिप्लाय करून ऑर्डर नोंदवा.`;
  } else {
    headline = offer ? `${itemTitle} — ${offer}` : `Fresh at ${shopName}: ${itemTitle}`;
    const opener =
      tone === 'Urgent'
        ? `Limited stock alert from ${shopName}, ${locality}!`
        : tone === 'Festive'
          ? `Celebrate with neighborhood freshness at ${shopName}!`
          : tone === 'Professional'
            ? `Neighborhood Stock Update — ${shopName} (${locality})`
            : `Hello neighbors! Fresh update from ${shopName}, ${locality}:`;
    const offerLine = offer ? `Approved Offer: ${offer}. ` : '';
    message =
      channel === 'In-store Signboard'
        ? `${headline.toUpperCase()}\n${verifiedPriceText}\n${offerLine}${urgencyText}\nAsk at the counter today!`
        : `${opener}\n\n${itemTitle} — ${verifiedPriceText}.\n${offerLine}${urgencyText}\n\nDrop by ${shopName} today or reply to this message to reserve yours before stock runs out.`;
  }

  return {
    headline,
    message,
    source: 'fallback',
    note: fallbackNote || 'Crafted using verified ShopSense retail template.',
    verifiedPriceText,
    generatedAt: new Date().toISOString(),
  };
}
