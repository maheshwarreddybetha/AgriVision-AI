import { useCallback, useEffect, useMemo, useState } from "react";
import { apiFetch, buildApiUrl, formatBackendError } from "../api";
import {
  calculateRecommendedPacks,
  createClientId,
  matchRecommendationProduct,
  type StoreCartLine,
  type StoreProduct,
  type StoreRecommendation,
} from "../storeUtils";
import {
  calculateSoilFertilizerPlan,
  type SoilCardProfile,
} from "../fertilizerCalculator";

type FarmerFarm = {
  id: number;
  name: string;
  crop: string;
  village: string;
  mandal: string;
  district: string;
  state: string;
  area: number;
  soilProfile?: SoilCardProfile;
};

type OrderLine = StoreCartLine & {
  name: string;
  category: string;
  packSize: string;
  unitPricePaise: number;
  lineTotalPaise: number;
};

type CartDetail = StoreCartLine & {
  product: StoreProduct;
  unitPricePaise: number | null;
  lineTotalPaise: number | null;
};

type PricedCartDetail = CartDetail & {
  unitPricePaise: number;
  lineTotalPaise: number;
};

type StoreOrder = {
  id: string;
  items: OrderLine[];
  subtotalPaise: number;
  paymentMethod: string;
  paymentStatus: string;
  status: string;
  createdAt: string;
  deliveryAddress?: Record<string, unknown>;
  localOnly?: boolean;
};

type Props = {
  farmerId: string | null;
  farmerLocation: Record<string, unknown>;
  farms: FarmerFarm[];
  recommendation: StoreRecommendation | null;
  onClearRecommendation: () => void;
  onSignIn: () => void;
};

type StoreTab = "government" | "direct";
type ViewTab = "products" | "cart" | "orders";
type PaymentMethod = "cod" | "upi" | "government_depot";

const CART_KEY = "ayvam-store-cart-v1";
const ORDERS_KEY = "ayvam-store-orders-v1";
const PRODUCTS_KEY = "ayvam-store-products-v1";
const DEFAULT_PRICE_NOTICE =
  "Prices may be indicative. Confirm current rates and product suitability with the seller.";
const MAX_CART_QUANTITY = 100;

function currency(paise: number | null) {
  if (paise === null) return "Ask outlet";
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2,
  }).format(paise / 100);
}

function readStored<T>(key: string, fallback: T): T {
  try {
    const value = localStorage.getItem(key);
    return value ? (JSON.parse(value) as T) : fallback;
  } catch (error) {
    console.error(`Could not read store data from ${key}.`, error);
    return fallback;
  }
}

function formatAddress(address: Record<string, unknown>) {
  return ["village", "block", "mandal", "district", "state"]
    .map((key) => address[key])
    .filter((value): value is string => typeof value === "string" && Boolean(value.trim()))
    .join(", ");
}

export default function FertilizerStore({
  farmerId,
  farmerLocation,
  farms,
  recommendation,
  onClearRecommendation,
  onSignIn,
}: Props) {
  const [products, setProducts] = useState<StoreProduct[]>(() =>
    readStored(PRODUCTS_KEY, [])
  );
  const cartStorageKey = `${CART_KEY}:${farmerId || "guest"}`;
  const [cart, setCart] = useState<StoreCartLine[]>(() =>
    readStored(cartStorageKey, [])
  );
  const [orders, setOrders] = useState<StoreOrder[]>(() =>
    readStored(`${ORDERS_KEY}:${farmerId || "guest"}`, [])
  );
  const [outlet, setOutlet] = useState<StoreTab>("government");
  const [view, setView] = useState<ViewTab>("products");
  const [search, setSearch] = useState("");
  const [cropFilter, setCropFilter] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("");
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("cod");
  const [farmId, setFarmId] = useState<string>(
    farms.length ? String(farms[0].id) : ""
  );
  const [locality, setLocality] = useState("");
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [priceNotice, setPriceNotice] = useState(DEFAULT_PRICE_NOTICE);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [catalogOffline, setCatalogOffline] = useState(false);
  const selectedFarm = farms.find((farm) => String(farm.id) === farmId);
  const deliveryLocation = selectedFarm
    ? {
        village: selectedFarm.village,
        mandal: selectedFarm.mandal,
        district: selectedFarm.district,
        state: selectedFarm.state,
      }
    : farmerLocation;

  useEffect(() => {
    try {
      localStorage.setItem(cartStorageKey, JSON.stringify(cart));
    } catch (storageError) {
      console.error("Could not persist store cart.", storageError);
      queueMicrotask(() =>
        setError("Cart could not be saved on this device. Free storage and try again.")
      );
    }
  }, [cart, cartStorageKey]);

  useEffect(() => {
    try {
      localStorage.setItem(`${ORDERS_KEY}:${farmerId || "guest"}`, JSON.stringify(orders));
    } catch (storageError) {
      console.error("Could not persist store orders.", storageError);
      queueMicrotask(() => setError("Order history could not be saved on this device."));
    }
  }, [farmerId, orders]);

  const loadOrders = useCallback(async () => {
    if (!farmerId || !navigator.onLine) return;
    try {
      const response = await apiFetch(
        buildApiUrl(`/api/store/orders/${encodeURIComponent(farmerId)}`),
        { credentials: "include" }
      );
      if (response.status === 401) {
        setError("Your session expired. Sign in again to load server order history.");
        return;
      }
      const data = await response.json();
      if (!response.ok || !data.success || !Array.isArray(data.orders)) {
        throw new Error(data.message || "Could not load order history.");
      }
      setOrders((current) => {
        const pending = current.filter((order) => order.localOnly);
        const remoteIds = new Set(data.orders.map((order: StoreOrder) => order.id));
        return [
          ...data.orders,
          ...pending.filter((order) => !remoteIds.has(order.id)),
        ];
      });
    } catch (requestError) {
      console.warn("Store order history is unavailable; using saved local history.", requestError);
      setError(formatBackendError(requestError, "Could not load server order history."));
    }
  }, [farmerId]);

  const syncPendingOrders = useCallback(async () => {
    if (!farmerId || !navigator.onLine) return;
    const pending = orders.filter((order) => order.localOnly);
    for (const order of pending) {
      try {
        const response = await apiFetch(buildApiUrl("/api/store/checkout"), {
          method: "POST",
          credentials: "include",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            orderId: order.id,
            items: order.items.map((item) => ({
              productId: item.productId,
              quantity: item.quantity,
              outletType: item.outletType,
              recommendedDosage: item.recommendedDosage,
            })),
            paymentMethod: order.paymentMethod,
            deliveryAddress: order.deliveryAddress,
          }),
        });
        const data = await response.json();
        if (!response.ok || !data.success || !data.order) {
          setError(
            data.message ||
              "A locally saved order could not be synchronized. It remains on this device."
          );
          return;
        }
        setOrders((current) =>
          current.map((entry) =>
            entry.id === order.id
              ? { ...data.order, createdAt: entry.createdAt, localOnly: false }
              : entry
          )
        );
      } catch (syncError) {
        console.error("Could not synchronize a locally saved store order.", syncError);
        setError(
          formatBackendError(
            syncError,
            "A locally saved order could not be synchronized. It remains on this device."
          )
        );
        return;
      }
    }
  }, [farmerId, orders]);

  useEffect(() => {
    let active = true;
    apiFetch(buildApiUrl("/api/store/products"))
      .then(async (response) => {
        const data = await response.json();
        if (!response.ok || !data.success || !Array.isArray(data.products)) {
          throw new Error(data.message || "Unable to load store products.");
        }
        if (!active) return;
        setProducts(data.products);
        setPriceNotice((current) => data.priceNotice || current);
        setCatalogOffline(false);
        localStorage.setItem(PRODUCTS_KEY, JSON.stringify(data.products));
      })
      .catch((catalogError: unknown) => {
        if (!active) return;
        const cached = readStored<StoreProduct[]>(PRODUCTS_KEY, []);
        if (cached.length) {
          setProducts(cached);
          setCatalogOffline(true);
          setError(formatBackendError(catalogError, "Using saved product listings."));
        } else {
          setError(formatBackendError(catalogError, "Store listings are unavailable."));
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void loadOrders();
      void syncPendingOrders();
    }, 0);
    const handleOnline = () => {
      void loadOrders();
      void syncPendingOrders();
    };
    window.addEventListener("online", handleOnline);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("online", handleOnline);
    };
  }, [loadOrders, syncPendingOrders]);

  useEffect(() => {
    if (!recommendation || products.length === 0) return;
    const timer = window.setTimeout(() => {
      const matched: StoreCartLine[] = [];
      const unmatched: string[] = [];
      for (const item of recommendation.items) {
        const product = matchRecommendationProduct(item.name, products);
        if (!product) {
          unmatched.push(item.name);
          continue;
        }
        const outletType = product.governmentOutlet ? "government" : "direct";
        const quantity = calculateRecommendedPacks(
          item.dosage,
          recommendation.area,
          product.packSize
        );
        matched.push({
          productId: product.id,
          quantity: quantity || 1,
          outletType,
          recommendedDosage: item.dosage,
          requiresReview: quantity === null,
        });
      }
      if (matched.length) {
        setCart((current) => {
          const next = [...current];
          for (const line of matched) {
            const index = next.findIndex(
              (entry) =>
                entry.productId === line.productId &&
                entry.outletType === line.outletType
            );
            if (index >= 0) next[index] = line;
            else next.push(line);
          }
          return next;
        });
        setOutlet(matched[0].outletType);
        setView("cart");
      }
      setMessage(
        unmatched.length
          ? `Matched ${matched.length} catalogue item(s). Not in the current catalogue: ${unmatched.join(", ")}.`
          : matched.length
            ? `Added recommendations for ${recommendation.crop}. Confirm dosage and pack quantities before checkout.`
            : `No exact catalogue match for ${recommendation.crop} recommendations. Search the catalogue to select products yourself.`
      );
    }, 0);
    return () => window.clearTimeout(timer);
  }, [products, recommendation]);

  const displayedProducts = useMemo(() => {
    const needle = search.trim().toLocaleLowerCase("en-IN");
    return products.filter((product) => {
      const outletMatches =
        outlet === "government" ? product.governmentOutlet : product.directPartner;
      const cropMatches = !cropFilter || product.crops.includes(cropFilter);
      const categoryMatches = !categoryFilter || product.category === categoryFilter;
      const searchMatches =
        !needle ||
        `${product.name} ${product.category} ${product.description}`
          .toLocaleLowerCase("en-IN")
          .includes(needle);
      return outletMatches && cropMatches && categoryMatches && searchMatches;
    });
  }, [categoryFilter, cropFilter, outlet, products, search]);

  const cartDetails: CartDetail[] = cart
    .map((line) => {
      const product = products.find((entry) => entry.id === line.productId);
      if (!product) return null;
      const unitPricePaise =
        line.outletType === "government"
          ? product.governmentPricePaise
          : product.directPricePaise;
      return {
        ...line,
        product,
        unitPricePaise,
        lineTotalPaise:
          unitPricePaise === null ? null : unitPricePaise * line.quantity,
      };
    })
    .filter((line): line is CartDetail => line !== null);
  const pricedCartDetails = cartDetails.filter(
    (line): line is PricedCartDetail =>
      line.unitPricePaise !== null && line.lineTotalPaise !== null
  );
  const hasUnpricedItems = pricedCartDetails.length !== cartDetails.length;
  const totalPaise = pricedCartDetails.reduce(
    (total, line) => total + line.lineTotalPaise,
    0
  );

  const addToCart = (product: StoreProduct) => {
    const outletType =
      outlet === "government" ? "government" : "direct";
    setCart((current) => {
      const index = current.findIndex(
        (line) => line.productId === product.id && line.outletType === outletType
      );
      if (index < 0) return [...current, { productId: product.id, quantity: 1, outletType }];
      return current.map((line, lineIndex) =>
        lineIndex === index
          ? { ...line, quantity: Math.min(100, line.quantity + 1) }
          : line
      );
    });
    setMessage(`${product.name} added to cart.`);
  };

  const loadRecommendationsFromSoilCard = () => {
    setError("");
    setMessage("");
    if (!selectedFarm?.soilProfile) {
      setError("Select a farm with a saved Soil Health Card profile first.");
      return;
    }

    try {
      const plan = calculateSoilFertilizerPlan({
        crop: selectedFarm.crop,
        state: selectedFarm.state,
        area: selectedFarm.area,
        areaUnit: "acres",
        soil: selectedFarm.soilProfile,
      });
      if (plan.items.some((item) => item.packCount > MAX_CART_QUANTITY)) {
        setError(
          `The calculated quantity exceeds ${MAX_CART_QUANTITY} packs for one product. Contact an agricultural officer or outlet for a larger-area plan.`
        );
        return;
      }

      const unmatched: string[] = [];
      const matched: StoreCartLine[] = [];
      for (const item of plan.items) {
        const product = matchRecommendationProduct(item.name, products);
        if (!product) {
          unmatched.push(item.name);
          continue;
        }
        const outletType = product.governmentOutlet
          ? "government"
          : product.directPartner
            ? "direct"
            : null;
        if (!outletType) {
          unmatched.push(item.name);
          continue;
        }
        matched.push({
          productId: product.id,
          quantity: item.packCount,
          outletType,
          recommendedDosage: item.dosage,
          requiresReview: false,
        });
      }
      if (!matched.length) {
        setError("No Soil Card recommendation matched a product in the current catalogue.");
        return;
      }

      setCart((current) => {
        const next = [...current];
        for (const line of matched) {
          const index = next.findIndex(
            (entry) =>
              entry.productId === line.productId &&
              entry.outletType === line.outletType
          );
          if (index < 0) next.push(line);
          else next[index] = line;
        }
        return next;
      });
      setOutlet(matched[0].outletType);
      setView("cart");
      setMessage(
        unmatched.length
          ? `Loaded ${matched.length} Soil Card item(s). Not in the catalogue: ${unmatched.join(", ")}. Verify rates with your local outlet.`
          : "Loaded Soil Card bag counts into your cart. Prices are not connected for some items; confirm rates with your local outlet."
      );
    } catch (calculationError) {
      setError(
        calculationError instanceof Error
          ? calculationError.message
          : "Could not calculate recommendations from this Soil Health Card."
      );
    }
  };

  const updateQuantity = (line: StoreCartLine, quantity: number) => {
    if (quantity < 1) {
      setCart((current) =>
        current.filter(
          (entry) =>
            entry.productId !== line.productId || entry.outletType !== line.outletType
        )
      );
      return;
    }
    setCart((current) =>
      current.map((entry) =>
        entry.productId === line.productId && entry.outletType === line.outletType
          ? { ...entry, quantity: Math.min(100, quantity), requiresReview: false }
          : entry
      )
    );
  };

  const checkout = async () => {
    setError("");
    setMessage("");
    if (!farmerId) {
      setError("Sign in to place an order and view it on your account.");
      return;
    }
    if (!cartDetails.length) {
      setError("Add at least one available product to your cart.");
      return;
    }
    if (cartDetails.length !== cart.length) {
      setError("A cart product is no longer available in the catalogue. Remove it and try again.");
      return;
    }
    if (hasUnpricedItems) {
      setError("Some recommended products have no live catalogue price. Confirm their price and availability with the outlet before checkout.");
      return;
    }
    if (cart.some((line) => line.requiresReview)) {
      setError("Review each recommended dosage and pack quantity before checkout.");
      return;
    }
    if (
      paymentMethod === "government_depot" &&
      cartDetails.some((line) => line.outletType !== "government")
    ) {
      setError("Pay at Government Depot is only available for government outlet items.");
      return;
    }
    setBusy(true);
    const orderId = createClientId();
    const payload = {
      orderId,
      items: pricedCartDetails.map((line) => ({
        productId: line.productId,
        quantity: line.quantity,
        outletType: line.outletType,
        recommendedDosage: line.recommendedDosage,
      })),
      paymentMethod,
      deliveryAddress:
        paymentMethod === "government_depot"
          ? undefined
          : { ...deliveryLocation, locality },
    };

    try {
      const response = await apiFetch(buildApiUrl("/api/store/checkout"), {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await response.json();
      if (!response.ok || !data.success || !data.order) {
        const apiError = new Error(data.message || "Unable to place your order.");
        if (response.status < 500) throw apiError;
        throw Object.assign(apiError, { offlineFallback: true });
      }
      setOrders((current) => [
        { ...data.order, createdAt: new Date().toISOString(), localOnly: false },
        ...current.filter((order) => order.id !== data.order.id),
      ]);
      setCart([]);
      setView("orders");
      setMessage(
        data.order.paymentStatus === "awaiting-payment"
          ? "Order recorded. No payment gateway is connected yet; payment remains pending until confirmed with the seller or depot."
          : "Order placed. Pay on delivery as selected."
      );
    } catch (checkoutError) {
      if (
        checkoutError instanceof Error &&
        !("offlineFallback" in checkoutError) &&
        !(checkoutError instanceof TypeError)
      ) {
        setError(checkoutError.message);
        setBusy(false);
        return;
      }
      const localOrder: StoreOrder = {
        id: orderId,
        items: pricedCartDetails.map((line) => ({
          productId: line.productId,
          name: line.product.name,
          category: line.product.category,
          packSize: line.product.packSize,
          outletType: line.outletType,
          quantity: line.quantity,
          unitPricePaise: line.unitPricePaise,
          lineTotalPaise: line.lineTotalPaise,
          recommendedDosage: line.recommendedDosage,
        })),
        subtotalPaise: totalPaise,
        paymentMethod,
        paymentStatus: "not-connected",
        status: "pending-sync",
        createdAt: new Date().toISOString(),
        deliveryAddress:
          paymentMethod === "government_depot"
            ? undefined
            : { ...deliveryLocation, locality },
        localOnly: true,
      };
      try {
        localStorage.setItem(
          `${ORDERS_KEY}:${farmerId}`,
          JSON.stringify([localOrder, ...orders])
        );
      } catch (storageError) {
        console.error("Could not save an offline store order.", storageError);
        setError("Device storage is full; the order was not saved. Free storage and try again.");
        setBusy(false);
        return;
      }
      setOrders((current) => [localOrder, ...current]);
      setCart([]);
      setView("orders");
      setMessage(
        "Backend is unreachable. Order is saved on this device and will sync when you're online; it is not yet confirmed by a seller."
      );
    } finally {
      setBusy(false);
    }
  };

  const scheme = (price: number | null) =>
    price === null ? "Ask outlet" : currency(price);
  const categories = Array.from(new Set(products.map((product) => product.category)));

  return (
    <section className="mx-auto max-w-7xl space-y-5 pb-10">
      <header className="rounded-2xl border border-emerald-200 bg-gradient-to-br from-emerald-50 to-white p-6 dark:border-emerald-900 dark:from-emerald-950/50 dark:to-slate-950">
        <p className="text-xs font-bold uppercase tracking-[0.18em] text-emerald-700 dark:text-emerald-300">AYVAM AI · Agri-store</p>
        <h1 className="mt-2 text-2xl font-bold">Fertilizer & farm inputs</h1>
        <p className="mt-2 max-w-3xl text-sm opacity-80">
          Compare listed products, review crop-specific recommendations, and choose a delivery or depot payment option.
        </p>
        <p className="mt-3 rounded-xl border border-amber-300 bg-amber-50 p-3 text-xs leading-5 text-amber-950 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-100">
          ⚠️ {priceNotice}
        </p>
      </header>

      {recommendation && (
        <div role="status" className="rounded-xl border border-emerald-300 bg-emerald-50 p-4 text-sm dark:border-emerald-800 dark:bg-emerald-950/40">
          🌱 Recommendation for <strong>{recommendation.crop}</strong>
          {recommendation.area ? ` · ${recommendation.area} acres` : ""}.
          Exact AI dosage notes are attached to matched items. Confirm every dose against soil tests and product labels.
          <button type="button" className="ml-3 underline" onClick={onClearRecommendation}>Dismiss</button>
        </div>
      )}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50 p-4 dark:border-emerald-900 dark:bg-emerald-950/30">
        <div>
          <h2 className="font-bold">Soil Health Card recommendations</h2>
          <p className="mt-1 text-sm opacity-75">
            {selectedFarm?.soilProfile
              ? `Use the saved soil test for ${selectedFarm.name} (${selectedFarm.crop || "crop not set"}).`
              : "Save a Soil Health Card profile to a farm before loading recommendations."}
          </p>
        </div>
        <button
          type="button"
          onClick={loadRecommendationsFromSoilCard}
          disabled={!selectedFarm?.soilProfile || loading || products.length === 0}
          className="rounded-xl bg-emerald-700 px-4 py-2.5 text-sm font-bold text-white disabled:cursor-not-allowed disabled:opacity-50"
        >
          Load Recommendations from Soil Card
        </button>
      </div>
      {catalogOffline && <p className="text-sm text-amber-800 dark:text-amber-200">Showing the last saved catalogue. Current stock and prices may differ.</p>}
      {message && <p role="status" className="rounded-xl bg-sky-50 p-3 text-sm text-sky-900 dark:bg-sky-950/40 dark:text-sky-100">{message}</p>}
      {error && <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-800 dark:bg-red-950/40 dark:text-red-100">{error}</p>}

      <div className="flex flex-wrap gap-2">
        {([
          ["products", "Browse products"],
          ["cart", `Cart (${cart.length})`],
          ["orders", "Order history"],
        ] as const).map(([key, label]) => (
          <button
            key={key}
            type="button"
            onClick={() => setView(key)}
            aria-pressed={view === key}
            className={`rounded-xl px-4 py-2.5 text-sm font-bold ${view === key ? "bg-emerald-700 text-white" : "border border-slate-300 dark:border-slate-700"}`}
          >
            {label}
          </button>
        ))}
      </div>

      {loading && <p role="status">Loading product catalogue…</p>}

      {view === "products" && (
        <>
          <div className="flex flex-wrap gap-2">
            {([
              ["government", "Government Subsidized Outlets"],
              ["direct", "AYVAM Direct & Verified Partners"],
            ] as const).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setOutlet(key)}
                aria-pressed={outlet === key}
                className={`rounded-xl border px-4 py-2.5 text-sm font-bold ${outlet === key ? "border-emerald-700 bg-emerald-700 text-white" : "border-slate-300 dark:border-slate-700"}`}
              >
                {label}
              </button>
            ))}
          </div>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-[2fr_1fr_1fr]">
            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search fertilizer or input"
              aria-label="Search products"
              className="rounded-xl border border-slate-300 bg-white px-4 py-3 dark:border-slate-700 dark:bg-slate-900"
            />
            <select value={cropFilter} onChange={(event) => setCropFilter(event.target.value)} aria-label="Filter by crop" className="rounded-xl border border-slate-300 bg-white px-3 py-3 dark:border-slate-700 dark:bg-slate-900">
              <option value="">All crops</option>
              {["Rice", "Cotton", "Chilli"].map((crop) => <option key={crop}>{crop}</option>)}
            </select>
            <select value={categoryFilter} onChange={(event) => setCategoryFilter(event.target.value)} aria-label="Filter by product category" className="rounded-xl border border-slate-300 bg-white px-3 py-3 dark:border-slate-700 dark:bg-slate-900">
              <option value="">All categories</option>
              {categories.map((category) => <option key={category}>{category}</option>)}
            </select>
          </div>

          {!loading && displayedProducts.length === 0 && (
            <p className="rounded-xl border border-slate-200 p-5 text-sm dark:border-slate-800">No products match these filters.</p>
          )}
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {displayedProducts.map((product) => {
              const government = outlet === "government";
              return (
                <article key={product.id} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
                  <div className="flex items-start justify-between gap-3">
                    <span className="rounded-full bg-emerald-100 px-3 py-1 text-xs font-bold text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200">{product.category}</span>
                    <span className="text-xs opacity-70">{product.packSize}</span>
                  </div>
                  <h2 className="mt-4 text-lg font-bold">{product.name}</h2>
                  <p className="mt-2 min-h-12 text-sm opacity-75">{product.description}</p>
                  <p className="mt-3 text-xs opacity-70">Crops: {product.crops.join(", ")}</p>
                  {government ? (
                    <div className="mt-4 rounded-xl bg-slate-50 p-3 text-sm dark:bg-slate-800">
                      <p>MRP (indicative): <strong>{scheme(product.mrpPaise)}</strong></p>
                      <p className="mt-1">Subsidized outlet rate (indicative): <strong>{scheme(product.governmentPricePaise)}</strong></p>
                    </div>
                  ) : (
                    <p className="mt-4 rounded-xl bg-slate-50 p-3 text-sm dark:bg-slate-800">
                      Partner listing: <strong>{currency(product.directPricePaise)}</strong>
                    </p>
                  )}
                  <p className="mt-2 text-xs opacity-60">{product.priceBasis}</p>
                  <p className="mt-1 text-xs opacity-60">
                    {government
                      ? "Sample depot listing; local authorized outlet not connected."
                      : "Sample partner listing; seller verification is not connected."}
                  </p>
                  <button type="button" onClick={() => addToCart(product)} className="mt-4 w-full rounded-xl bg-emerald-700 px-4 py-3 text-sm font-bold text-white hover:bg-emerald-800">
                    Add to cart
                  </button>
                </article>
              );
            })}
          </div>
        </>
      )}

      {view === "cart" && (
        <div className="grid gap-5 lg:grid-cols-[1.4fr_1fr]">
          <section className="space-y-3">
            <h2 className="text-xl font-bold">Your cart</h2>
            {cartDetails.length === 0 ? (
              <p className="rounded-xl border border-slate-200 p-5 dark:border-slate-800">Your cart is empty.</p>
            ) : cartDetails.map((line) => (
              <article key={`${line.productId}-${line.outletType}`} className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <h3 className="font-bold">{line.product.name}</h3>
                    <p className="text-sm opacity-70">{line.product.packSize} · {line.outletType === "government" ? "Government outlet" : "Direct partner"}</p>
                    {line.recommendedDosage && <p className="mt-2 text-sm text-emerald-800 dark:text-emerald-200">AI dosage: {line.recommendedDosage}</p>}
                    {line.requiresReview && <p className="mt-1 text-xs font-semibold text-amber-800 dark:text-amber-200">Review dosage and quantity; pack count could not be calculated safely.</p>}
                  </div>
                  <strong>{currency(line.lineTotalPaise)}</strong>
                </div>
                <div className="mt-3 flex items-center gap-3">
                  <label className="text-sm">Packs</label>
                  <input type="number" min={1} max={100} value={line.quantity} onChange={(event) => updateQuantity(line, Number(event.target.value))} aria-label={`Quantity for ${line.product.name}`} className="w-24 rounded-lg border border-slate-300 bg-white px-3 py-2 dark:border-slate-700 dark:bg-slate-800" />
                  <button type="button" onClick={() => updateQuantity(line, 0)} className="text-sm font-semibold text-red-700 dark:text-red-300">Remove</button>
                </div>
              </article>
            ))}
          </section>
          <aside className="h-fit space-y-4 rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
            <h2 className="text-lg font-bold">Checkout</h2>
            <label className="block text-sm font-semibold">
              Payment / collection
              <select value={paymentMethod} onChange={(event) => setPaymentMethod(event.target.value as PaymentMethod)} className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-3 dark:border-slate-700 dark:bg-slate-800">
                <option value="cod">Cash on Delivery</option>
                <option value="upi">UPI / QR Pay (payment pending)</option>
                <option value="government_depot">Pay at Government Depot</option>
              </select>
            </label>
            {paymentMethod !== "government_depot" && (
              <>
                {farms.length > 0 && (
                  <label className="block text-sm font-semibold">
                    Delivery farm
                    <select value={farmId} onChange={(event) => setFarmId(event.target.value)} className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-3 dark:border-slate-700 dark:bg-slate-800">
                      {farms.map((farm) => <option key={farm.id} value={farm.id}>{farm.name} · {farm.district}, {farm.state}</option>)}
                    </select>
                  </label>
                )}
                <label className="block text-sm font-semibold">
                  Street / locality / landmark
                  <input value={locality} onChange={(event) => setLocality(event.target.value)} maxLength={120} placeholder="Optional delivery landmark" className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-3 dark:border-slate-700 dark:bg-slate-800" />
                </label>
                <p className="text-xs opacity-70">Saved address: {formatAddress(deliveryLocation) || "Not set. Add location in your farmer profile."}</p>
              </>
            )}
            {paymentMethod === "upi" && <p className="rounded-lg bg-amber-50 p-3 text-xs text-amber-900 dark:bg-amber-950/40 dark:text-amber-100">No payment gateway is connected. The order will be recorded as awaiting payment; do not treat it as paid until the seller confirms.</p>}
            <div className="flex justify-between border-t border-slate-200 pt-4 text-lg font-bold dark:border-slate-700"><span>Estimated total</span><span>{hasUnpricedItems ? "Ask outlet" : currency(totalPaise)}</span></div>
            <button type="button" onClick={checkout} disabled={busy || cartDetails.length === 0 || hasUnpricedItems} className="w-full rounded-xl bg-emerald-700 px-4 py-3 font-bold text-white disabled:cursor-not-allowed disabled:opacity-50">
              {busy ? "Saving order…" : "Place order"}
            </button>
            {!farmerId && <button type="button" onClick={onSignIn} className="w-full rounded-xl border border-slate-300 px-4 py-3 text-sm font-bold dark:border-slate-700">Sign in to sync your order</button>}
          </aside>
        </div>
      )}

      {view === "orders" && (
        <section className="space-y-4">
          <h2 className="text-xl font-bold">Order history</h2>
          {!orders.length && <p className="rounded-xl border border-slate-200 p-5 dark:border-slate-800">No orders yet.</p>}
          {orders.map((order) => (
            <article key={order.id} className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
              <div className="flex flex-wrap justify-between gap-2">
                <h3 className="font-bold">Order {order.id.slice(0, 8)}</h3>
                <span className={`rounded-full px-3 py-1 text-xs font-bold ${order.localOnly ? "bg-amber-100 text-amber-900 dark:bg-amber-950 dark:text-amber-100" : "bg-emerald-100 text-emerald-900 dark:bg-emerald-950 dark:text-emerald-100"}`}>{order.localOnly ? "Saved on device · awaiting sync" : order.status}</span>
              </div>
              <p className="mt-2 text-sm opacity-70">{new Date(order.createdAt).toLocaleString()} · {order.paymentMethod} · {order.paymentStatus}</p>
              <ul className="mt-3 space-y-1 text-sm">
                {order.items.map((item, index) => <li key={`${item.productId}-${index}`}>{item.name} × {item.quantity}{item.recommendedDosage ? ` · dosage: ${item.recommendedDosage}` : ""}</li>)}
              </ul>
              <p className="mt-3 font-bold">Estimated total: {currency(order.subtotalPaise)}</p>
            </article>
          ))}
        </section>
      )}
    </section>
  );
}
