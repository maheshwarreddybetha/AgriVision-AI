export type StoreProduct = {
  id: string;
  name: string;
  category: string;
  description: string;
  packSize: string;
  crops: string[];
  mrpPaise: number | null;
  governmentPricePaise: number | null;
  directPricePaise: number | null;
  governmentOutlet: boolean;
  directPartner: boolean;
  priceBasis: string;
  mrp: number | null;
  governmentPrice: number | null;
  directPrice: number | null;
};

export type StoreRecommendationItem = {
  name: string;
  dosage: string;
};

export type StoreRecommendation = {
  id: string;
  crop: string;
  area?: number;
  items: StoreRecommendationItem[];
};

export type StoreCartLine = {
  productId: string;
  quantity: number;
  outletType: "government" | "direct";
  recommendedDosage?: string;
  requiresReview?: boolean;
};

export function matchRecommendationProduct(
  name: string,
  products: StoreProduct[]
): StoreProduct | undefined {
  const normalized = name.toLocaleLowerCase("en-IN");
  let productId: string | undefined;
  if (/trichoderma/.test(normalized)) productId = "trichoderma-1kg";
  else if (/\burea\b/.test(normalized)) productId = "urea-46n-50kg";
  else if (/\bdap\b|di.?ammonium phosphate/.test(normalized)) {
    productId = "dap-18-46-0-50kg";
  } else if (/\bmop\b|muriate of potash/.test(normalized)) {
    productId = "mop-0-0-60-50kg";
  } else if (/\bgypsum\b/.test(normalized)) {
    productId = "gypsum-50kg";
  } else if (/zinc sulphate|zinc sulfate/.test(normalized)) {
    productId = "zinc-sulphate-10kg";
  } else if (/micronutrient|micro nutrient/.test(normalized)) {
    productId = "micronutrient-mix-5kg";
  } else if (/neem/.test(normalized) && /cake/.test(normalized)) {
    productId = "neem-cake-25kg";
  } else if (/neem/.test(normalized) && /oil/.test(normalized)) {
    productId = "neem-oil-1l";
  } else if (/vermicompost/.test(normalized)) {
    productId = "vermicompost-50kg";
  } else if (/npk/.test(normalized) && /10\s*:\s*26\s*:\s*26/.test(normalized)) {
    productId = "npk-10-26-26-50kg";
  } else if (/npk/.test(normalized) && /20\s*:\s*20\s*:\s*0/.test(normalized)) {
    productId = "npk-20-20-0-13-50kg";
  }
  return products.find((product) => product.id === productId);
}

export function calculateRecommendedPacks(
  dosage: string,
  area: number | undefined,
  packSize: string
): number | null {
  if (!Number.isFinite(area) || !area || area < 0) return null;
  if (/\d\s*[-–]\s*\d/.test(dosage)) return null;
  const dosageMatches = Array.from(
    dosage.matchAll(
      /\b(\d+(?:\.\d+)?)\s*(kg|l|litre|liter)\s*(?:\/\s*(acre|ha|hectare)|per\s+(acre|hectare))\b/gi
    )
  );
  const dosageMatch = dosageMatches.length === 1 ? dosageMatches[0] : null;
  const packMatch = /(\d+(?:\.\d+)?)\s*(kg|l|litre|liter)\b/i.exec(packSize);
  if (!dosageMatch || !packMatch) return null;

  const amount = Number(dosageMatch[1]);
  const dosageUnit = dosageMatch[2].toLowerCase().startsWith("k") ? "kg" : "l";
  const packUnit = packMatch[2].toLowerCase().startsWith("k") ? "kg" : "l";
  if (!Number.isFinite(amount) || amount <= 0 || dosageUnit !== packUnit) {
    return null;
  }
  const unit = (dosageMatch[3] || dosageMatch[4] || "").toLowerCase();
  const areaInUnits =
    unit === "ha" || unit === "hectare" ? area / 2.471 : area;
  const packs = Math.ceil((amount * areaInUnits) / Number(packMatch[1]));
  return Number.isInteger(packs) && packs > 0 && packs <= 100 ? packs : null;
}

export function createClientId(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return crypto.randomUUID();
  }
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (char) => {
    const random = Math.floor(Math.random() * 16);
    return (char === "x" ? random : (random & 0x3) | 0x8).toString(16);
  });
}
