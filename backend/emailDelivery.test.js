const assert = require("node:assert/strict");
const { test } = require("node:test");
const { createResendEmailDelivery } = require("./emailDelivery");

test("Resend delivery posts an OTP through HTTPS API", async () => {
  let request;
  const deliver = createResendEmailDelivery({
    apiKey: "test-api-key",
    from: "AYVAM AI <verify@example.com>",
    fetchImpl: async (url, options) => {
      request = { url, options };
      return { ok: true, status: 200 };
    },
  });

  await deliver("farmer@example.com", "123456");

  assert.equal(request.url, "https://api.resend.com/emails");
  assert.equal(request.options.method, "POST");
  assert.equal(request.options.headers.Authorization, "Bearer test-api-key");
  assert.deepEqual(JSON.parse(request.options.body), {
    from: "AYVAM AI <verify@example.com>",
    to: ["farmer@example.com"],
    subject: "Your AYVAM AI verification code",
    text: "Your AYVAM AI verification code is 123456. It expires in 10 minutes. If you did not request this, you can ignore this email.",
    html: "<p>Your AYVAM AI verification code is:</p><p style=\"font-size:24px;font-weight:bold;letter-spacing:4px\">123456</p><p>It expires in 10 minutes. If you did not request this, you can ignore this email.</p>",
  });
});

test("Resend delivery requires complete configuration and reports provider rejection", async () => {
  assert.equal(
    createResendEmailDelivery({ apiKey: "test-api-key", from: "" }),
    null
  );

  const deliver = createResendEmailDelivery({
    apiKey: "test-api-key",
    from: "verify@example.com",
    fetchImpl: async () => ({ ok: false, status: 403 }),
  });
  await assert.rejects(deliver("farmer@example.com", "123456"), {
    code: "RESEND_403",
    message: "Resend rejected the verification email (HTTP 403).",
  });
});
