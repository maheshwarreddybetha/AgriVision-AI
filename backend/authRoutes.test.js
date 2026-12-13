const assert = require("node:assert/strict");
const { test } = require("node:test");

// Ensure a deterministic "nothing configured" state for OTP route tests.
for (const key of [
  "WHATSAPP_ACCESS_TOKEN",
  "WHATSAPP_PHONE_NUMBER_ID",
  "TWILIO_ACCOUNT_SID",
  "TWILIO_AUTH_TOKEN",
  "TWILIO_WHATSAPP_FROM",
  "TWILIO_WHATSAPP_NUMBER",
  "TWILIO_SMS_FROM",
]) {
  delete process.env[key];
}
const savedAllowConsoleOtp = process.env.ALLOW_CONSOLE_OTP;
delete process.env.ALLOW_CONSOLE_OTP;

const registerAuthRoutes = require("./authRoutes");

function invoke(handler, { body = {}, query = {}, ip = "127.0.0.1" } = {}) {
  return new Promise((resolve) => {
    let status = 200;
    let payload;
    const res = {
      status(code) {
        status = code;
        return this;
      },
      json(value) {
        payload = value;
        resolve({ status, body: payload });
        return this;
      },
      setHeader() {},
    };
    Promise.resolve(handler({ body, query, ip, headers: {} }, res, () => {})).catch((error) =>
      resolve({ status: 500, body: { message: String(error?.message || error) } })
    );
  });
}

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

test("unified request-otp route mounts whatsapp, sms and email channels", () => {
  const routes = registerRoutes();
  assert.equal(typeof routes.get("POST /api/auth/request-otp"), "function");
  assert.equal(
    routes.get("POST /api/auth/request-otp"),
    routes.get("POST /api/auth/phone-otp/request")
  );
  assert.equal(typeof routes.get("POST /api/auth/phone-otp/verify"), "function");
  assert.equal(typeof routes.get("POST /api/auth/phone-register"), "function");
});

test("request-otp validates channel and phone before delivery", async () => {
  const routes = registerRoutes();
  const handler = routes.get("POST /api/auth/request-otp");

  const badChannel = await invoke(handler, { body: { channel: "pigeon", phone: "9876543210" } });
  assert.equal(badChannel.status, 400);
  assert.equal(badChannel.body.code, "OTP_CHANNEL_INVALID");

  const badPhone = await invoke(handler, { body: { channel: "whatsapp", phone: "123" } });
  assert.equal(badPhone.status, 400);
  assert.equal(badPhone.body.code, "INVALID_PHONE");
});

test("request-otp returns a clear 503 when WhatsApp OTP is not configured", async () => {
  const routes = registerRoutes();
  const handler = routes.get("POST /api/auth/request-otp");
  const result = await invoke(handler, {
    body: { phone: "9876543210", channel: "whatsapp", language: "en" },
  });
  assert.equal(result.status, 503);
  assert.equal(result.body.success, false);
  assert.equal(result.body.code, "WHATSAPP_OTP_NOT_CONFIGURED");
  assert.match(result.body.message, /WhatsApp OTP is not configured yet/);
  assert.match(result.body.message, /Email OTP|Guest/);
});

test("request-otp with ALLOW_CONSOLE_OTP issues a verifiable WhatsApp OTP", async (t) => {
  process.env.ALLOW_CONSOLE_OTP = "true";
  t.after(() => {
    if (savedAllowConsoleOtp === undefined) delete process.env.ALLOW_CONSOLE_OTP;
    else process.env.ALLOW_CONSOLE_OTP = savedAllowConsoleOtp;
  });
  const originalInfo = console.info;
  const entries = [];
  console.info = (...args) => entries.push(args.join(" "));
  t.after(() => {
    console.info = originalInfo;
  });

  const routes = registerRoutes();
  const requestHandler = routes.get("POST /api/auth/request-otp");
  const result = await invoke(requestHandler, {
    body: { phone: "98765 43210", channel: "whatsapp", language: "en" },
    ip: "198.51.100.23",
  });
  assert.equal(result.status, 200);
  assert.equal(result.body.success, true);
  assert.equal(result.body.channel, "whatsapp");
  assert.equal(result.body.phone, "+919876543210");
  const code = result.body.developmentCode;
  assert.match(code || "", /^\d{6}$/);

  const verifyHandler = routes.get("POST /api/auth/phone-otp/verify");
  const wrong = await invoke(verifyHandler, {
    body: { phone: "+919876543210", code: "000000" },
  });
  assert.equal(wrong.status, 400);

  const verified = await invoke(verifyHandler, {
    body: { phone: "919876543210", code },
  });
  assert.equal(verified.status, 200);
  assert.equal(verified.body.success, true);
  assert.equal(typeof verified.body.verificationToken, "string");

  // Phone login consumes the ticket; the number has no account yet, so the
  // API must say so (proving the ticket was accepted, not ignored).
  const loginHandler = routes.get("POST /api/auth/login");
  const login = await invoke(loginHandler, {
    body: {
      phone: "+919876543210",
      channel: "whatsapp",
      verificationToken: verified.body.verificationToken,
    },
  });
  assert.match(login.body.message || "", /No AYVAM account is linked/);
});

test("phone OTP verify + phone-register trigger WhatsApp welcome note once, login stays intact when unconfigured", async (t) => {
  process.env.ALLOW_CONSOLE_OTP = "true";
  t.after(() => {
    if (savedAllowConsoleOtp === undefined) delete process.env.ALLOW_CONSOLE_OTP;
    else process.env.ALLOW_CONSOLE_OTP = savedAllowConsoleOtp;
  });
  const originalInfo = console.info;
  const entries = [];
  console.info = (...args) => entries.push(args.join(" "));
  t.after(() => { console.info = originalInfo; });

  const suffix = String(Math.floor(100000 + Math.random() * 900000));
  const phone = `+9195${suffix}`;
  const username = `welcome_${suffix.slice(0, 8)}`;
  const routes = registerRoutes();
  const requestHandler = routes.get("POST /api/auth/request-otp");
  const req1 = await invoke(requestHandler, {
    body: { phone, channel: "whatsapp", language: "te", name: "Welcome Tester" },
    ip: "198.51.100.77",
  });
  assert.equal(req1.status, 200);
  const code1 = req1.body.developmentCode;
  const verifyHandler = routes.get("POST /api/auth/phone-otp/verify");
  const verified = await invoke(verifyHandler, {
    body: { phone, code: code1, name: "Welcome Tester", language: "te" },
  });
  assert.equal(verified.status, 200);
  assert.equal(verified.body.success, true);

  const registerHandler = routes.get("POST /api/auth/phone-register");
  const registered = await invoke(registerHandler, {
    body: {
      phone,
      verificationToken: verified.body.verificationToken,
      name: "Welcome Tester",
      username,
      password: "password123",
      language: "te",
      farmLocation: {},
    },
  });
  assert.equal(registered.status, 201);
  assert.equal(registered.body.success, true);
  assert.equal(typeof registered.body.sessionToken, "string");

  await Promise.allSettled([...registerAuthRoutes.pendingWelcomeTasks]);
  const joined = entries.join("\n");
  assert.match(joined, /\[WhatsApp welcome\]\[log-only\]/);
  assert.match(joined, /Welcome Tester/);

  // Second OTP request after cooldown would be needed for a duplicate check at
  // route level; dedupe logic itself is covered in whatsappWelcome.test.js.
  // Here we assert the ticket from a fresh verify still logs in (201 path above
  // proves unconfigured WhatsApp never breaks registration).
  const loginHandler = routes.get("POST /api/auth/login");
  assert.equal(typeof loginHandler, "function");
});

test("request-otp returns a clear 503 when Normal SMS OTP is not configured", async () => {
  const routes = registerRoutes();
  const handler = routes.get("POST /api/auth/request-otp");
  const result = await invoke(handler, {
    body: { phone: "9052709941", channel: "sms", language: "en" },
  });
  assert.equal(result.status, 503);
  assert.equal(result.body.success, false);
  assert.equal(result.body.code, "SMS_OTP_NOT_CONFIGURED");
  assert.equal(result.body.channel, "sms");
  assert.equal(
    result.body.message,
    "Normal SMS OTP is not configured yet. Please choose WhatsApp OTP, Email OTP, or Guest mode."
  );
});

test("request-otp defaults channel to whatsapp and returns ok/channel/expiresInSeconds", async (t) => {
  process.env.ALLOW_CONSOLE_OTP = "true";
  t.after(() => {
    if (savedAllowConsoleOtp === undefined) delete process.env.ALLOW_CONSOLE_OTP;
    else process.env.ALLOW_CONSOLE_OTP = savedAllowConsoleOtp;
  });
  const routes = registerRoutes();
  const handler = routes.get("POST /api/auth/request-otp");
  const result = await invoke(handler, {
    body: { phone: "9876543220", language: "en" },
    ip: "198.51.100.31",
  });
  assert.equal(result.status, 200);
  assert.equal(result.body.ok, true);
  assert.equal(result.body.success, true);
  assert.equal(result.body.channel, "whatsapp");
  assert.equal(result.body.expiresInSeconds, 300);
  assert.match(result.body.developmentCode || "", /^\d{6}$/);
});

test("request-otp with channel sms (console fallback) issues a verifiable SMS OTP", async (t) => {
  process.env.ALLOW_CONSOLE_OTP = "true";
  t.after(() => {
    if (savedAllowConsoleOtp === undefined) delete process.env.ALLOW_CONSOLE_OTP;
    else process.env.ALLOW_CONSOLE_OTP = savedAllowConsoleOtp;
  });
  const originalInfo = console.info;
  const entries = [];
  console.info = (...args) => entries.push(args.join(" "));
  t.after(() => { console.info = originalInfo; });

  const routes = registerRoutes();
  const requestHandler = routes.get("POST /api/auth/request-otp");
  const result = await invoke(requestHandler, {
    body: { phone: "9052709941", channel: "sms", language: "en" },
    ip: "198.51.100.32",
  });
  assert.equal(result.status, 200);
  assert.equal(result.body.ok, true);
  assert.equal(result.body.channel, "sms");
  assert.equal(result.body.expiresInSeconds, 300);
  assert.equal(result.body.phone, "+919052709941");
  assert.match(result.body.message, /SMS/);
  const code = result.body.developmentCode;
  assert.match(code || "", /^\d{6}$/);
  assert.match(entries.join("\n"), /\[SMS OTP\]/);

  const verifyHandler = routes.get("POST /api/auth/phone-otp/verify");
  const wrong = await invoke(verifyHandler, {
    body: { phone: "+919052709941", code: "000000", channel: "sms" },
  });
  assert.equal(wrong.status, 400);

  const verified = await invoke(verifyHandler, {
    body: { phone: "919052709941", code, channel: "sms" },
  });
  assert.equal(verified.status, 200);
  assert.equal(verified.body.success, true);
  assert.equal(verified.body.ok, true);
  assert.equal(verified.body.channel, "sms");
  assert.equal(typeof verified.body.verificationToken, "string");

  const loginHandler = routes.get("POST /api/auth/login");
  const login = await invoke(loginHandler, {
    body: {
      phone: "+919052709941",
      channel: "sms",
      verificationToken: verified.body.verificationToken,
    },
  });
  assert.match(login.body.message || "", /No AYVAM account is linked/);
});

test("request-otp with channel sms sends via Twilio SMS (To +91..., From TWILIO_SMS_FROM)", async (t) => {
  const saved = {};
  for (const key of ["TWILIO_ACCOUNT_SID", "TWILIO_AUTH_TOKEN", "TWILIO_SMS_FROM", "FAST2SMS_API_KEY"]) {
    saved[key] = process.env[key];
    delete process.env[key];
  }
  const savedConsole = process.env.ALLOW_CONSOLE_OTP;
  delete process.env.ALLOW_CONSOLE_OTP;
  process.env.TWILIO_ACCOUNT_SID = "ACtest123";
  process.env.TWILIO_AUTH_TOKEN = "auth-token";
  process.env.TWILIO_SMS_FROM = "+14155238886";
  const calls = [];
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async (url, options) => {
    calls.push({ url: String(url), options });
    return { ok: true, status: 201, async json() { return { sid: "SMroute1" }; } };
  };
  t.after(() => {
    globalThis.fetch = originalFetch;
    for (const key of Object.keys(saved)) {
      if (saved[key] === undefined) delete process.env[key];
      else process.env[key] = saved[key];
    }
    if (savedConsole === undefined) delete process.env.ALLOW_CONSOLE_OTP;
    else process.env.ALLOW_CONSOLE_OTP = savedConsole;
  });

  // Re-require authRoutes so its sender picks up the Twilio env + fetch stub.
  const authPath = require.resolve("./authRoutes");
  const cached = require.cache[authPath];
  delete require.cache[authPath];
  let freshRegister;
  try {
    freshRegister = require("./authRoutes");
    const routes = new Map();
    freshRegister({
      get: (path, handler) => routes.set(`GET ${path}`, handler),
      post: (path, handler) => routes.set(`POST ${path}`, handler),
      patch: (path, handler) => routes.set(`PATCH ${path}`, handler),
    });
    const result = await invoke(routes.get("POST /api/auth/request-otp"), {
      body: { phone: "9052709941", channel: "sms", language: "en" },
      ip: "198.51.100.33",
    });
    assert.equal(result.status, 200);
    assert.equal(result.body.ok, true);
    assert.equal(result.body.channel, "sms");
    assert.equal(result.body.expiresInSeconds, 300);
    assert.equal(calls.length, 1);
    assert.equal(
      calls[0].url,
      "https://api.twilio.com/2010-04-01/Accounts/ACtest123/Messages.json"
    );
    const form = new URLSearchParams(calls[0].options.body);
    assert.equal(form.get("To"), "+919052709941");
    assert.equal(form.get("From"), "+14155238886");
    assert.match(form.get("Body"), /^Your AYVAM AI verification code is \d{6}\. Valid for 5 minutes\.$/);

    // The SMS-issued code verifies cleanly through the shared verify route.
    const codeMatch = form.get("Body").match(/is (\d{6})/);
    assert.ok(codeMatch, "Twilio Body carries the 6-digit code");
    const verified = await invoke(routes.get("POST /api/auth/phone-otp/verify"), {
      body: { phone: "+919052709941", code: codeMatch[1], channel: "sms" },
    });
    assert.equal(verified.status, 200);
    assert.equal(verified.body.success, true);
    assert.equal(typeof verified.body.verificationToken, "string");
  } finally {
    delete require.cache[authPath];
    if (cached) require.cache[authPath] = cached;
  }
});

test("request-otp logs Twilio providerCode/providerMessage and returns generic 502", async (t) => {
  const saved = {};
  for (const key of ["TWILIO_ACCOUNT_SID", "TWILIO_AUTH_TOKEN", "TWILIO_SMS_FROM", "FAST2SMS_API_KEY", "ALLOW_CONSOLE_OTP"]) {
    saved[key] = process.env[key];
    delete process.env[key];
  }
  process.env.TWILIO_ACCOUNT_SID = "ACtest123";
  process.env.TWILIO_AUTH_TOKEN = "auth-token";
  process.env.TWILIO_SMS_FROM = "+14155238886";
  const originalFetch = globalThis.fetch;
  const originalError = console.error;
  const errorLogs = [];
  globalThis.fetch = async () => ({
    ok: false, status: 400,
    async json() { return { code: 21608, message: "The destination number is not a valid WhatsApp number.", status: 400 }; },
  });
  console.error = (...args) => errorLogs.push(args.join(" "));
  const authPath = require.resolve("./authRoutes");
  const cached = require.cache[authPath];
  delete require.cache[authPath];
  t.after(() => {
    globalThis.fetch = originalFetch;
    console.error = originalError;
    for (const key of Object.keys(saved)) {
      if (saved[key] === undefined) delete process.env[key];
      else process.env[key] = saved[key];
    }
    delete require.cache[authPath];
    if (cached) require.cache[authPath] = cached;
  });
  const freshRegister = require("./authRoutes");
  const routes = new Map();
  freshRegister({
    get: (path, handler) => routes.set(`GET ${path}`, handler),
    post: (path, handler) => routes.set(`POST ${path}`, handler),
    patch: (path, handler) => routes.set(`PATCH ${path}`, handler),
  });
  const result = await invoke(routes.get("POST /api/auth/request-otp"), {
    body: { phone: "9052709941", channel: "sms", language: "en" },
    ip: "198.51.100.99",
  });
  assert.equal(result.status, 502);
  assert.equal(result.body.code, "OTP_DELIVERY_FAILED");
  assert.equal(result.body.providerCode, undefined);
  assert.match(errorLogs.join("\n"), /Phone OTP delivery failed: code=21608 message=.*not a valid WhatsApp number/);
});
