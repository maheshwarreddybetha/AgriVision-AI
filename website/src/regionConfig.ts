/**
 * Region Configuration for AYVAM AI
 *
 * Provides a clean Region Mode toggle between:
 *   - India: ₹ currency, Acres, APMC Mandi rates, Govt FFS portals
 *   - Global: $ / € currency, Hectares / kg, universal active-ingredient treatments
 */

export type RegionMode = "india" | "global";

export interface RegionConfig {
  /** Display name for the region mode */
  label: string;
  /** ISO currency code */
  currency: string;
  /** Currency symbol */
  currencySymbol: string;
  /** Area unit label */
  areaUnit: string;
  /** Area unit short label */
  areaUnitShort: string;
  /** Mass/weight unit for fertilizers */
  massUnit: string;
  /** Whether to show APMC Mandi rates and Govt FFS portals */
  showMandiRates: boolean;
  /** Whether to show Govt FFS portals */
  showGovtPortals: boolean;
  /** Whether to use universal active-ingredient treatments (global) */
  useUniversalTreatments: boolean;
  /** Preferred marketplace domains for this region */
  marketplaces: string[];
  /** Preferred official store domains for this region */
  officialStores: string[];
}

export const REGION_CONFIGS: Record<RegionMode, RegionConfig> = {
  india: {
    label: "India",
    currency: "INR",
    currencySymbol: "₹",
    areaUnit: "acres",
    areaUnitShort: "ac",
    massUnit: "kg",
    showMandiRates: true,
    showGovtPortals: true,
    useUniversalTreatments: false,
    marketplaces: ["bighaat", "agrostar", "amazon", "flipkart"],
    officialStores: ["iffco-bazar", "kribhco", "coromandel-gromor", "mahadhan", "yara-india", "upl-nurture"],
  },
  global: {
    label: "Global",
    currency: "USD",
    currencySymbol: "$",
    areaUnit: "hectares",
    areaUnitShort: "ha",
    massUnit: "kg",
    showMandiRates: false,
    showGovtPortals: false,
    useUniversalTreatments: true,
    marketplaces: ["amazon", "agrostar", "bighaat"],
    officialStores: ["yara-international", "upl", "syngenta", "bayer-cropscience", "basf"],
  },
};

/** Default region mode - India for Indian users, global otherwise */
export function getDefaultRegionMode(): RegionMode {
  if (typeof window !== "undefined") {
    // Detect via timezone / locale
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
    if (tz.startsWith("Asia/Kolkata") || tz.startsWith("Asia/Calcutta")) return "india";
    const locale = navigator.language.toLowerCase();
    if (locale.startsWith("en-in") || locale.startsWith("hi") || locale.startsWith("te") || locale.startsWith("ta")) return "india";
  }
  return "global";
}

let currentRegionMode: RegionMode = getDefaultRegionMode();

export function getRegionMode(): RegionMode {
  return currentRegionMode;
}

export function setRegionMode(mode: RegionMode): void {
  currentRegionMode = mode;
  if (typeof window !== "undefined") {
    try {
      localStorage.setItem("ayvam-region-mode-v1", mode);
    } catch {
      // ignore
    }
  }
}

/** Initialize region mode from localStorage on app load */
export function initRegionMode(): void {
  if (typeof window !== "undefined") {
    try {
      const stored = localStorage.getItem("ayvam-region-mode-v1") as RegionMode | null;
      if (stored === "india" || stored === "global") {
        currentRegionMode = stored;
      }
    } catch {
      // ignore
    }
  }
}

/** Get the active region configuration */
export function getRegionConfig(): RegionConfig {
  return REGION_CONFIGS[currentRegionMode];
}

/** Format currency value for display */
export function formatCurrency(amount: number, options?: { currency?: string; symbol?: string; minimumFractionDigits?: number }): string {
  const config = getRegionConfig();
  const currency = options?.currency || config.currency;
  const symbol = options?.symbol || config.currencySymbol;
  const minDigits = options?.minimumFractionDigits ?? 0;
  
  if (currency === "INR") {
    return `${symbol}${amount.toLocaleString("en-IN", { minimumFractionDigits: minDigits, maximumFractionDigits: minDigits })}`;
  }
  if (currency === "USD") {
    return `${symbol}${amount.toLocaleString("en-US", { minimumFractionDigits: minDigits, maximumFractionDigits: minDigits })}`;
  }
  if (currency === "EUR") {
    return `€${amount.toLocaleString("de-DE", { minimumFractionDigits: minDigits, maximumFractionDigits: minDigits })}`;
  }
  return `${symbol}${amount.toLocaleString(undefined, { minimumFractionDigits: minDigits })}`;
}

/** Convert area from acres to hectares or vice versa */
export function convertArea(area: number, fromUnit: "acres" | "hectares", toUnit: "acres" | "hectares"): number {
  if (fromUnit === toUnit) return area;
  if (fromUnit === "acres" && toUnit === "hectares") return area / 2.471;
  if (fromUnit === "hectares" && toUnit === "acres") return area * 2.471;
  return area;
}

/** Get area label for current region */
export function getAreaLabel(): string {
  return getRegionConfig().areaUnit;
}

/** Get mass label for current region */
export function getMassLabel(): string {
  return getRegionConfig().massUnit;
}

/** Check if we should show Mandi/Govt FFS UI */
export function shouldShowMandiRates(): boolean {
  return getRegionConfig().showMandiRates;
}

export function shouldShowGovtPortals(): boolean {
  return getRegionConfig().showGovtPortals;
}

export function shouldUseUniversalTreatments(): boolean {
  return getRegionConfig().useUniversalTreatments;
}

/** Get marketplace IDs available for current region */
export function getMarketplaceIds(): string[] {
  return getRegionConfig().marketplaces;
}

/** Get official store IDs available for current region */
export function getOfficialStoreIds(): string[] {
  return getRegionConfig().officialStores;
}