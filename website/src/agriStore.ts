import type { StoreProduct } from "./storeUtils";

export type AgriChannel = "subsidized" | "online";

export interface AffiliateEnvConfig {
  amazonTag?: string;
  flipkartAffid?: string;
  /** Full prefix template containing "{query}" or a bare BigHaat affiliate ref. */
  bighaatPrefix?: string;
}

const FALLBACK_AMAZON = "https://www.amazon.in/s?k={query}";
const FALLBACK_FLIPKART = "https://www.flipkart.com/search?q={query}";
const FALLBACK_BIGHAAT = "https://www.bighaat.com/search?q={query}";

function trimOrUndefined(value: string | null | undefined): string | undefined {
  const trimmed = value?.trim();
  return trimmed ? trimmed : undefined;
}

export function readAffiliateEnv(
  source: Record<string, string | undefined> = import.meta.env as Record<string, string | undefined>,
): AffiliateEnvConfig {
  return {
    amazonTag: trimOrUndefined(source.VITE_AMAZON_AFFILIATE_TAG),
    flipkartAffid: trimOrUndefined(source.VITE_FLIPKART_AFFID),
    bighaatPrefix: trimOrUndefined(source.VITE_BIGHAAT_AFFILIATE_PREFIX),
  };
}

export function buildAmazonUrl(
  query: string,
  config: AffiliateEnvConfig = {},
): string {
  const encoded = encodeURIComponent(query.trim());
  const tag = trimOrUndefined(config.amazonTag);
  return tag
    ? `https://www.amazon.in/s?k=${encoded}&tag=${encodeURIComponent(tag)}`
    : FALLBACK_AMAZON.replace("{query}", encoded);
}

export function buildFlipkartUrl(
  query: string,
  config: AffiliateEnvConfig = {},
): string {
  const encoded = encodeURIComponent(query.trim());
  const affid = trimOrUndefined(config.flipkartAffid);
  return affid
    ? `https://www.flipkart.com/search?q=${encoded}&affid=${encodeURIComponent(affid)}`
    : FALLBACK_FLIPKART.replace("{query}", encoded);
}

/**
 * BigHaat: if VITE_BIGHAAT_AFFILIATE_PREFIX contains "{query}", it is used as a
 * full URL template. Otherwise it is appended as "&affid=" (if it looks like a
 * bare ref) or as a raw suffix when it already starts with "&" / "?".
 */
export function buildBigHaatUrl(
  query: string,
  config: AffiliateEnvConfig = {},
): string {
  const encoded = encodeURIComponent(query.trim());
  const prefix = trimOrUndefined(config.bighaatPrefix);
  if (!prefix) return FALLBACK_BIGHAAT.replace("{query}", encoded);
  if (prefix.includes("{query}")) return prefix.replaceAll("{query}", encoded);
  if (prefix.startsWith("&") || prefix.startsWith("?")) {
    return `https://www.bighaat.com/search?q=${encoded}${prefix}`;
  }
  return `https://www.bighaat.com/search?q=${encoded}&affid=${encodeURIComponent(prefix)}`;
}

const SUBSIDIZED_IDS = new Set([
  "urea-46n-50kg",
  "dap-18-46-0-50kg",
  "mop-0-0-60-50kg",
  "npk-20-20-0-13-50kg",
  "npk-10-26-26-50kg",
  "gypsum-50kg",
]);

const SUBSIDIZED_RE =
  /\burea\b|\bdap\b|muriate of potash|\bmop\b|di.?ammonium phosphate|\bnpk\b|\bgypsum\b/i;

export function classifyProduct(
  product: Pick<StoreProduct, "id" | "name" | "category">,
): AgriChannel {
  if (SUBSIDIZED_IDS.has(product.id)) return "subsidized";
  if (SUBSIDIZED_RE.test(product.name) || SUBSIDIZED_RE.test(product.category)) {
    return "subsidized";
  }
  return "online";
}

export function isSubsidizedFco(product: Pick<StoreProduct, "id" | "name" | "category">): boolean {
  return classifyProduct(product) === "subsidized";
}

export function isOnlineBuyable(product: Pick<StoreProduct, "id" | "name" | "category">): boolean {
  return classifyProduct(product) === "online";
}


export interface MarketplaceLinks { amazon: string; flipkart: string; bighaat: string; }

export function buildMarketplaceLinks(query: string, config: AffiliateEnvConfig = {}): MarketplaceLinks {
  return { amazon: buildAmazonUrl(query, config), flipkart: buildFlipkartUrl(query, config), bighaat: buildBigHaatUrl(query, config) };
}

export const SUPPLEMENTAL_ONLINE_PRODUCTS: StoreProduct[] = [
  { id: "bio-fertilizer-azotobacter-1kg", name: "Bio-fertilizer Azotobacter", category: "Bio-fertilizers", description: "Nitrogen-fixing bio-fertilizer; follow label dosage and storage directions.", packSize: "1 kg pack", crops: ["Rice", "Cotton", "Chilli"], mrpPaise: null, governmentPricePaise: null, directPricePaise: null, governmentOutlet: false, directPartner: false, priceBasis: "Price checked on the marketplace at checkout", mrp: null, governmentPrice: null, directPrice: null },
  { id: "knapsack-sprayer-16l", name: "Knapsack Sprayer", category: "Sprayers & Tools", description: "16-litre manual knapsack sprayer for plant-protection sprays.", packSize: "16 litre", crops: ["Rice", "Cotton", "Chilli"], mrpPaise: null, governmentPricePaise: null, directPricePaise: null, governmentOutlet: false, directPartner: false, priceBasis: "Price checked on the marketplace at checkout", mrp: null, governmentPrice: null, directPrice: null },
  { id: "hand-weeder-tool", name: "Hand Weeder Tool", category: "Sprayers & Tools", description: "Manual hand weeder for inter-row weed removal.", packSize: "1 piece", crops: ["Rice", "Cotton", "Chilli"], mrpPaise: null, governmentPricePaise: null, directPricePaise: null, governmentOutlet: false, directPartner: false, priceBasis: "Price checked on the marketplace at checkout", mrp: null, governmentPrice: null, directPrice: null },
];

export function marketplaceQueryFor(product: Pick<StoreProduct, "name" | "packSize">): string {
  return `${product.name} ${product.packSize}`.replace(/\s+/g, " ").trim();
}

const BASE_PRODUCT: StoreProduct = {
  id: "", name: "", category: "", description: "", packSize: "",
  crops: ["Rice", "Cotton", "Chilli"],
  mrpPaise: null, governmentPricePaise: null, directPricePaise: null,
  governmentOutlet: false, directPartner: false, priceBasis: "",
  mrp: null, governmentPrice: null, directPrice: null,
};

export function fallbackCatalog(): StoreProduct[] {
  const fco = (id: string, name: string, category: string, description: string, packSize: string): StoreProduct =>
    ({ ...BASE_PRODUCT, id, name, category, description, packSize, governmentOutlet: true, priceBasis: "Confirm current MRP/subsidy at the local authorised outlet" });
  const online = (id: string, name: string, category: string, description: string, packSize: string): StoreProduct =>
    ({ ...BASE_PRODUCT, id, name, category, description, packSize, directPartner: true, priceBasis: "Price checked on the marketplace at checkout" });
  return [
    fco("urea-46n-50kg", "Urea (46% N)", "Fertilizers", "50 kg bag; quantity from your Soil Health Card dosage.", "50 kg bag"),
    fco("dap-18-46-0-50kg", "DAP 18:46:0", "Fertilizers", "50 kg bag; nitrogen from DAP is credited in the dosage calculation.", "50 kg bag"),
    fco("mop-0-0-60-50kg", "MOP (60% K2O)", "Fertilizers", "50 kg bag; confirm crop and soil-test suitability at the outlet.", "50 kg bag"),
    fco("npk-20-20-0-13-50kg", "NPK 20:20:0:13", "NPK Blends", "Bagged fertilizer; confirm nutrient grade and crop requirement.", "50 kg bag"),
    fco("npk-10-26-26-50kg", "NPK 10:26:26", "NPK Blends", "Bagged fertilizer; apply only against crop and soil-test needs.", "50 kg bag"),
    fco("gypsum-50kg", "Gypsum (50 kg bag)", "Soil Amendments", "Apply only against the explicit gypsum requirement on the Soil Health Card.", "50 kg bag"),
    online("vermicompost-50kg", "Vermicompost", "Organic Fertilizers", "Organic soil amendment; verify quality and label before use.", "50 kg bag"),
    online("neem-cake-25kg", "Neem Cake", "Organic Fertilizers", "Neem-based soil input; use only as directed on the product label.", "25 kg bag"),
    online("zinc-sulphate-10kg", "Zinc Sulphate", "Micronutrients", "Micronutrient product; confirm formulation and soil-test need.", "10 kg bag"),
    online("micronutrient-mix-5kg", "Multi-micronutrient Mix", "Micronutrients", "Use only if crop, soil test, and product label support application.", "5 kg bag"),
    online("neem-oil-1l", "Neem Oil Bio-pesticide", "Bio-pesticides", "Botanical crop-protection input; follow label and local advice.", "1 litre"),
    online("trichoderma-1kg", "Trichoderma Bio-fungicide", "Bio-pesticides", "Biological input; check storage, registration, and label claims.", "1 kg pack"),
    ...SUPPLEMENTAL_ONLINE_PRODUCTS,
  ];
}

export function mergeSupplementalCatalog(products: StoreProduct[]): StoreProduct[] {
  const ids = new Set(products.map((p) => p.id));
  return [...products, ...SUPPLEMENTAL_ONLINE_PRODUCTS.filter((p) => !ids.has(p.id))];
}


export interface MandiListLine {
  productId: string; quantity: number;
  recommendedDosage?: string; requiresReview?: boolean;
}

export function upsertMandiListLine(list: MandiListLine[], next: MandiListLine): MandiListLine[] {
  const index = list.findIndex((line) => line.productId === next.productId);
  if (index < 0) return [...list, next];
  return list.map((line, i) => (i === index ? next : line));
}

export function buildMandiListText(
  lines: Array<MandiListLine & { name: string; packSize: string }>, header: string,
): string {
  const body = lines.map((line) => {
    const dosage = line.recommendedDosage ? ` — ${line.recommendedDosage}` : "";
    const review = line.requiresReview ? " (!)" : "";
    return `• ${line.name} (${line.packSize}) × ${line.quantity}${dosage}${review}`;
  }).join("\n");
  return lines.length ? `${header}\n${body}` : header;
}

export interface DealerWaitlistConfig { email?: string; whatsapp?: string; }

export function readDealerWaitlistConfig(
  source: Record<string, string | undefined> = import.meta.env as Record<string, string | undefined>,
): DealerWaitlistConfig {
  return {
    email: trimOrUndefined(source.VITE_DEALER_WAITLIST_EMAIL),
    whatsapp: trimOrUndefined(source.VITE_DEALER_WAITLIST_WHATSAPP),
  };
}

export function buildDealerWaitlistHref(config: DealerWaitlistConfig, subject: string, body: string): string {
  const whatsapp = trimOrUndefined(config.whatsapp)?.replace(/[^\d]/g, "");
  if (whatsapp) return `https://wa.me/${whatsapp}?text=${encodeURIComponent(`${subject}\n${body}`)}`;
  const address = trimOrUndefined(config.email) || "partners@ayvam.ai";
  return `mailto:${address}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}
