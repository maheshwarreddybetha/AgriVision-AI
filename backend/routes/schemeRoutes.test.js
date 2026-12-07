const assert = require("node:assert/strict");
const { test } = require("node:test");
const { registerSchemeRoutes } = require("./schemeRoutes");

function createRouteHarness(farmLocation = {}) {
  const routes = new Map();
  const app = {
    get: (path, ...handlers) => routes.set(`GET ${path}`, handlers),
  };
  registerSchemeRoutes(app, { requireFarmer() {} });
  return {
    async get(query = {}, farmer = { farm_location: JSON.stringify(farmLocation) }) {
      const handlers = routes.get("GET /api/schemes");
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
      await handlers[1]({ farmer, query }, response);
      return { statusCode, payload };
    },
  };
}

test("scheme matching uses saved location and includes state-level schemes", async () => {
  const harness = createRouteHarness({
    state: "Telangana",
    district: "Warangal",
  });
  const { statusCode, payload } = await harness.get({
    crop: "Rice",
    landArea: "2.5",
  });

  assert.equal(statusCode, 200);
  assert.deepEqual(payload.location, {
    state: "Telangana",
    district: "Warangal",
    source: "saved-profile",
  });
  assert.ok(payload.schemes.some((scheme) => scheme.id === "telangana-rythu-bharosa"));
  assert.ok(payload.schemes.some((scheme) => scheme.id === "pm-kisan"));
  assert.ok(payload.schemes.every((scheme) => scheme.preliminary));
  assert.ok(
    payload.schemes.every((scheme) =>
      ["Fully Eligible", "Location Specific", "Requires Action"].includes(
        scheme.eligibilityTag
      )
    )
  );
  assert.ok(
    payload.schemes.find((scheme) => scheme.id === "pm-kisan").documents.length > 0
  );
});

test("scheme matcher supports selected farm location and omits unmatched state schemes", async () => {
  const harness = createRouteHarness({
    state: "Maharashtra",
    district: "Pune",
  });
  const { payload } = await harness.get({
    state: "Andhra Pradesh",
    district: "Guntur",
    landArea: "1",
    crop: "Chilli",
  });

  assert.equal(payload.location.source, "selected-farm");
  assert.ok(payload.schemes.some((scheme) => scheme.id === "andhra-annadata"));
  assert.ok(!payload.schemes.some((scheme) => scheme.id === "maharashtra-namo-shetkari"));
  assert.ok(payload.schemes.every((scheme) => Array.isArray(scheme.steps)));
});

test("scheme matcher rejects malformed or unreasonable land area", async () => {
  const harness = createRouteHarness();
  assert.equal((await harness.get({ landArea: "-1" })).statusCode, 400);
  assert.equal((await harness.get({ landArea: "NaN" })).statusCode, 400);
  assert.equal((await harness.get({ landArea: "100001" })).statusCode, 400);
});
