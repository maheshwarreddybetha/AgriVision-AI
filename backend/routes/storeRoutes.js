const { randomUUID } = require("node:crypto");
const { DatabaseSync } = require("node:sqlite");
const path = require("node:path");

const PAYMENT_METHODS = new Set(["cod", "upi", "government_depot"]);
const MAX_ORDER_LINES = 30;
const MAX_QUANTITY = 100;
const PRICE_NOTICE =
  "This is a demo catalogue: prices are illustrative, not live quotes or official government MRP, and depot/partner listings and verification are not live. Confirm current rates, stock, subsidy, product suitability, and seller credentials before purchase.";

const PRODUCTS = [
  {
    id: "vermicompost-50kg",
    name: "Vermicompost",
    category: "Organic Fertilizers",
    description: "Organic soil amendment; verify quality and label before use.",
    packSize: "50 kg bag",
    crops: ["Rice", "Cotton", "Chilli"],
    mrpPaise: 65000,
    governmentPricePaise: 52000,
    directPricePaise: 58000,
    governmentOutlet: true,
    directPartner: true,
    priceBasis: "Illustrative demo price; confirm at outlet",
  },
  {
    id: "neem-cake-25kg",
    name: "Neem Cake",
    category: "Organic Fertilizers",
    description: "Neem-based soil input; use only as directed on the product label.",
    packSize: "25 kg bag",
    crops: ["Rice", "Cotton", "Chilli"],
    mrpPaise: 48000,
    governmentPricePaise: 39000,
    directPricePaise: 42000,
    governmentOutlet: true,
    directPartner: true,
    priceBasis: "Illustrative demo price; confirm at outlet",
  },
  {
    id: "npk-20-20-0-13-50kg",
    name: "NPK 20:20:0:13",
    category: "NPK Blends",
    description: "Bagged fertilizer; confirm nutrient grade and crop requirement.",
    packSize: "50 kg bag",
    crops: ["Rice", "Cotton", "Chilli"],
    mrpPaise: 147000,
    governmentPricePaise: 118000,
    directPricePaise: 132000,
    governmentOutlet: true,
    directPartner: true,
    priceBasis: "Illustrative demo price; confirm at outlet",
  },
  {
    id: "npk-10-26-26-50kg",
    name: "NPK 10:26:26",
    category: "NPK Blends",
    description: "Bagged fertilizer; apply only against crop and soil-test needs.",
    packSize: "50 kg bag",
    crops: ["Rice", "Cotton", "Chilli"],
    mrpPaise: 185000,
    governmentPricePaise: 150000,
    directPricePaise: 169000,
    governmentOutlet: true,
    directPartner: true,
    priceBasis: "Illustrative demo price; confirm at outlet",
  },
  {
    id: "zinc-sulphate-10kg",
    name: "Zinc Sulphate",
    category: "Micronutrients",
    description: "Micronutrient product; confirm formulation and soil-test need.",
    packSize: "10 kg bag",
    crops: ["Rice", "Cotton", "Chilli"],
    mrpPaise: 52000,
    governmentPricePaise: 42000,
    directPricePaise: 47000,
    governmentOutlet: true,
    directPartner: true,
    priceBasis: "Illustrative demo price; confirm at outlet",
  },
  {
    id: "urea-46n-50kg",
    name: "Urea (46% N)",
    category: "Fertilizers",
    description: "50 kg bag; recommendation quantity is based on the Soil Health Card calculation.",
    packSize: "50 kg bag",
    crops: ["Rice", "Cotton", "Chilli"],
    mrpPaise: null,
    governmentPricePaise: null,
    directPricePaise: null,
    governmentOutlet: true,
    directPartner: true,
    priceBasis: "Current price not connected; ask the local outlet",
  },
  {
    id: "dap-18-46-0-50kg",
    name: "DAP 18:46:0",
    category: "Fertilizers",
    description: "50 kg bag; recommendation quantity credits the nitrogen supplied by DAP.",
    packSize: "50 kg bag",
    crops: ["Rice", "Cotton", "Chilli"],
    mrpPaise: null,
    governmentPricePaise: null,
    directPricePaise: null,
    governmentOutlet: true,
    directPartner: true,
    priceBasis: "Current price not connected; ask the local outlet",
  },
  {
    id: "mop-0-0-60-50kg",
    name: "MOP (60% K2O)",
    category: "Fertilizers",
    description: "50 kg bag; confirm crop and soil-test suitability with the local outlet.",
    packSize: "50 kg bag",
    crops: ["Rice", "Cotton", "Chilli"],
    mrpPaise: null,
    governmentPricePaise: null,
    directPricePaise: null,
    governmentOutlet: true,
    directPartner: true,
    priceBasis: "Current price not connected; ask the local outlet",
  },
  {
    id: "gypsum-50kg",
    name: "Gypsum (50 kg bag)",
    category: "Soil Amendments",
    description: "Apply only against the explicit gypsum requirement on the Soil Health Card.",
    packSize: "50 kg bag",
    crops: ["Rice", "Cotton", "Chilli"],
    mrpPaise: null,
    governmentPricePaise: null,
    directPricePaise: null,
    governmentOutlet: true,
    directPartner: true,
    priceBasis: "Current price not connected; ask the local outlet",
  },
  {
    id: "micronutrient-mix-5kg",
    name: "Multi-micronutrient Mix",
    category: "Micronutrients",
    description: "Use only if crop, soil test, and product label support application.",
    packSize: "5 kg bag",
    crops: ["Rice", "Cotton", "Chilli"],
    mrpPaise: 46000,
    governmentPricePaise: 38000,
    directPricePaise: 41000,
    governmentOutlet: true,
    directPartner: true,
    priceBasis: "Illustrative demo price; confirm at outlet",
  },
  {
    id: "neem-oil-1l",
    name: "Neem Oil Bio-pesticide",
    category: "Bio-pesticides",
    description: "Botanical crop-protection input; follow label and local advice.",
    packSize: "1 litre",
    crops: ["Rice", "Cotton", "Chilli"],
    mrpPaise: 39000,
    governmentPricePaise: null,
    directPricePaise: 33000,
    governmentOutlet: false,
    directPartner: true,
    priceBasis: "Illustrative demo price; confirm with verified partner",
  },
  {
    id: "trichoderma-1kg",
    name: "Trichoderma Bio-fungicide",
    category: "Bio-pesticides",
    description: "Biological input; check storage, registration, and label claims.",
    packSize: "1 kg pack",
    crops: ["Rice", "Cotton", "Chilli"],
    mrpPaise: 28000,
    governmentPricePaise: null,
    directPricePaise: 24000,
    governmentOutlet: false,
    directPartner: true,
    priceBasis: "Illustrative demo price; confirm with verified partner",
  },
];

function serializeProduct(product) {
  return {
    ...product,
    mrp: product.mrpPaise === null ? null : product.mrpPaise / 100,
    governmentPrice:
      product.governmentPricePaise === null
        ? null
        : product.governmentPricePaise / 100,
    directPrice:
      product.directPricePaise === null
        ? null
        : product.directPricePaise / 100,
  };
}

function readFarmerLocation(farmer) {
  if (farmer?.farmLocation && typeof farmer.farmLocation === "object") {
    return farmer.farmLocation;
  }
  try {
    const parsed = JSON.parse(farmer?.farm_location || "{}");
    return parsed && typeof parsed === "object" && !Array.isArray(parsed)
      ? parsed
      : {};
  } catch {
    return {};
  }
}

function normalizeAddress(input, farmer) {
  const source =
    input && typeof input === "object" && !Array.isArray(input)
      ? input
      : readFarmerLocation(farmer);
  const fields = ["village", "block", "mandal", "district", "state", "country", "locality"];
  const address = {};
  for (const field of fields) {
    const value = source[field];
    if (value !== undefined && value !== null) {
      if (typeof value !== "string" || value.trim().length > 120) {
        return null;
      }
      address[field] = value.trim();
    }
  }
  const addressText = fields
    .map((field) => address[field])
    .filter(Boolean)
    .join(", ");
  return addressText ? { ...address, formatted: addressText } : null;
}

function registerStoreRoutes(app, { requireFarmer, database } = {}) {
  if (typeof requireFarmer !== "function") {
    throw new Error("Store routes require farmer session middleware.");
  }
  const db =
    database ||
    new DatabaseSync(path.join(__dirname, "..", "ayvam-auth.sqlite"));
  db.exec(`
    PRAGMA foreign_keys = ON;
    CREATE TABLE IF NOT EXISTS store_orders (
      id TEXT PRIMARY KEY,
      farmer_id TEXT NOT NULL REFERENCES farmers(id) ON DELETE CASCADE,
      items TEXT NOT NULL,
      subtotal_paise INTEGER NOT NULL,
      payment_method TEXT NOT NULL,
      payment_status TEXT NOT NULL,
      status TEXT NOT NULL,
      delivery_address TEXT NOT NULL,
      price_notice TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );
    CREATE INDEX IF NOT EXISTS store_orders_farmer_created
    ON store_orders(farmer_id, created_at DESC);
  `);

  app.get("/api/store/products", (_req, res) =>
    res.json({
      success: true,
      products: PRODUCTS.map(serializeProduct),
      priceNotice: PRICE_NOTICE,
    })
  );

  app.post("/api/store/checkout", requireFarmer, (req, res) => {
    const { items, paymentMethod } = req.body || {};
    if (
      !Array.isArray(items) ||
      items.length < 1 ||
      items.length > MAX_ORDER_LINES
    ) {
      return res.status(400).json({
        success: false,
        message: `Choose between 1 and ${MAX_ORDER_LINES} products.`,
      });
    }
    if (!PAYMENT_METHODS.has(paymentMethod)) {
      return res.status(400).json({
        success: false,
        message: "Choose Cash on Delivery, UPI / QR Pay, or Government Depot.",
      });
    }

    const lines = [];
    let subtotalPaise = 0;
    for (const item of items) {
      if (
        !item ||
        typeof item.productId !== "string" ||
        !Number.isInteger(item.quantity) ||
        item.quantity < 1 ||
        item.quantity > MAX_QUANTITY ||
        !["government", "direct"].includes(item.outletType)
      ) {
        return res.status(400).json({
          success: false,
          message: "Cart contains an invalid product or quantity.",
        });
      }
      if (
        item.recommendedDosage !== undefined &&
        (typeof item.recommendedDosage !== "string" ||
          item.recommendedDosage.trim().length > 300)
      ) {
        return res.status(400).json({
          success: false,
          message: "A recommended dosage note is invalid.",
        });
      }
      const product = PRODUCTS.find((entry) => entry.id === item.productId);
      const available =
        product &&
        (item.outletType === "government"
          ? product.governmentOutlet
          : product.directPartner);
      const unitPricePaise =
        item.outletType === "government"
          ? product?.governmentPricePaise
          : product?.directPricePaise;
      if (!available || !Number.isSafeInteger(unitPricePaise)) {
        return res.status(400).json({
          success: false,
          message: "A cart product is unavailable through the selected outlet.",
        });
      }
      const lineTotalPaise = unitPricePaise * item.quantity;
      if (!Number.isSafeInteger(lineTotalPaise)) {
        return res.status(400).json({
          success: false,
          message: "Cart total is too large.",
        });
      }
      subtotalPaise += lineTotalPaise;
      if (!Number.isSafeInteger(subtotalPaise)) {
        return res.status(400).json({
          success: false,
          message: "Cart total is too large.",
        });
      }
      lines.push({
        productId: product.id,
        name: product.name,
        category: product.category,
        packSize: product.packSize,
        outletType: item.outletType,
        quantity: item.quantity,
        unitPricePaise,
        lineTotalPaise,
        ...(typeof item.recommendedDosage === "string" &&
        item.recommendedDosage.trim().length <= 300
          ? { recommendedDosage: item.recommendedDosage.trim() }
          : {}),
      });
    }

    if (paymentMethod === "government_depot" &&
        lines.some((line) => line.outletType !== "government")) {
      return res.status(400).json({
        success: false,
        message: "Pay at Government Depot is only available for government outlet products.",
      });
    }

    const deliveryAddress =
      paymentMethod === "government_depot"
        ? { formatted: "Collection at selected government depot" }
        : normalizeAddress(req.body?.deliveryAddress, req.farmer);
    if (!deliveryAddress) {
      return res.status(400).json({
        success: false,
        message:
          "Add a delivery address to your farmer profile or enter one at checkout.",
      });
    }

    const requestedOrderId = req.body?.orderId;
    if (
      requestedOrderId !== undefined &&
      (typeof requestedOrderId !== "string" ||
        !/^[a-f0-9-]{36}$/i.test(requestedOrderId))
    ) {
      return res.status(400).json({
        success: false,
        message: "Order reference is invalid.",
      });
    }
    const id = requestedOrderId || randomUUID();
    const existing = db
      .prepare("SELECT * FROM store_orders WHERE id = ?")
      .get(id);
    if (existing) {
      if (existing.farmer_id !== req.farmer.id) {
        return res.status(409).json({
          success: false,
          message: "Order reference has already been used.",
        });
      }
      return res.status(200).json({
        success: true,
        order: {
          id: existing.id,
          items: JSON.parse(existing.items),
          subtotalPaise: existing.subtotal_paise,
          subtotal: existing.subtotal_paise / 100,
          paymentMethod: existing.payment_method,
          paymentStatus: existing.payment_status,
          status: existing.status,
          deliveryAddress: JSON.parse(existing.delivery_address),
          priceNotice: existing.price_notice,
        },
      });
    }
    const paymentStatus = paymentMethod === "cod" ? "pay-on-delivery" : "awaiting-payment";
    const status =
      paymentMethod === "cod" ? "placed" : "awaiting-payment";
    try {
      db.prepare(`
        INSERT INTO store_orders
          (id, farmer_id, items, subtotal_paise, payment_method, payment_status,
           status, delivery_address, price_notice)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(
        id,
        req.farmer.id,
        JSON.stringify(lines),
        subtotalPaise,
        paymentMethod,
        paymentStatus,
        status,
        JSON.stringify(deliveryAddress),
        PRICE_NOTICE
      );
    } catch (error) {
      console.error("Store checkout failed:", error.message);
      return res.status(500).json({
        success: false,
        message: "Unable to place your order right now.",
      });
    }

    return res.status(201).json({
      success: true,
      order: {
        id,
        items: lines,
        subtotalPaise,
        subtotal: subtotalPaise / 100,
        paymentMethod,
        paymentStatus,
        status,
        deliveryAddress,
        priceNotice: PRICE_NOTICE,
      },
    });
  });

  app.get(
    "/api/store/orders/:userId",
    requireFarmer,
    (req, res) => {
      if (String(req.params.userId) !== String(req.farmer.id)) {
        return res.status(403).json({
          success: false,
          message: "You can only view your own orders.",
        });
      }
      const orders = db
        .prepare(`
          SELECT id, items, subtotal_paise, payment_method, payment_status,
            status, delivery_address, price_notice, created_at
          FROM store_orders
          WHERE farmer_id = ?
          ORDER BY created_at DESC, rowid DESC
          LIMIT 100
        `)
        .all(req.farmer.id)
        .map((row) => ({
          id: row.id,
          items: JSON.parse(row.items),
          subtotalPaise: row.subtotal_paise,
          subtotal: row.subtotal_paise / 100,
          paymentMethod: row.payment_method,
          paymentStatus: row.payment_status,
          status: row.status,
          deliveryAddress: JSON.parse(row.delivery_address),
          priceNotice: row.price_notice,
          createdAt: row.created_at,
        }));
      return res.json({ success: true, orders });
    }
  );
}

module.exports = {
  PAYMENT_METHODS,
  PRICE_NOTICE,
  PRODUCTS,
  normalizeAddress,
  registerStoreRoutes,
};
