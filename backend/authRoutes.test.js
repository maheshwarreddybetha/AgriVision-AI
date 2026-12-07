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
