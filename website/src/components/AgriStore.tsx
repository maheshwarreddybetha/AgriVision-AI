import { useEffect, useMemo, useRef, useState } from "react";
import { apiFetch, buildApiUrl, formatBackendError } from "../api";
import {
  calculateRecommendedPacks, matchRecommendationProduct,
  type StoreProduct, type StoreRecommendation,
} from "../storeUtils";
import { calculateSoilFertilizerPlan, type SoilCardProfile } from "../fertilizerCalculator";
import {
  buildDealerWaitlistHref, buildMandiListText, buildMarketplaceLinks,
  classifyProduct, fallbackCatalog, getCompanionInputs, govtPortalUrl,
  IFFCO_BAZAR_URL, marketplaceQueryFor, mergeSupplementalCatalog,
  OFFICIAL_COMPANY_STORES, readAffiliateEnv, readDealerWaitlistConfig, upsertMandiListLine,
  readSharedMandiSlip, writeSharedMandiSlip, mandiLineKey, MANDI_SLIP_EVENT,
  type AgriChannel, type MandiListLine,
} from "../agriStore";
import { getAgriStoreUiStrings } from "../agriStoreUiText";

type FarmerFarm = {
  id: number; name: string; crop: string; village: string; mandal: string;
  district: string; state: string; area: number; soilProfile?: SoilCardProfile;
};

type StoreOrder = {
  id: string;
  items: Array<{ productId: string; name: string; quantity: number; recommendedDosage?: string }>;
  subtotalPaise: number; paymentMethod: string; paymentStatus: string; status: string;
  createdAt: string; localOnly?: boolean;
};

type Props = {
  farmerId: string | null;
  farmerLocation: Record<string, unknown>;
  farms: FarmerFarm[];
  recommendation: StoreRecommendation | null;
  onClearRecommendation: () => void;
  onSignIn: () => void;
  language?: string;
  initialView?: "products" | "list" | "orders";
};

type ViewTab = "products" | "list" | "orders";

const FFS_BOOKING_URL = govtPortalUrl("ffs-booking");
const EURVARAK_URL = govtPortalUrl("eurvarak-stock");
const FFS_APP_URL = govtPortalUrl("ffs-android-app");
const TN_FFS_URL = govtPortalUrl("tn-ffs");
const companionIds = new Set(getCompanionInputs(fallbackCatalog()).map((p) => p.id));

const LIST_KEY = "ayvam-agri-store-list-v1";
const NOTIFY_KEY = "ayvam-agri-store-notify-v1";
const PRODUCTS_KEY = "ayvam-store-products-v1";
const MAX_PACKS = 100;

function readStored<T>(key: string, fallback: T): T {
  try {
    const value = localStorage.getItem(key);
    return value ? (JSON.parse(value) as T) : fallback;
  } catch { return fallback; }
}

export default function AgriStore({
  farmerId, farms, recommendation,
  onClearRecommendation, onSignIn, language = "en", initialView = "products",
}: Props) {
  const s = getAgriStoreUiStrings(language);
  const affiliateConfig = useMemo(() => readAffiliateEnv(), []);
  const dealerHref = useMemo(
    () => buildDealerWaitlistHref(readDealerWaitlistConfig(), s.dealerSubject, s.dealerMessage),
    [s.dealerSubject, s.dealerMessage],
  );

  const [products, setProducts] = useState<StoreProduct[]>(() =>
    mergeSupplementalCatalog(readStored(PRODUCTS_KEY, [])),
  );
  const listStorageKey = `${LIST_KEY}:${farmerId || "guest"}`;
  const [list, setList] = useState<MandiListLine[]>(() => {
    const existing = readStored<MandiListLine[]>(listStorageKey, []);
    const shared = readSharedMandiSlip();
    // Merge shared diagnosis/calendar lines into the per-user slip once.
    const merged = shared.reduce((acc, line) => upsertMandiListLine(acc, line), existing);
    return merged;
  });
  const [orders, setOrders] = useState<StoreOrder[]>([]);
  const [channel, setChannel] = useState<AgriChannel>("online");
  const [view, setView] = useState<ViewTab>(initialView);
  const [search, setSearch] = useState("");
  const [cropFilter, setCropFilter] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("");
  const [farmId, setFarmId] = useState<string>(farms.length ? String(farms[0].id) : "");
  const [loading, setLoading] = useState(true);
  const [catalogOffline, setCatalogOffline] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [notifyOn, setNotifyOn] = useState<boolean>(() => readStored(NOTIFY_KEY, false));
  const [copied, setCopied] = useState(false);
  const printRef = useRef<HTMLDivElement>(null);

  const selectedFarm = farms.find((farm) => String(farm.id) === farmId);


  useEffect(() => {
    try { localStorage.setItem(listStorageKey, JSON.stringify(list)); }
    catch { queueMicrotask(() => setError("List could not be saved on this device.")); }
    // Keep the shared slip in sync so diagnosis/calendar cards stay consistent.
    writeSharedMandiSlip(list);
  }, [list, listStorageKey]);

  // Listen for shared-slip updates coming from Disease Detection / Crop Calendar.
  useEffect(() => {
    const onSharedUpdate = () => {
      const shared = readSharedMandiSlip();
      setList((current) => shared.reduce((acc, line) => upsertMandiListLine(acc, line), current));
    };
    window.addEventListener(MANDI_SLIP_EVENT, onSharedUpdate);
    window.addEventListener("storage", onSharedUpdate);
    return () => {
      window.removeEventListener(MANDI_SLIP_EVENT, onSharedUpdate);
      window.removeEventListener("storage", onSharedUpdate);
    };
  }, []);

  useEffect(() => {
    try { localStorage.setItem(NOTIFY_KEY, JSON.stringify(notifyOn)); } catch { /* best effort */ }
  }, [notifyOn]);

  // Phase-1 catalogue: live backend when reachable, last-saved otherwise, built-in fallback last.
  useEffect(() => {
    let active = true;
    apiFetch(buildApiUrl("/api/store/products"))
      .then(async (response) => {
        const data = await response.json();
        if (!response.ok || !data.success || !Array.isArray(data.products)) {
          throw new Error(data.message || "Unable to load store products.");
        }
        if (!active) return;
        setProducts(mergeSupplementalCatalog(data.products));
        setCatalogOffline(false);
        try { localStorage.setItem(PRODUCTS_KEY, JSON.stringify(data.products)); } catch { /* best effort */ }
      })
      .catch((catalogError: unknown) => {
        if (!active) return;
        const cached = readStored<StoreProduct[]>(PRODUCTS_KEY, []);
        const base = cached.length ? cached : fallbackCatalog();
        setProducts(mergeSupplementalCatalog(base));
        setCatalogOffline(true);
        setError(formatBackendError(catalogError, "Store listings are unavailable."));
        setMessage(s.offlineCatalogueNote);
      })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!farmerId || !navigator.onLine) return;
    let active = true;
    apiFetch(buildApiUrl(`/api/store/orders/${encodeURIComponent(farmerId)}`), { credentials: "include" })
      .then(async (response) => {
        if (response.status === 401) return;
        const data = await response.json();
        if (!active || !response.ok || !data.success || !Array.isArray(data.orders)) return;
        setOrders(data.orders);
      })
      .catch(() => { /* order history is best-effort in Phase-1 */ });
    return () => { active = false; };
  }, [farmerId]);

  // AI recommendation handed over from App: subsidized items go straight to the Mandi list.
  useEffect(() => {
    if (!recommendation || products.length === 0) return;
    const timer = window.setTimeout(() => {
      const matched: MandiListLine[] = [];
      const unmatched: string[] = [];
      for (const item of recommendation.items) {
        const product = matchRecommendationProduct(item.name, products);
        if (!product || classifyProduct(product) !== "subsidized") {
          if (product && classifyProduct(product) === "online") continue;
          unmatched.push(item.name); continue;
        }
        const quantity = calculateRecommendedPacks(item.dosage, recommendation.area, product.packSize);
        matched.push({
          productId: product.id, quantity: quantity || 1,
          recommendedDosage: item.dosage, requiresReview: quantity === null,
        });
      }
      if (matched.length) {
        setList((current) => matched.reduce((acc, line) => upsertMandiListLine(acc, line), current));
        setChannel("subsidized"); setView("list");
        setMessage(s.soilLoaded(matched.length));
      } else if (unmatched.length) {
        setMessage(`${s.soilNotMatched} ${unmatched.join(", ")}`);
      }
    }, 0);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [products, recommendation]);


  const categories = useMemo(
    () => Array.from(new Set(products.filter((p) => classifyProduct(p) === channel).map((p) => p.category))),
    [channel, products],
  );

  const displayedProducts = useMemo(() => {
    const needle = search.trim().toLocaleLowerCase("en-IN");
    return products.filter((product) => {
      if (classifyProduct(product) !== channel) return false;
      if (cropFilter && !product.crops.includes(cropFilter)) return false;
      if (categoryFilter && product.category !== categoryFilter) return false;
      if (!needle) return true;
      return `${product.name} ${product.category} ${product.description}`
        .toLocaleLowerCase("en-IN").includes(needle);
    });
  }, [categoryFilter, channel, cropFilter, products, search]);

  const listDetails = list
    .map((line) => ({ ...line, product: products.find((p) => p.id === line.productId) }))
    .filter((line): line is MandiListLine & { product: StoreProduct } => Boolean(line.product));

  // Non-catalog slips (diagnosis/calendar) render from the line itself.
  const customLines = list.filter((line) => !products.some((p) => p.id === line.productId));

  const listText = buildMandiListText(
    [
      ...listDetails.map((line) => ({
        ...line, name: line.product.name, packSize: line.product.packSize,
      })),
      ...customLines.map((line) => ({
        ...line,
        name: line.customName || line.productId,
        packSize: line.customPackSize || "As per label pack",
      })),
    ],
    s.listTitle,
  );

  const addToList = (product: StoreProduct) => {
    setList((current) =>
      upsertMandiListLine(current, {
        productId: product.id,
        quantity: current.find((l) => l.productId === product.id)?.quantity ?? 1,
      }),
    );
    setMessage(s.addedToListLabel);
    // Selecting a subsidized FCO item opens the Mandi Dosage Slip directly.
    setChannel("subsidized");
    setView("list");
  };

  const setListQuantity = (key: string, quantity: number) => {
    // `key` may be a catalog productId or a mandiLineKey for custom lines.
    const byKey = (line: MandiListLine) =>
      mandiLineKey(line) === key || line.productId === key;
    if (quantity < 1) {
      setList((current) => current.filter((line) => !byKey(line)));
      return;
    }
    setList((current) => current.map((line) =>
      byKey(line)
        ? { ...line, quantity: Math.min(MAX_PACKS, quantity), requiresReview: false }
        : line));
  };

  const loadRecommendationsFromSoilCard = () => {
    setError(""); setMessage("");
    if (!selectedFarm?.soilProfile) { setError(s.soilHintEmpty); return; }
    try {
      const plan = calculateSoilFertilizerPlan({
        crop: selectedFarm.crop, state: selectedFarm.state,
        area: selectedFarm.area, areaUnit: "acres", soil: selectedFarm.soilProfile,
      });
      const unmatched: string[] = [];
      const matched: MandiListLine[] = [];
      for (const item of plan.items) {
        const product = matchRecommendationProduct(item.name, products);
        if (!product) { unmatched.push(item.name); continue; }
        if (classifyProduct(product) !== "subsidized") continue;
        matched.push({
          productId: product.id,
          quantity: Math.min(MAX_PACKS, Math.max(1, item.packCount)),
          recommendedDosage: item.dosage, requiresReview: false,
        });
      }
      if (!matched.length) { setError(s.soilNotMatched); return; }
      setList((current) => matched.reduce((acc, line) => upsertMandiListLine(acc, line), current));
      setChannel("subsidized"); setView("list");
      setMessage(unmatched.length ? `${s.soilLoaded(matched.length)} ${unmatched.join(", ")}` : s.soilLoaded(matched.length));
    } catch (calculationError) {
      setError(calculationError instanceof Error ? calculationError.message : s.soilNotMatched);
    }
  };

  const copyList = async () => {
    try {
      await navigator.clipboard.writeText(listText);
      setCopied(true); window.setTimeout(() => setCopied(false), 2000);
    } catch { setError(listText.split("\n")[0]); }
  };

  const copyBagListForProduct = async (product: StoreProduct) => {
    const line = list.find((l) => l.productId === product.id);
    const text = buildMandiListText(
      [{ productId: product.id, quantity: line?.quantity ?? 1, recommendedDosage: line?.recommendedDosage, requiresReview: line?.requiresReview, name: product.name, packSize: product.packSize }],
      s.listTitle,
    );
    try {
      await navigator.clipboard.writeText(text);
      setMessage(s.govtBookingCopiedNote);
    } catch { /* clipboard may be blocked; portal still opens */ }
    window.open(FFS_BOOKING_URL, "_blank", "noopener,noreferrer");
  };

  const bookSlotOnGovtPortal = async () => {
    try {
      await navigator.clipboard.writeText(listText);
      setMessage(s.govtBookingCopiedNote);
      setCopied(true); window.setTimeout(() => setCopied(false), 2000);
    } catch { /* portal still opens below */ }
    window.open(FFS_BOOKING_URL, "_blank", "noopener,noreferrer");
  };

  const companionInputs = useMemo(() => {
    const inCatalog = getCompanionInputs(products, 3);
    const chosen = inCatalog.length ? inCatalog : getCompanionInputs(fallbackCatalog(), 3);
    return chosen.filter((p) => companionIds.has(p.id) || inCatalog.length > 0);
  }, [products]);

  const printList = () => {
    const node = printRef.current; if (!node) return;
    const win = window.open("", "_blank", "noopener,noreferrer");
    if (!win) return;
    win.document.write(`<html><head><title>${s.listTitle}</title><style>body{font-family:sans-serif;padding:24px}pre{white-space:pre-wrap}</style></head><body><pre>${listText.replace(/[<>&"]/g, (c) => ({ "<": "&lt;", ">": "&gt;", "&": "&amp;", '"': "&quot;" })[c] ?? c)}</pre></body></html>`);
    win.document.close(); win.focus(); win.print();
  };


  return (
    <section className="mx-auto max-w-7xl min-w-0 space-y-5 pb-10">
      <header className="rounded-2xl border border-emerald-200 bg-gradient-to-br from-emerald-50 to-white p-6 dark:border-emerald-900 dark:from-emerald-950/50 dark:to-slate-950">
        <p className="text-xs font-bold uppercase tracking-[0.18em] text-emerald-700 dark:text-emerald-300">{s.kicker}</p>
        <h1 className="mt-2 text-2xl font-bold">{s.title}</h1>
        <p className="mt-2 max-w-3xl text-sm opacity-80">{s.subtitle}</p>
        <p className="mt-3 rounded-xl border border-emerald-300 bg-emerald-50 p-3 text-xs leading-5 text-emerald-950 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-100">
          ℹ️ {s.disclosure}
        </p>
      </header>

      {recommendation && (
        <div role="status" className="rounded-xl border border-emerald-300 bg-emerald-50 p-4 text-sm dark:border-emerald-800 dark:bg-emerald-950/40">
          🌱 {s.recommendationPrefix} <strong>{recommendation.crop}</strong>
          {recommendation.area ? ` · ${recommendation.area} acres` : ""}. {s.dosageNote}
          <button type="button" className="ml-3 underline" onClick={onClearRecommendation}>{s.dismissLabel}</button>
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50 p-4 dark:border-emerald-900 dark:bg-emerald-950/30">
        <div>
          <h2 className="font-bold">{s.soilTitle}</h2>
          <p className="mt-1 text-sm opacity-75">
            {selectedFarm?.soilProfile
              ? s.soilHintReady(selectedFarm.name, selectedFarm.crop || "—")
              : s.soilHintEmpty}
          </p>
          {farms.length > 0 && (
            <label className="mt-2 block text-xs font-semibold">
              {s.farmLabel}
              <select value={farmId} onChange={(event) => setFarmId(event.target.value)} className="ml-2 rounded-lg border border-slate-300 bg-white px-2 py-1 text-sm dark:border-slate-700 dark:bg-slate-900">
                {farms.map((farm) => <option key={farm.id} value={farm.id}>{farm.name} · {farm.district}, {farm.state}</option>)}
              </select>
            </label>
          )}
        </div>
        <button type="button" onClick={loadRecommendationsFromSoilCard}
          disabled={!selectedFarm?.soilProfile || loading || products.length === 0}
          className="rounded-xl bg-emerald-700 px-4 py-2.5 text-sm font-bold text-white disabled:cursor-not-allowed disabled:opacity-50">
          {s.loadSoilButton}
        </button>
      </div>

      {catalogOffline && <p className="text-sm text-amber-800 dark:text-amber-200">{s.offlineCatalogueNote}</p>}
      {message && <p role="status" className="rounded-xl bg-sky-50 p-3 text-sm text-sky-900 dark:bg-sky-950/40 dark:text-sky-100">{message}</p>}
      {error && <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-800 dark:bg-red-950/40 dark:text-red-100">{error}</p>}

      <div className="flex flex-wrap gap-2">
        {([
          ["products", s.browseLabel],
          ["list", s.shoppingListLabel(list.length)],
          ["orders", s.ordersLabel],
        ] as const).map(([key, label]) => (
          <button key={key} type="button" onClick={() => setView(key)} aria-pressed={view === key}
            className={`rounded-xl px-4 py-2.5 text-sm font-bold ${view === key ? "bg-emerald-700 text-white" : "border border-slate-300 dark:border-slate-700"}`}>
            {label}
          </button>
        ))}
        {!farmerId && (
          <button type="button" onClick={onSignIn} className="rounded-xl border border-slate-300 px-4 py-2.5 text-sm font-semibold dark:border-slate-700">
            {s.signInHint}
          </button>
        )}
      </div>

      {loading && <p role="status">{s.loadingLabel}</p>}


      {view === "products" && (
        <>
          <div className="flex flex-wrap gap-2">
            {([
              ["online", s.onlineTabLabel],
              ["subsidized", s.fcoTabLabel],
            ] as const).map(([key, label]) => (
              <button key={key} type="button" onClick={() => setChannel(key)} aria-pressed={channel === key}
                className={`rounded-xl border px-4 py-2.5 text-sm font-bold ${channel === key ? "border-emerald-700 bg-emerald-700 text-white" : "border-slate-300 dark:border-slate-700"}`}>
                {label}
              </button>
            ))}
          </div>

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-[2fr_1fr_1fr]">
            <input value={search} onChange={(event) => setSearch(event.target.value)}
              placeholder={s.searchPlaceholder} aria-label={s.searchAria}
              className="rounded-xl border border-slate-300 bg-white px-4 py-3 dark:border-slate-700 dark:bg-slate-900" />
            <select value={cropFilter} onChange={(event) => setCropFilter(event.target.value)} aria-label={s.cropAria}
              className="rounded-xl border border-slate-300 bg-white px-3 py-3 dark:border-slate-700 dark:bg-slate-900">
              <option value="">{s.allCropsLabel}</option>
              {["Rice", "Cotton", "Chilli"].map((crop) => <option key={crop}>{crop}</option>)}
            </select>
            <select value={categoryFilter} onChange={(event) => setCategoryFilter(event.target.value)} aria-label={s.categoryAria}
              className="rounded-xl border border-slate-300 bg-white px-3 py-3 dark:border-slate-700 dark:bg-slate-900">
              <option value="">{s.allCategoriesLabel}</option>
              {categories.map((category) => <option key={category}>{category}</option>)}
            </select>
          </div>

          {!loading && displayedProducts.length === 0 && (
            <p className="rounded-xl border border-slate-200 p-5 text-sm dark:border-slate-800">{s.noResults}</p>
          )}

          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {displayedProducts.map((product) => {
              const productChannel = classifyProduct(product);
              const links = buildMarketplaceLinks(marketplaceQueryFor(product), affiliateConfig);
              const onList = list.some((line) => line.productId === product.id);
              return (
                <article key={product.id} className="flex flex-col rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
                  <div className="flex items-start justify-between gap-3">
                    <span className="rounded-full bg-emerald-100 px-3 py-1 text-xs font-bold text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200">{product.category}</span>
                    <span className="text-xs opacity-70">{product.packSize}</span>
                  </div>
                  <h2 className="mt-4 text-lg font-bold">{product.name}</h2>
                  <p className="mt-1 text-xs opacity-70">{s.cropsLabel}: {product.crops.join(", ")}</p>
                  <p className="mt-2 min-h-12 flex-1 text-sm opacity-75">{product.description}</p>
                  {productChannel === "subsidized" ? (
                    <>
                      <p className="mt-3 rounded-xl border border-amber-400 bg-amber-100 px-3 py-2 text-xs font-bold text-amber-950 dark:bg-amber-950/50 dark:text-amber-100">
                        🏛️ {s.fcoBadge}
                      </p>
                      <button type="button" onClick={() => addToList(product)}
                        className="mt-4 w-full rounded-xl bg-emerald-700 px-4 py-3 text-sm font-bold text-white hover:bg-emerald-800">
                        {onList ? `✓ ${s.inListLabel}` : s.addToListLabel}
                      </button>
                      <div className="mt-3 grid gap-2">
                        <button type="button" onClick={() => void copyBagListForProduct(product)}
                          className="w-full rounded-xl bg-slate-800 px-4 py-2.5 text-sm font-bold text-white hover:bg-slate-700 dark:bg-slate-100 dark:text-slate-900 sm:w-auto">
                          🏛️ {s.govtBookingLabel}
                        </button>
                        <div className="flex flex-wrap gap-2">
                          <a href={EURVARAK_URL} target="_blank" rel="noopener noreferrer"
                            className="w-full rounded-xl border border-emerald-600 px-3 py-2 text-center text-xs font-bold text-emerald-800 hover:bg-emerald-50 dark:text-emerald-200 dark:hover:bg-emerald-950 sm:w-auto">
                            {s.checkStockLabel}
                          </a>
                          <a href={FFS_APP_URL} target="_blank" rel="noopener noreferrer"
                            className="w-full rounded-xl border border-slate-300 px-3 py-2 text-center text-xs font-bold hover:bg-slate-50 dark:border-slate-600 dark:hover:bg-slate-800 sm:w-auto">
                            {s.ffsAppLabel}
                          </a>
                          <a href={TN_FFS_URL} target="_blank" rel="noopener noreferrer"
                            className="w-full rounded-xl border border-slate-300 px-3 py-2 text-center text-xs font-bold hover:bg-slate-50 dark:border-slate-600 dark:hover:bg-slate-800 sm:w-auto">
                            {s.tnFfsLabel}
                          </a>
                        </div>
                        <a href={IFFCO_BAZAR_URL} target="_blank" rel="noopener noreferrer"
                          className="block w-full rounded-xl bg-amber-100 px-3 py-2.5 text-center text-xs font-bold text-amber-950 hover:bg-amber-200 dark:bg-amber-950/50 dark:text-amber-100 sm:w-auto">
                          {s.nanoAlternativeLabel}
                        </a>
                        <p className="text-[11px] opacity-60">{s.govtBookingCopiedNote}</p>
                      </div>
                    </>
                  ) : (
                    <>
                      <div className="mt-4 grid gap-2">
                        <a href={links.amazon} target="_blank" rel="noopener noreferrer"
                          className="block w-full rounded-xl bg-amber-500 px-4 py-3 text-center text-sm font-bold text-slate-950 hover:bg-amber-600">
                          🛒 {s.buyOnAmazon}
                        </a>
                        <a href={links.bighaat} target="_blank" rel="noopener noreferrer"
                          className="block w-full rounded-xl bg-emerald-600 px-4 py-2.5 text-center text-sm font-bold text-white hover:bg-emerald-700">
                          {s.buyOnBighaat}
                        </a>
                        <a href={links.agrostar} target="_blank" rel="noopener noreferrer"
                          className="block w-full rounded-xl bg-lime-700 px-4 py-2.5 text-center text-sm font-bold text-white hover:bg-lime-800">
                          {s.buyOnAgroStar}
                        </a>
                        <div className="grid grid-cols-2 gap-2">
                          <a href={links.flipkart} target="_blank" rel="noopener noreferrer"
                            className="block rounded-xl bg-indigo-600 px-3 py-2.5 text-center text-sm font-bold text-white hover:bg-indigo-700">
                            {s.buyOnFlipkart}
                          </a>
                          <span />
                        </div>
                      </div>
                      <p className="mt-2 text-[11px] opacity-60">{s.priceOnMarketplaceNote}</p>
                      <details className="mt-3 rounded-xl border border-slate-200 p-3 dark:border-slate-700">
                        <summary className="cursor-pointer text-sm font-bold">{s.companyStoresLabel}</summary>
                        <p className="mt-1 text-[11px] opacity-60">{s.companyStoresHint}</p>
                        <div className="mt-2 flex flex-wrap gap-2">
                          {OFFICIAL_COMPANY_STORES.map((store) => (
                            <a key={store.id} href={store.url} target="_blank" rel="noopener noreferrer" title={store.note}
                              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-center text-xs font-bold hover:bg-slate-50 dark:border-slate-600 dark:hover:bg-slate-800 sm:w-auto">
                              {store.name}
                            </a>
                          ))}
                        </div>
                      </details>
                    </>
                  )}
                </article>
              );
            })}
          </div>
        </>
      )}


      {view === "list" && (
        <div className="space-y-4">
          <section className="space-y-3">
            <h2 className="text-xl font-bold">{s.listTitle}</h2>
            {listDetails.length === 0 && customLines.length === 0 ? (
              <p className="rounded-xl border border-slate-200 p-5 dark:border-slate-800">{s.listEmpty}</p>
            ) : (
              <>
                {listDetails.map((line) => (
                  <article key={line.productId} className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
                    <div>
                      <h3 className="font-bold">{line.product.name}</h3>
                      <p className="text-sm opacity-70">{line.product.packSize}</p>
                      {line.recommendedDosage && (
                        <p className="mt-2 text-sm text-emerald-800 dark:text-emerald-200">{s.dosageLabel}: {line.recommendedDosage}</p>
                      )}
                      {line.requiresReview && <p className="mt-1 text-xs font-semibold text-amber-800 dark:text-amber-200">{s.reviewLabel}</p>}
                    </div>
                    <div className="mt-3 flex items-center gap-3">
                      <label className="text-sm">{s.packsLabel}</label>
                      <input type="number" min={1} max={MAX_PACKS} value={line.quantity}
                        onChange={(event) => setListQuantity(line.productId, Number(event.target.value))}
                        aria-label={`${s.packsLabel} — ${line.product.name}`}
                        className="w-24 rounded-lg border border-slate-300 bg-white px-3 py-2 dark:border-slate-700 dark:bg-slate-800" />
                      <button type="button" onClick={() => setListQuantity(line.productId, 0)}
                        className="text-sm font-semibold text-red-700 dark:text-red-300">{s.removeLabel}</button>
                    </div>
                  </article>
                ))}

                {customLines.length > 0 && (
                  <>
                    <h3 className="pt-2 text-sm font-bold opacity-80">
                      🧾 From Disease Detection / Crop Calendar
                    </h3>
                    {customLines.map((line) => {
                      const key = mandiLineKey(line);
                      const displayName = line.customName || line.productId;
                      return (
                        <article key={key} className="rounded-xl border border-emerald-300 bg-emerald-50/60 p-4 dark:border-emerald-800 dark:bg-emerald-950/30">
                          <div>
                            <h3 className="font-bold">{displayName}</h3>
                            <p className="text-sm opacity-70">
                              {line.customPackSize || "As per label pack"}
                              {line.source ? ` · ${line.source === "diagnosis" ? "Disease Detection" : line.source === "calendar" ? "Crop Calendar" : "Agri Store"}` : ""}
                              {line.crop ? ` · ${line.crop}` : ""}
                            </p>
                            {line.diagnosis && (
                              <p className="mt-1 text-xs opacity-70">{line.diagnosis}</p>
                            )}
                            {line.recommendedDosage && (
                              <p className="mt-2 text-sm text-emerald-800 dark:text-emerald-200">{s.dosageLabel}: {line.recommendedDosage}</p>
                            )}
                            {line.requiresReview && <p className="mt-1 text-xs font-semibold text-amber-800 dark:text-amber-200">{s.reviewLabel}</p>}
                          </div>
                          <div className="mt-3 flex items-center gap-3">
                            <label className="text-sm">{s.packsLabel}</label>
                            <input type="number" min={1} max={MAX_PACKS} value={line.quantity}
                              onChange={(event) => setListQuantity(key, Number(event.target.value))}
                              aria-label={`${s.packsLabel} — ${displayName}`}
                              className="w-24 rounded-lg border border-slate-300 bg-white px-3 py-2 dark:border-slate-700 dark:bg-slate-800" />
                            <button type="button" onClick={() => setListQuantity(key, 0)}
                              className="text-sm font-semibold text-red-700 dark:text-red-300">{s.removeLabel}</button>
                          </div>
                        </article>
                      );
                    })}
                  </>
                )}
              </>
            )}
          </section>


          <aside ref={printRef} className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
            <p className="text-sm leading-6">{s.listHint}</p>
            <label className="flex cursor-pointer items-start gap-3 rounded-xl bg-emerald-50 p-3 text-sm font-semibold dark:bg-emerald-950/40">
              <input type="checkbox" checked={notifyOn} onChange={(event) => setNotifyOn(event.target.checked)} className="mt-0.5" />
              <span>
                {s.notifyLabel}
                <span className="mt-1 block text-xs font-normal opacity-75">{notifyOn ? s.notifyOnLabel : s.notifyOffHint}</span>
              </span>
            </label>
            <div className="flex flex-wrap gap-2">
              <button type="button" onClick={copyList} disabled={listDetails.length === 0 && customLines.length === 0}
                className="w-full rounded-xl bg-emerald-700 px-4 py-2.5 text-sm font-bold text-white disabled:opacity-50 sm:w-auto">
                {copied ? `✓ ${s.copiedLabel}` : s.copyListLabel}
              </button>
              <button type="button" onClick={printList} disabled={listDetails.length === 0 && customLines.length === 0}
                className="w-full rounded-xl border border-slate-300 px-4 py-2.5 text-sm font-bold disabled:opacity-50 sm:w-auto dark:border-slate-700">
                {s.printLabel}
              </button>
              <button type="button" onClick={() => setList([])} disabled={listDetails.length === 0 && customLines.length === 0}
                className="w-full rounded-xl border border-red-300 px-4 py-2.5 text-sm font-bold text-red-700 disabled:opacity-50 sm:w-auto dark:border-red-900 dark:text-red-300">
                {s.clearListLabel}
              </button>
            </div>
            <div className="flex flex-wrap gap-2 rounded-xl border border-amber-300 bg-amber-50 p-3 dark:border-amber-800 dark:bg-amber-950/30">
              <button type="button" onClick={() => void bookSlotOnGovtPortal()} disabled={listDetails.length === 0 && customLines.length === 0}
                className="w-full rounded-xl bg-slate-800 px-4 py-2.5 text-sm font-bold text-white hover:bg-slate-700 disabled:opacity-50 dark:bg-slate-100 dark:text-slate-900 sm:w-auto">
                🏛️ {s.govtBookingLabel}
              </button>
              <a href={EURVARAK_URL} target="_blank" rel="noopener noreferrer"
                className="w-full rounded-xl border border-emerald-600 px-4 py-2.5 text-center text-sm font-bold text-emerald-800 hover:bg-emerald-50 dark:text-emerald-200 dark:hover:bg-emerald-950 sm:w-auto">
                {s.checkStockLabel}
              </a>
              <a href={FFS_APP_URL} target="_blank" rel="noopener noreferrer"
                className="w-full rounded-xl border border-slate-300 px-4 py-2.5 text-center text-sm font-bold hover:bg-slate-50 dark:border-slate-600 dark:hover:bg-slate-800 sm:w-auto">
                {s.ffsAppLabel}
              </a>
              <a href={TN_FFS_URL} target="_blank" rel="noopener noreferrer"
                className="w-full rounded-xl border border-slate-300 px-4 py-2.5 text-center text-sm font-bold hover:bg-slate-50 dark:border-slate-600 dark:hover:bg-slate-800 sm:w-auto">
                {s.tnFfsLabel}
              </a>
              <a href={IFFCO_BAZAR_URL} target="_blank" rel="noopener noreferrer"
                className="w-full rounded-xl bg-amber-100 px-4 py-2.5 text-center text-sm font-bold text-amber-950 hover:bg-amber-200 dark:bg-amber-950/50 dark:text-amber-100 sm:w-auto">
                {s.nanoAlternativeLabel}
              </a>
            </div>
            <section aria-label={s.companionTitle} className="rounded-xl border border-slate-200 p-3 dark:border-slate-700">
              <h3 className="font-bold">{s.companionTitle}</h3>
              <p className="mt-1 text-xs opacity-70">{s.companionHint}</p>
              <div className="mt-3 grid gap-3 sm:grid-cols-3">
                {companionInputs.map((product) => {
                  const clinks = buildMarketplaceLinks(marketplaceQueryFor(product), affiliateConfig);
                  return (
                    <article key={product.id} className="rounded-xl border border-slate-200 bg-white p-3 dark:border-slate-700 dark:bg-slate-900">
                      <h4 className="text-sm font-bold">{product.name}</h4>
                      <p className="text-xs opacity-70">{product.packSize}</p>
                      <div className="mt-2 grid gap-2">
                        <a href={clinks.bighaat} target="_blank" rel="noopener noreferrer"
                          className="block w-full rounded-lg bg-emerald-600 px-3 py-2 text-center text-xs font-bold text-white hover:bg-emerald-700 sm:w-auto">
                          {s.buyOnBighaat}
                        </a>
                        <a href={clinks.agrostar} target="_blank" rel="noopener noreferrer"
                          className="block w-full rounded-lg bg-lime-700 px-3 py-2 text-center text-xs font-bold text-white hover:bg-lime-800 sm:w-auto">
                          {s.buyOnAgroStar}
                        </a>
                        <a href={clinks.amazon} target="_blank" rel="noopener noreferrer"
                          className="block w-full rounded-lg bg-amber-500 px-3 py-2 text-center text-xs font-bold text-slate-950 hover:bg-amber-600 sm:w-auto">
                          {s.buyOnAmazon}
                        </a>
                        <a href={clinks.flipkart} target="_blank" rel="noopener noreferrer"
                          className="block w-full rounded-lg bg-indigo-600 px-3 py-2 text-center text-xs font-bold text-white hover:bg-indigo-700 sm:w-auto">
                          {s.buyOnFlipkart}
                        </a>
                      </div>
                    </article>
                  );
                })}
              </div>
            </section>
            {(listDetails.length > 0 || customLines.length > 0) && <pre className="max-w-full whitespace-pre-wrap break-words rounded-xl bg-slate-50 p-3 text-sm dark:bg-slate-800">{listText}</pre>}
          </aside>
        </div>
      )}

      {view === "orders" && (
        <section className="space-y-4">
          <h2 className="text-xl font-bold">{s.ordersTitle}</h2>
          {!orders.length && <p className="rounded-xl border border-slate-200 p-5 dark:border-slate-800">{s.noOrders}</p>}
          {orders.map((order) => (
            <article key={order.id} className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
              <div className="flex flex-wrap justify-between gap-2">
                <h3 className="font-bold">Order {order.id.slice(0, 8)}</h3>
                <span className="rounded-full bg-emerald-100 px-3 py-1 text-xs font-bold text-emerald-900 dark:bg-emerald-950 dark:text-emerald-100">{order.status}</span>
              </div>
              <p className="mt-2 text-sm opacity-70">{new Date(order.createdAt).toLocaleString()} · {order.paymentMethod} · {order.paymentStatus}</p>
              <ul className="mt-3 space-y-1 text-sm">
                {order.items.map((item, index) => (
                  <li key={`${item.productId}-${index}`}>{item.name} × {item.quantity}{item.recommendedDosage ? ` · ${s.dosageLabel}: ${item.recommendedDosage}` : ""}</li>
                ))}
              </ul>
              <p className="mt-3 font-bold">{s.estimatedTotalLabel}: ₹{(order.subtotalPaise / 100).toLocaleString("en-IN")}</p>
            </article>
          ))}
        </section>
      )}

      <footer className="rounded-2xl border border-emerald-200 bg-emerald-50 p-5 dark:border-emerald-900 dark:bg-emerald-950/30">
        <h2 className="font-bold">{s.dealerTitle}</h2>
        <p className="mt-1 text-sm opacity-80">{s.dealerBody}</p>
        <a href={dealerHref} target="_blank" rel="noopener noreferrer"
          className="mt-3 inline-block rounded-xl bg-emerald-700 px-4 py-2.5 text-sm font-bold text-white hover:bg-emerald-800">
          {s.dealerLinkLabel}
        </a>
        <p className="mt-4 border-t border-emerald-200 pt-3 text-xs leading-5 opacity-75 dark:border-emerald-900">{s.disclosure}</p>
      </footer>
    </section>
  );
}
