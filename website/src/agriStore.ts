import type { StoreProduct } from "./storeUtils";

export type AgriChannel = "subsidized" | "online";

export interface AffiliateEnvConfig {
  amazonTag?: string;
  flipkartAffid?: string;
  /** Full prefix template containing "{query}" or a bare BigHaat affiliate ref. */
  bighaatPrefix?: string;
  /** Full prefix template containing "{query}" or a bare AgroStar affiliate ref. */
  agrostarPrefix?: string;
}

const FALLBACK_AMAZON = "https://www.amazon.in/s?k={query}";
const FALLBACK_FLIPKART = "https://www.flipkart.com/search?q={query}";
const FALLBACK_BIGHAAT = "https://www.bighaat.com/search?q={query}";
const FALLBACK_AGROSTAR = "https://www.agrostar.in/search?q={query}";

/**
 * Tier 1 — Official Government Subsidy Portals.
 * Subsidized FCO fertilizers (Urea, DAP, MOP, NPK) are booked/stocked via
 * these portals; they may only be sold at authorised outlets on Aadhaar e-PoS.
 */
export interface GovtFertilizerPortal {
  id: "ffs-booking" | "eurvarak-stock" | "ffs-android-app" | "tn-ffs";
  url: string;
}

export const GOVT_FERTILIZER_PORTALS: GovtFertilizerPortal[] = [
  { id: "ffs-booking", url: "https://fsas.agriwelfare.gov.in/" },
  { id: "eurvarak-stock", url: "https://urvarak.nic.in/" },
  { id: "ffs-android-app", url: "https://play.google.com/store/search?q=Framework+for+Fertilizer+Sale&c=apps" },
  { id: "tn-ffs", url: "https://tnagriculture.in/people_app/fertilizer/ffs/en/20/2020" },
];

/** Tier 2 — Official Fertilizer & Agri-Input Company Stores (buy direct). */
export interface OfficialCompanyStore {
  id: string; name: string; url: string; note: string;
}

export const OFFICIAL_COMPANY_STORES: OfficialCompanyStore[] = [
  { id: "iffco-bazar", name: "IFFCO Bazar", url: "https://www.iffcobazar.in/", note: "Nano Urea, Nano DAP, water-soluble NPK, Sagarika, bio-fertilizers" },
  { id: "kribhco", name: "KRIBHCO", url: "https://www.kribhco.net/", note: "Bio-fertilizers & certified seeds" },
  { id: "coromandel-gromor", name: "Coromandel Gromor", url: "https://www.coromandel.biz/", note: "Specialty nutrients & crop protection" },
  { id: "mahadhan", name: "Mahadhan", url: "https://www.mahadhan.co.in/", note: "Crop-specific NPK & micronutrients" },
  { id: "yara-india", name: "Yara India", url: "https://www.yara.in/", note: "Foliar & water-soluble crop nutrition" },
  { id: "upl-nurture", name: "UPL / nurture.farm", url: "https://nurture.farm/", note: "Crop protection & bio-stimulants" },
];

export const IFFCO_BAZAR_URL = "https://www.iffcobazar.in/";

/** Tier 3 — Affiliate Marketplaces (multi-brand e-commerce & agri-input platforms). */
export interface AffiliateMarketplace {
  id: "bighaat" | "agrostar" | "amazon" | "flipkart";
  name: string; baseUrl: string;
}

export const AFFILIATE_MARKETPLACES: AffiliateMarketplace[] = [
  { id: "bighaat", name: "BigHaat", baseUrl: "https://www.bighaat.com/" },
  { id: "agrostar", name: "AgroStar", baseUrl: "https://www.agrostar.in/" },
  { id: "amazon", name: "Amazon India", baseUrl: "https://www.amazon.in/" },
  { id: "flipkart", name: "Flipkart", baseUrl: "https://www.flipkart.com/" },
];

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
    agrostarPrefix: trimOrUndefined(source.VITE_AGROSTAR_AFFILIATE_PREFIX),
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


export function buildAgroStarUrl(
  query: string,
  config: AffiliateEnvConfig = {},
): string {
  const encoded = encodeURIComponent(query.trim());
  const prefix = trimOrUndefined(config.agrostarPrefix);
  if (!prefix) return FALLBACK_AGROSTAR.replace("{query}", encoded);
  if (prefix.includes("{query}")) return prefix.replaceAll("{query}", encoded);
  if (prefix.startsWith("&") || prefix.startsWith("?")) {
    return `https://www.agrostar.in/search?q=${encoded}${prefix}`;
  }
  return `https://www.agrostar.in/search?q=${encoded}&affid=${encodeURIComponent(prefix)}`;
}

export interface MarketplaceLinks { amazon: string; flipkart: string; bighaat: string; agrostar: string; }

export function buildMarketplaceLinks(query: string, config: AffiliateEnvConfig = {}): MarketplaceLinks {
  return { amazon: buildAmazonUrl(query, config), flipkart: buildFlipkartUrl(query, config), bighaat: buildBigHaatUrl(query, config), agrostar: buildAgroStarUrl(query, config) };
}

export function govtPortalUrl(id: GovtFertilizerPortal["id"]): string {
  return GOVT_FERTILIZER_PORTALS.find((p) => p.id === id)?.url ?? GOVT_FERTILIZER_PORTALS[0].url;
}

export function getCompanionInputs(products: StoreProduct[], limit = 3): StoreProduct[] {
  const seen = new Set<string>();
  const result: StoreProduct[] = [];
  for (const product of products) {
    if (classifyProduct(product) !== "online" || seen.has(product.id)) continue;
    seen.add(product.id);
    result.push(product);
    if (result.length >= limit) break;
  }
  return result;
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
  /** Non-catalog treatments (e.g. disease-diagnosis chemicals) carry their own name/pack. */
  customName?: string; customPackSize?: string;
  /** Where the line came from: catalogue, disease diagnosis, or crop calendar. */
  source?: "catalog" | "diagnosis" | "calendar";
  diagnosis?: string; crop?: string;
}

export function mandiLineKey(line: Pick<MandiListLine, "productId" | "customName">): string {
  const custom = (line.customName || "").trim().toLocaleLowerCase("en-IN");
  return custom ? `custom:${custom}` : `product:${line.productId}`;
}

export function upsertMandiListLine(list: MandiListLine[], next: MandiListLine): MandiListLine[] {
  const key = mandiLineKey(next);
  const index = list.findIndex((line) => mandiLineKey(line) === key);
  if (index < 0) return [...list, next];
  return list.map((line, i) => (i === index
    ? { ...next, quantity: Math.max(line.quantity || 1, next.quantity || 1) }
    : line));
}

/** Parse a stored Mandi slip (catalogue lines + diagnosis/calendar custom lines). */
export function parseMandiListLines(value: unknown): MandiListLine[] {
  if (!Array.isArray(value)) return [];
  const out: MandiListLine[] = [];
  for (const raw of value) {
    if (!raw || typeof raw !== "object") continue;
    const line = raw as Record<string, unknown>;
    const productId = typeof line.productId === "string" ? line.productId : "";
    const customName = typeof line.customName === "string" ? line.customName.trim() : "";
    if (!productId && !customName) continue;
    const quantity = typeof line.quantity === "number" && Number.isFinite(line.quantity) && line.quantity > 0
      ? Math.min(100, Math.max(1, Math.round(line.quantity))) : 1;
    out.push({
      productId: productId || `custom:${customName.toLocaleLowerCase("en-IN")}`,
      quantity,
      recommendedDosage: typeof line.recommendedDosage === "string" ? line.recommendedDosage : undefined,
      requiresReview: Boolean(line.requiresReview),
      customName: customName || undefined,
      customPackSize: typeof line.customPackSize === "string" ? line.customPackSize : undefined,
      source: line.source === "diagnosis" || line.source === "calendar" ? line.source : "catalog",
      diagnosis: typeof line.diagnosis === "string" ? line.diagnosis : undefined,
      crop: typeof line.crop === "string" ? line.crop : undefined,
    });
  }
  return out;
}

/** Shared Mandi Dosage Slip storage key (also written directly by diagnosis/calendar bridges). */
export const MANDI_SLIP_STORAGE_KEY = "ayvam-mandi-dosage-slip-v1";
export const MANDI_SLIP_EVENT = "ayvam-mandi-slip-updated";

export function readSharedMandiSlip(storage?: Pick<Storage, "getItem"> | null): MandiListLine[] {
  try {
    const store = storage ?? (typeof localStorage !== "undefined" ? localStorage : null);
    const raw = store?.getItem(MANDI_SLIP_STORAGE_KEY);
    return raw ? parseMandiListLines(JSON.parse(raw)) : [];
  } catch { return []; }
}

export function writeSharedMandiSlip(
  lines: MandiListLine[],
  storage?: Pick<Storage, "setItem"> | null,
  dispatch?: (event: Event) => boolean,
): void {
  try {
    const store = storage ?? (typeof localStorage !== "undefined" ? localStorage : null);
    store?.setItem(MANDI_SLIP_STORAGE_KEY, JSON.stringify(parseMandiListLines(lines)));
  } catch { /* best effort */ }
  try {
    const emit = dispatch ?? (typeof window !== "undefined" ? window.dispatchEvent.bind(window) : undefined);
    if (emit && typeof CustomEvent !== "undefined") emit(new CustomEvent(MANDI_SLIP_EVENT));
    else if (emit && typeof Event !== "undefined") emit(new Event(MANDI_SLIP_EVENT));
  } catch { /* best effort */ }
}

/** Add one treatment/calendar line to the shared slip: deduped and persisted. */
export function addToSharedMandiSlip(
  line: MandiListLine,
  storage?: Pick<Storage, "getItem" | "setItem"> | null,
  dispatch?: (event: Event) => boolean,
): MandiListLine[] {
  const next = upsertMandiListLine(readSharedMandiSlip(storage), {
    ...line, quantity: Math.max(1, Math.round(line.quantity || 1)),
  });
  writeSharedMandiSlip(next, storage, dispatch);
  return next;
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

/**
 * Get recommended treatments for a disease/diagnosis/pest/deficiency.
 *
 * Maps detected issues (diagnosisText, cropName) to 2-3 matching treatments:
 *   - organic bio-controls (e.g., Neem Cake, Neem Oil, Trichoderma)
 *   - fungicides/pesticides (e.g., Triflumic, Hand Weeder Tool, Trichoderma Bio-fungicide)
 *   - micronutrients / NPK fertilizers (Urea, DAP, MOP, NPK blends, Zinc Sulphate)
 *
 * @param diagnosisText - free-text description of symptoms / disease found in image
 * @param cropName      - supported crop identifier ("rice"|"cotton"|"chilli"|...)
 * @returns { { treatments: string[] } } list of treatment strings ready for UI strips
 */
export type TreatmentKind = "organic" | "chemical" | "nutrient";

export interface RecommendedTreatment {
  name: string;
  label: string;
  kind: TreatmentKind;
  dosage: string;
  productId: string;
  searchQuery: string;
}

interface TreatmentRule {
  patterns: RegExp[];
  kind: TreatmentKind;
  name: string;
  productId: string;
  dosage: string;
  searchQuery: string;
  cropOverrides?: Record<string, { name?: string; dosage?: string; searchQuery?: string }>;
}

const TREATMENT_RULES: TreatmentRule[] = [
  { patterns: [/blast/, /magnaporthe/, /pyricularia/, /neck blast/], kind: "chemical",
    name: "Tricyclazole 75 WP", productId: "custom:tricyclazole-75-wp",
    dosage: "0.4 g/L foliar spray at first spots; repeat after 15 days if needed (confirm label/local advice)",
    searchQuery: "Tricyclazole 75 WP fungicide",
    cropOverrides: { rice: { dosage: "0.4 g/L at tillering/flag-leaf stage; repeat after 15 days if needed (confirm label/local advice)" } } },
  { patterns: [/blast/, /magnaporthe/, /pyricularia/], kind: "organic",
    name: "Trichoderma Bio-fungicide", productId: "trichoderma-1kg",
    dosage: "Seed treatment 5 g/kg + foliar spray 2.5 kg/ha (confirm label/local advice)",
    searchQuery: "Trichoderma Bio-fungicide 1 kg" },
  { patterns: [/bacterial leaf blight/, /\bblb\b/, /xanthomonas/, /kresek/, /bacterial spot/, /bacterial blight/], kind: "chemical",
    name: "Copper Oxychloride 50 WP", productId: "custom:copper-oxychloride-50-wp",
    dosage: "2.5 g/L foliar spray; avoid excess nitrogen (confirm label/local advice)",
    searchQuery: "Copper Oxychloride 50 WP" },
  { patterns: [/bacterial leaf blight/, /\bblb\b/, /xanthomonas/, /bacterial spot/], kind: "organic",
    name: "Trichoderma Bio-fungicide", productId: "trichoderma-1kg",
    dosage: "Seed treatment 5 g/kg + soil application with FYM (confirm label/local advice)",
    searchQuery: "Trichoderma Bio-fungicide 1 kg" },
  { patterns: [/anthracnose/, /die.?back/, /colletotrichum/, /fruit rot/, /ripe rot/], kind: "chemical",
    name: "Carbendazim 50 WP", productId: "custom:carbendazim-50-wp",
    dosage: "1 g/L foliar spray at flowering/fruit set; repeat after 12-15 days (confirm label/local advice)",
    searchQuery: "Carbendazim 50 WP fungicide",
    cropOverrides: { chilli: { dosage: "1 g/L at flowering and fruit development; repeat after 12-15 days (confirm label/local advice)" } } },
  { patterns: [/anthracnose/, /die.?back/, /colletotrichum/], kind: "organic",
    name: "Neem Oil Bio-pesticide", productId: "neem-oil-1l",
    dosage: "5 ml/L spray (0.5%) on foliage and fruit (confirm label/local advice)",
    searchQuery: "Neem Oil Bio-pesticide 1 litre" },
  { patterns: [/fusarium/, /wilt/, /root rot/, /collar rot/, /vascular browning/], kind: "organic",
    name: "Trichoderma Bio-fungicide", productId: "trichoderma-1kg",
    dosage: "Soil application 2.5 kg/ha enriched FYM at planting (confirm label/local advice)",
    searchQuery: "Trichoderma Bio-fungicide 1 kg" },
  { patterns: [/fusarium/, /wilt/, /root rot/], kind: "chemical",
    name: "Carbendazim 50 WP", productId: "custom:carbendazim-50-wp",
    dosage: "Seed treatment 2 g/kg and soil drench 1 g/L around root zone (confirm label/local advice)",
    searchQuery: "Carbendazim 50 WP fungicide" },
  { patterns: [/leaf curl/, /begomovirus/, /\bclcv\b/, /curl virus/], kind: "organic",
    name: "Neem Oil Bio-pesticide", productId: "neem-oil-1l",
    dosage: "5 ml/L spray (0.5%) to reduce whitefly feeding; remove infected plants (confirm label/local advice)",
    searchQuery: "Neem Oil Bio-pesticide 1 litre" },
  { patterns: [/leaf curl/, /\bclcv\b/, /begomovirus/], kind: "chemical",
    name: "Diafenthiuron 50 WP", productId: "custom:diafenthiuron-50-wp",
    dosage: "Against whitefly vector only: 0.6 g/L spray (confirm label/local advice)",
    searchQuery: "Diafenthiuron 50 WP insecticide",
    cropOverrides: { cotton: { dosage: "Against whitefly vector only: 0.6 g/L spray; rogue infected plants (confirm label/local advice)" } } },
  { patterns: [/bollworm/, /helicoverpa/, /pectinophora/, /pink bollworm/, /american bollworm/, /fruit borer/, /shoot borer/, /larva/], kind: "organic",
    name: "Neem Oil Bio-pesticide", productId: "neem-oil-1l",
    dosage: "5 ml/L spray (0.5%) on young larvae; use pheromone traps for monitoring (confirm label/local advice)",
    searchQuery: "Neem Oil Bio-pesticide 1 litre" },
  { patterns: [/bollworm/, /helicoverpa/, /pectinophora/, /fruit borer/, /shoot borer/], kind: "chemical",
    name: "Emamectin Benzoate 5 SG", productId: "custom:emamectin-benzoate-5-sg",
    dosage: "0.4 g/L foliar spray on young larvae (confirm label/local advice)",
    searchQuery: "Emamectin Benzoate 5 SG insecticide" },  { patterns: [/whitefly/, /white fly/, /bemisia/, /honeydew/, /sooty mould/], kind: "organic",
    name: "Neem Oil Bio-pesticide", productId: "neem-oil-1l",
    dosage: "5-10 ml/L spray (0.5-1%) on leaf undersides (confirm label/local advice)",
    searchQuery: "Neem Oil Bio-pesticide 1 litre" },
  { patterns: [/whitefly/, /bemisia/], kind: "chemical",
    name: "Pyriproxyfen 10 EC", productId: "custom:pyriproxyfen-10-ec",
    dosage: "0.6 ml/L foliar spray (confirm label/local advice)",
    searchQuery: "Pyriproxyfen 10 EC insecticide" },
  { patterns: [/thrips/, /scirtothrips/, /silvery spots/], kind: "organic",
    name: "Neem Oil Bio-pesticide", productId: "neem-oil-1l",
    dosage: "5 ml/L spray (0.5%) on young growth (confirm label/local advice)",
    searchQuery: "Neem Oil Bio-pesticide 1 litre" },
  { patterns: [/thrips/, /scirtothrips/], kind: "chemical",
    name: "Fipronil 5 SC", productId: "custom:fipronil-5-sc",
    dosage: "1 ml/L foliar spray (confirm label/local advice)",
    searchQuery: "Fipronil 5 SC insecticide" },
  { patterns: [/yellow mite/, /broad mite/, /polyphagotarsonemus/, /\bmite\b/], kind: "chemical",
    name: "Spiromesifen 22.9 SC", productId: "custom:spiromesifen-22-9-sc",
    dosage: "0.8 ml/L spray targeting growing tips (confirm label/local advice)",
    searchQuery: "Spiromesifen 22.9 SC acaricide" },
  { patterns: [/yellow mite/, /broad mite/, /\bmite\b/], kind: "organic",
    name: "Neem Oil Bio-pesticide", productId: "neem-oil-1l",
    dosage: "5 ml/L spray (0.5%) targeting growing tips (confirm label/local advice)",
    searchQuery: "Neem Oil Bio-pesticide 1 litre" },
  { patterns: [/brown planthopper/, /\bbph\b/, /nilaparvata/, /planthopper/, /hopper burn/], kind: "chemical",
    name: "Pymetrozine 50 WG", productId: "custom:pymetrozine-50-wg",
    dosage: "0.3 g/L spray at crop base (confirm label/local advice)",
    searchQuery: "Pymetrozine 50 WG insecticide" },
  { patterns: [/brown planthopper/, /\bbph\b/, /planthopper/, /hopper burn/], kind: "organic",
    name: "Neem Oil Bio-pesticide", productId: "neem-oil-1l",
    dosage: "5 ml/L spray (0.5%) at crop base (confirm label/local advice)",
    searchQuery: "Neem Oil Bio-pesticide 1 litre" },
  { patterns: [/\baphid/, /sucking pest/, /jassid/, /leafhopper/], kind: "organic",
    name: "Neem Oil Bio-pesticide", productId: "neem-oil-1l",
    dosage: "5 ml/L spray (0.5%) (confirm label/local advice)",
    searchQuery: "Neem Oil Bio-pesticide 1 litre" },
  { patterns: [/\baphid/, /jassid/, /leafhopper/], kind: "chemical",
    name: "Imidacloprid 17.8 SL", productId: "custom:imidacloprid-17-8-sl",
    dosage: "0.3 ml/L foliar spray; rotate chemistry to avoid resistance (confirm label/local advice)",
    searchQuery: "Imidacloprid 17.8 SL insecticide" },
  { patterns: [/\brust\b/, /puccinia/, /yellow rust/, /brown rust/], kind: "chemical",
    name: "Propiconazole 25 EC", productId: "custom:propiconazole-25-ec",
    dosage: "1 ml/L foliar spray at first pustules (confirm label/local advice)",
    searchQuery: "Propiconazole 25 EC fungicide" },
  { patterns: [/\brust\b/, /puccinia/], kind: "organic",
    name: "Trichoderma Bio-fungicide", productId: "trichoderma-1kg",
    dosage: "Foliar spray 2.5 kg/ha (confirm label/local advice)",
    searchQuery: "Trichoderma Bio-fungicide 1 kg" },
  { patterns: [/early blight/, /late blight/, /phytophthora/, /leaf spot/, /target spot/, /alternaria/], kind: "chemical",
    name: "Mancozeb 75 WP", productId: "custom:mancozeb-75-wp",
    dosage: "2.5 g/L foliar spray; repeat after 10-12 days in wet weather (confirm label/local advice)",
    searchQuery: "Mancozeb 75 WP fungicide" },
  { patterns: [/early blight/, /late blight/, /leaf spot/, /alternaria/], kind: "organic",
    name: "Trichoderma Bio-fungicide", productId: "trichoderma-1kg",
    dosage: "Foliar spray 2.5 kg/ha (confirm label/local advice)",
    searchQuery: "Trichoderma Bio-fungicide 1 kg" },
  { patterns: [/powdery mildew/, /oidium/, /erysiphe/], kind: "chemical",
    name: "Hexaconazole 5 EC", productId: "custom:hexaconazole-5-ec",
    dosage: "1 ml/L foliar spray (confirm label/local advice)",
    searchQuery: "Hexaconazole 5 EC fungicide" },
  { patterns: [/powdery mildew/], kind: "organic",
    name: "Neem Oil Bio-pesticide", productId: "neem-oil-1l",
    dosage: "5 ml/L spray (0.5%) (confirm label/local advice)",
    searchQuery: "Neem Oil Bio-pesticide 1 litre" },
  { patterns: [/downy mildew/, /peronospora/, /sclerospora/], kind: "chemical",
    name: "Metalaxyl + Mancozeb 72 WP", productId: "custom:metalaxyl-mancozeb-72-wp",
    dosage: "2.5 g/L foliar spray (confirm label/local advice)",
    searchQuery: "Metalaxyl Mancozeb 72 WP fungicide" },
  { patterns: [/\bsmut\b/, /\bbunt\b/, /loose smut/, /covered smut/], kind: "chemical",
    name: "Carboxin + Thiram", productId: "custom:carboxin-thiram",
    dosage: "Seed treatment 2.5 g/kg seed (confirm label/local advice)",
    searchQuery: "Carboxin Thiram seed treatment fungicide" },
  { patterns: [/root.?knot/, /meloidogyne/, /nematode/], kind: "organic",
    name: "Neem Cake", productId: "neem-cake-25kg",
    dosage: "250 kg/ha soil application at planting (confirm label/local advice)",
    searchQuery: "Neem Cake 25 kg" },
  { patterns: [/root.?knot/, /nematode/], kind: "chemical",
    name: "Fluopyram 34.48 SC", productId: "custom:fluopyram-34-48-sc",
    dosage: "As per label soil/seed application (confirm label/local advice)",
    searchQuery: "Fluopyram nematicide" },
  { patterns: [/nitrogen deficiency/, /nitrogen lacking/, /n deficiency/, /pale green/, /uniform yellowing/], kind: "nutrient",
    name: "Urea (46% N)", productId: "urea-46n-50kg",
    dosage: "Soil-test based split top dressing (confirm Soil Health Card/local advice)",
    searchQuery: "Urea 46% N 50 kg fertilizer" },
  { patterns: [/nitrogen deficiency/, /n deficiency/], kind: "organic",
    name: "Bio-fertilizer Azotobacter", productId: "bio-fertilizer-azotobacter-1kg",
    dosage: "Seed treatment 200 g/acre with FYM (confirm label/local advice)",
    searchQuery: "Bio-fertilizer Azotobacter 1 kg" },
  { patterns: [/zinc deficiency/, /khaira/, /zn deficiency/, /zinc sulphate/, /zinc sulfate/], kind: "nutrient",
    name: "Zinc Sulphate", productId: "zinc-sulphate-10kg",
    dosage: "Soil application 25 kg/ha basal or 0.5% foliar spray (confirm soil test/local advice)",
    searchQuery: "Zinc Sulphate 10 kg" },
  { patterns: [/potassium deficiency/, /k deficiency/, /potash deficiency/, /leaf scorch/], kind: "nutrient",
    name: "MOP (60% K2O)", productId: "mop-0-0-60-50kg",
    dosage: "Soil-test based basal/top dressing (confirm Soil Health Card/local advice)",
    searchQuery: "MOP 60% K2O 50 kg muriate of potash" },
  { patterns: [/phosphorus deficiency/, /p deficiency/, /purple stems/, /poor root growth/], kind: "nutrient",
    name: "DAP 18:46:0", productId: "dap-18-46-0-50kg",
    dosage: "Soil-test based basal dose; credit its nitrogen in urea split (confirm Soil Health Card/local advice)",
    searchQuery: "DAP 18:46:0 50 kg fertilizer" },
  { patterns: [/iron deficiency/, /iron chlorosis/, /interveinal chlorosis/], kind: "nutrient",
    name: "Ferrous Sulphate", productId: "custom:ferrous-sulphate",
    dosage: "0.5% foliar spray (confirm soil test/local advice)",
    searchQuery: "Ferrous Sulphate iron fertilizer" },
  { patterns: [/sulphur deficiency/, /sulfur deficiency/, /s deficiency/], kind: "nutrient",
    name: "Gypsum (50 kg bag)", productId: "gypsum-50kg",
    dosage: "Soil-test based application (confirm Soil Health Card/local advice)",
    searchQuery: "Gypsum 50 kg soil amendment" },
  { patterns: [/boron deficiency/, /boron/, /hollow heart/], kind: "nutrient",
    name: "Borax", productId: "custom:borax",
    dosage: "Soil application 10 kg/ha basally (confirm soil test/local advice)",
    searchQuery: "Borax boron fertilizer" },
  { patterns: [/manganese deficiency/, /mn deficiency/, /grey speck/], kind: "nutrient",
    name: "Manganese Sulphate", productId: "custom:manganese-sulphate",
    dosage: "0.5% foliar spray (confirm soil test/local advice)",
    searchQuery: "Manganese Sulphate fertilizer" },
  { patterns: [/magnesium deficiency/, /mg deficiency/], kind: "nutrient",
    name: "Magnesium Sulphate", productId: "custom:magnesium-sulphate",
    dosage: "0.5% foliar spray or soil application as per soil test (confirm local advice)",
    searchQuery: "Magnesium Sulphate fertilizer" },
  { patterns: [/calcium deficiency/, /ca deficiency/, /blossom end rot/, /tip burn/], kind: "nutrient",
    name: "Gypsum (50 kg bag)", productId: "gypsum-50kg",
    dosage: "Soil-test based application; keep irrigation uniform (confirm Soil Health Card/local advice)",
    searchQuery: "Gypsum 50 kg soil amendment" },
  { patterns: [/micronutrient/, /poor growth/], kind: "nutrient",
    name: "Multi-micronutrient Mix", productId: "micronutrient-mix-5kg",
    dosage: "As per soil test/label (confirm local advice)",
    searchQuery: "Multi-micronutrient Mix 5 kg" },
  { patterns: [/\burea\b/], kind: "nutrient",
    name: "Urea (46% N)", productId: "urea-46n-50kg",
    dosage: "Soil-test based split application (confirm Soil Health Card/local advice)",
    searchQuery: "Urea 46% N 50 kg fertilizer" },
  { patterns: [/\bdap\b/, /di.?ammonium phosphate/], kind: "nutrient",
    name: "DAP 18:46:0", productId: "dap-18-46-0-50kg",
    dosage: "Soil-test based basal dose (confirm Soil Health Card/local advice)",
    searchQuery: "DAP 18:46:0 50 kg fertilizer" },
  { patterns: [/\bmop\b/, /muriate of potash/], kind: "nutrient",
    name: "MOP (60% K2O)", productId: "mop-0-0-60-50kg",
    dosage: "Soil-test based application (confirm Soil Health Card/local advice)",
    searchQuery: "MOP 60% K2O 50 kg muriate of potash" },
  { patterns: [/\bnpk\b/], kind: "nutrient",
    name: "NPK 20:20:0:13", productId: "npk-20-20-0-13-50kg",
    dosage: "Soil-test based application (confirm Soil Health Card/local advice)",
    searchQuery: "NPK 20:20:0:13 50 kg fertilizer" },
  { patterns: [/neem cake/], kind: "organic",
    name: "Neem Cake", productId: "neem-cake-25kg",
    dosage: "250 kg/ha soil application (confirm label/local advice)",
    searchQuery: "Neem Cake 25 kg" },
  { patterns: [/vermicompost/], kind: "organic",
    name: "Vermicompost", productId: "vermicompost-50kg",
    dosage: "Soil-test based organic amendment (confirm label/local advice)",
    searchQuery: "Vermicompost 50 kg" },
];

const TREATMENT_KIND_LABEL: Record<TreatmentKind, string> = {
  organic: "Organic",
  chemical: "Chemical",
  nutrient: "Nutrient",
};

function treatmentLabel(kind: TreatmentKind, name: string, dosage: string): string {
  return `${name} (${TREATMENT_KIND_LABEL[kind]}) - ${dosage}`;
}

/**
 * Map a disease / pest / nutrient-deficiency diagnosis to 2-3 purchasable
 * treatments (organic + chemical/nutrient), using real catalog names when
 * the product exists in Agri Store and active-ingredient names otherwise.
 * Backward compatible: callers used to read `{ treatments: string[] }`.
 */
export function getRecommendedTreatmentsForDiagnosis(
  diagnosisText: string,
  cropName: string,
): { treatments: string[]; detailed: RecommendedTreatment[] } {
  const text = `${diagnosisText || ""} ${cropName || ""}`.toLocaleLowerCase("en-IN");
  const cropLower = (cropName || "").trim().toLocaleLowerCase("en-IN");
  const seen = new Set<string>();
  const detailed: RecommendedTreatment[] = [];

  for (const rule of TREATMENT_RULES) {
    if (!rule.patterns.some((pattern) => pattern.test(text))) continue;
    const override = rule.cropOverrides?.[cropLower];
    const name = override?.name || rule.name;
    const key = mandiLineKey({ productId: rule.productId, customName: name });
    if (seen.has(key)) continue;
    seen.add(key);
    const dosage = override?.dosage || rule.dosage;
    detailed.push({
      name,
      label: treatmentLabel(rule.kind, name, dosage),
      kind: rule.kind,
      dosage,
      productId: rule.productId,
      searchQuery: override?.searchQuery || rule.searchQuery,
    });
    if (detailed.length >= 3) break;
  }

  // Guarantee 2-3 treatments: prefer one organic + one chemical/nutrient.
  if (detailed.length < 2) {
    const fallbacks: Array<Omit<RecommendedTreatment, "label">> = [
      { kind: "organic", name: "Neem Oil Bio-pesticide", productId: "neem-oil-1l",
        dosage: "5 ml/L spray (0.5%) (confirm label/local advice)",
        searchQuery: "Neem Oil Bio-pesticide 1 litre" },
      { kind: "organic", name: "Trichoderma Bio-fungicide", productId: "trichoderma-1kg",
        dosage: "Seed/soil treatment as per label (confirm label/local advice)",
        searchQuery: "Trichoderma Bio-fungicide 1 kg" },
      { kind: "nutrient", name: "Multi-micronutrient Mix", productId: "micronutrient-mix-5kg",
        dosage: "As per soil test/label (confirm local advice)",
        searchQuery: "Multi-micronutrient Mix 5 kg" },
      { kind: "organic", name: "Bio-fertilizer Azotobacter", productId: "bio-fertilizer-azotobacter-1kg",
        dosage: "Seed treatment 200 g/acre with FYM (confirm label/local advice)",
        searchQuery: "Bio-fertilizer Azotobacter 1 kg" },
    ];
    for (const fallback of fallbacks) {
      if (detailed.length >= 2) break;
      const key = mandiLineKey({ productId: fallback.productId, customName: fallback.name });
      if (seen.has(key)) continue;
      seen.add(key);
      detailed.push({ ...fallback, label: treatmentLabel(fallback.kind, fallback.name, fallback.dosage) });
    }
  }
  if (detailed.length > 3) detailed.length = 3;

  return { treatments: detailed.map((t) => t.label), detailed };
}

/** Detailed variant used by the Disease Detection result cards. */
export function getDetailedTreatmentsForDiagnosis(
  diagnosisText: string,
  cropName: string,
): RecommendedTreatment[] {
  return getRecommendedTreatmentsForDiagnosis(diagnosisText, cropName).detailed;
}

export interface RetailerSearchLinks {
  bighaat: string; agrostar: string; amazon: string; flipkart: string;
  iffcoBazar: string; gromor: string;
}

/** Retailer search links for one treatment (India-first, incl. company stores). */
export function buildRetailerSearchLinks(
  query: string,
  config: AffiliateEnvConfig = {},
): RetailerSearchLinks {
  const encoded = encodeURIComponent((query || "").trim());
  return {
    bighaat: buildBigHaatUrl(query, config),
    agrostar: buildAgroStarUrl(query, config),
    amazon: buildAmazonUrl(query, config),
    flipkart: buildFlipkartUrl(query, config),
    iffcoBazar: `https://www.iffcobazar.in/search?q=${encoded}`,
    gromor: `https://www.coromandel.biz/search?q=${encoded}`,
  };
}

/** Convert a detailed treatment into a Mandi Dosage Slip line. */
export function treatmentToMandiLine(
  treatment: RecommendedTreatment,
  diagnosis: string,
  crop: string,
  quantity = 1,
): MandiListLine {
  const isCustom = treatment.productId.startsWith("custom:");
  return {
    productId: treatment.productId,
    quantity: Math.max(1, Math.round(quantity || 1)),
    recommendedDosage: treatment.dosage,
    requiresReview: true,
    customName: isCustom ? treatment.name : undefined,
    customPackSize: isCustom ? "As per label pack" : undefined,
    source: "diagnosis",
    diagnosis,
    crop,
  };
}
