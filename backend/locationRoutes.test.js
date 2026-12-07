const assert = require("node:assert/strict");
const test = require("node:test");
const registerLocationRoutes = require("./locationRoutes");

function registerRoutes() {
  const handlers = new Map();
  registerLocationRoutes({
    get(path, handler) {
      handlers.set(path, handler);
    },
  });
  return handlers;
}

function callRoute(handlers, path, query) {
  let status = 200;
  let body;
  handlers.get(path)(
    { query },
    {
      status(code) {
        status = code;
        return this;
      },
      json(value) {
        body = value;
        return this;
      },
    }
  );
  return { status, body };
}

test("location state options include Telangana and Andhra Pradesh", () => {
  const handlers = registerRoutes();
  const result = callRoute(handlers, "/api/locations/india", {
    level: "state",
  });

  assert.equal(result.status, 200);
  assert(result.body.options.includes("Telangana"));
  assert(result.body.options.includes("Andhra Pradesh"));
  assert(result.body.options.includes("Maharashtra"));
});

test("legacy Andhra Pradesh records are split between current states", () => {
  const handlers = registerRoutes();
  const telangana = callRoute(handlers, "/api/locations/india", {
    level: "district",
    state: "Telangana",
  });
  const andhraPradesh = callRoute(handlers, "/api/locations/india", {
    level: "district",
    state: "Andhra Pradesh",
  });

  assert(telangana.body.options.includes("Hyderabad"));
  assert(!telangana.body.options.includes("Ananthapur"));
  assert(andhraPradesh.body.options.includes("Ananthapur"));
  assert(!andhraPradesh.body.options.includes("Hyderabad"));
});

test("location hierarchy requires parent selections", () => {
  const handlers = registerRoutes();
  const result = callRoute(handlers, "/api/locations/india", {
    level: "village",
    state: "Telangana",
  });

  assert.equal(result.status, 400);
  assert.equal(result.body.success, false);
});
