const assert = require("node:assert/strict");
const { DatabaseSync } = require("node:sqlite");
const { test } = require("node:test");
const { registerStoreRoutes } = require("./storeRoutes");

function createRouteHarness() {
  const routes = new Map();
  const app = {
    get: (path, ...handlers) => routes.set(`GET ${path}`, handlers),
    post: (path, ...handlers) => routes.set(`POST ${path}`, handlers),
  };
  const database = new DatabaseSync(":memory:");
  database.exec(`
    CREATE TABLE farmers (
      id TEXT PRIMARY KEY,
      farm_location TEXT NOT NULL DEFAULT '{}'
    );
    INSERT INTO farmers (id, farm_location)
    VALUES ('farmer-1', '{"village":"Ghanpur","district":"Warangal","state":"Telangana"}');
  `);
  registerStoreRoutes(app, {
    requireFarmer() {},
    database,
  });
  return {
    database,
    async call(method, route, { userId = "farmer-1", params = {}, body = {} } = {}) {
      const handlers = routes.get(`${method} ${route}`);
      assert.ok(handlers, `Missing route ${method} ${route}`);
      let statusCode = 200;
      let payload;
      const response = {
        status(code) {
          statusCode = code;
          return this;
        },
        json(value) {
          payload = value;
          return this;
        },
      };
      await handlers[handlers.length - 1](
        { farmer: { id: userId, farm_location: '{"village":"Ghanpur","district":"Warangal","state":"Telangana"}' }, params, body },
        response
      );
      return { statusCode, payload };
    },
  };
}

test("catalog lists categories, crop filters, outlet types, and indicative prices", async () => {
  const harness = createRouteHarness();
  const { statusCode, payload } = await harness.call(
    "GET",
    "/api/store/products"
  );

  assert.equal(statusCode, 200);
  assert.ok(payload.products.some((product) => product.category === "Organic Fertilizers"));
  assert.ok(payload.products.some((product) => product.category === "NPK Blends"));
  assert.ok(payload.products.some((product) => product.category === "Micronutrients"));
  assert.ok(payload.products.some((product) => product.category === "Bio-pesticides"));
  assert.ok(payload.products.every((product) => product.crops.includes("Rice")));
  for (const productId of [
    "urea-46n-50kg",
    "dap-18-46-0-50kg",
    "mop-0-0-60-50kg",
    "gypsum-50kg",
  ]) {
    const product = payload.products.find((entry) => entry.id === productId);
    assert.ok(product, `Missing Soil Card product ${productId}`);
    assert.equal(product.packSize, "50 kg bag");
    assert.equal(product.directPricePaise, null);
    assert.equal(product.directPrice, null);
  }
  assert.match(payload.priceNotice, /demo catalogue/i);
  assert.match(payload.priceNotice, /not live quotes or official government MRP/i);
  harness.database.close();
});

test("checkout calculates prices server-side and order history is farmer-scoped", async () => {
  const harness = createRouteHarness();
  const orderId = "f73e9d45-1e4f-4b2c-9f4e-7de4a22d1e12";
  const checkout = await harness.call("POST", "/api/store/checkout", {
    body: {
      orderId,
      items: [
        {
          productId: "vermicompost-50kg",
          quantity: 2,
          outletType: "government",
          unitPricePaise: 1,
          recommendedDosage: "25 kg/acre",
        },
      ],
      paymentMethod: "cod",
    },
  });
  assert.equal(checkout.statusCode, 201);
  assert.equal(checkout.payload.order.subtotalPaise, 104000);
  assert.equal(checkout.payload.order.deliveryAddress.formatted, "Ghanpur, Warangal, Telangana");
  assert.equal(checkout.payload.order.items[0].recommendedDosage, "25 kg/acre");

  const retry = await harness.call("POST", "/api/store/checkout", {
    body: {
      orderId,
      items: [
        { productId: "vermicompost-50kg", quantity: 2, outletType: "government" },
      ],
      paymentMethod: "cod",
    },
  });
  assert.equal(retry.payload.order.id, orderId);

  const history = await harness.call("GET", "/api/store/orders/:userId", {
    params: { userId: "farmer-1" },
  });
  assert.equal(history.payload.orders.length, 1);
  assert.equal(history.payload.orders[0].id, checkout.payload.order.id);

  const forbidden = await harness.call("GET", "/api/store/orders/:userId", {
    params: { userId: "farmer-2" },
  });
  assert.equal(forbidden.statusCode, 403);
  harness.database.close();
});

test("checkout rejects invalid quantities, outlet listings, and payment methods", async () => {
  const harness = createRouteHarness();
  const invalidQuantity = await harness.call("POST", "/api/store/checkout", {
    body: {
      items: [{ productId: "vermicompost-50kg", quantity: 0, outletType: "government" }],
      paymentMethod: "cod",
    },
  });
  assert.equal(invalidQuantity.statusCode, 400);

  const unavailableOutlet = await harness.call("POST", "/api/store/checkout", {
    body: {
      items: [{ productId: "neem-oil-1l", quantity: 1, outletType: "government" }],
      paymentMethod: "cod",
    },
  });
  assert.equal(unavailableOutlet.statusCode, 400);

  const invalidPayment = await harness.call("POST", "/api/store/checkout", {
    body: {
      items: [{ productId: "vermicompost-50kg", quantity: 1, outletType: "government" }],
      paymentMethod: "bitcoin",
    },
  });
  assert.equal(invalidPayment.statusCode, 400);

  const depotWithDirectProduct = await harness.call("POST", "/api/store/checkout", {
    body: {
      items: [{ productId: "vermicompost-50kg", quantity: 1, outletType: "direct" }],
      paymentMethod: "government_depot",
    },
  });
  assert.equal(depotWithDirectProduct.statusCode, 400);

  const unpricedSoilCardProduct = await harness.call("POST", "/api/store/checkout", {
    body: {
      items: [{ productId: "urea-46n-50kg", quantity: 1, outletType: "government" }],
      paymentMethod: "cod",
    },
  });
  assert.equal(unpricedSoilCardProduct.statusCode, 400);
  harness.database.close();
});

test("checkout requires a usable delivery address except for depot collection", async () => {
  const harness = createRouteHarness();
  const noAddress = await harness.call("POST", "/api/store/checkout", {
    userId: "farmer-1",
    body: {
      items: [{ productId: "vermicompost-50kg", quantity: 1, outletType: "direct" }],
      paymentMethod: "cod",
      deliveryAddress: {},
    },
  });
  assert.equal(noAddress.statusCode, 400);

  const depot = await harness.call("POST", "/api/store/checkout", {
    body: {
      items: [
        { productId: "vermicompost-50kg", quantity: 1, outletType: "government" },
      ],
      paymentMethod: "government_depot",
    },
  });
  assert.equal(depot.statusCode, 201);
  assert.equal(depot.payload.order.status, "awaiting-payment");
  assert.equal(
    depot.payload.order.deliveryAddress.formatted,
    "Collection at selected government depot"
  );
  harness.database.close();
});
