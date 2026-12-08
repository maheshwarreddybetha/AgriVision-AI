const assert = require("node:assert/strict");
const { test } = require("node:test");
const registerAuthRoutes = require("./authRoutes");

function registerRoutes() {
  const routes = new Map();
  const app = {
    get: (path, handler) => routes.set(`GET ${path}`, handler),
    post: (path, handler) => routes.set(`POST ${path}`, handler),
    patch: (path, handler) => routes.set(`PATCH ${path}`, handler),
  };
  registerAuthRoutes(app);
  return routes;
}

test("email OTP and signup compatibility paths share the canonical handlers", () => {
  const routes = registerRoutes();

  const aliasGroups = [
    [
      "POST /api/auth/email-otp/request",
      "POST /api/auth/send-email-otp",
      "POST /api/send-email-otp",
    ],
    [
      "POST /api/auth/email-otp/verify",
      "POST /api/auth/verify-email-otp",
      "POST /api/verify-email-otp",
    ],
    [
      "POST /api/auth/email-register",
      "POST /api/auth/signup",
    ],
  ];

  for (const [canonicalRoute, ...aliases] of aliasGroups) {
    const handler = routes.get(canonicalRoute);
    assert.equal(typeof handler, "function", `${canonicalRoute} is mounted`);
    for (const alias of aliases) {
      assert.equal(routes.get(alias), handler, `${alias} shares its canonical handler`);
    }
  }
});

test("username availability supports the GET query route and legacy POST route", () => {
  const routes = registerRoutes();
  const getHandler = routes.get("GET /api/auth/check-username");
  assert.equal(typeof getHandler, "function");
  assert.equal(
    getHandler,
    routes.get("POST /api/auth/check-username")
  );

  let status = 200;
  let body;
  getHandler(
    { query: { u: "invalid-name" }, body: {} },
    {
      status(code) {
        status = code;
        return this;
      },
      json(value) {
        body = value;
      },
    }
  );
  assert.equal(status, 400);
  assert.equal(body.available, false);
});
