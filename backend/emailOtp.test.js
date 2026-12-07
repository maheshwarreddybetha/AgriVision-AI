const assert = require("node:assert/strict");
const test = require("node:test");
const {
  createEmailOtpService,
  isDevelopmentOtpEnabled,
} = require("./emailOtp");

function createHarness() {
  let time = 1_000_000;
  let sentCode = "";
  const service = createEmailOtpService({
    now: () => time,
    generateCode: () => "123456",
    deliver: async (_email, code) => {
      sentCode = code;
    },
  });
  return {
    service,
    get sentCode() {
      return sentCode;
    },
    advance(ms) {
      time += ms;
    },
  };
}

test("development OTP mode is disabled in production", () => {
  assert.equal(isDevelopmentOtpEnabled("development", "true"), true);
  assert.equal(isDevelopmentOtpEnabled(undefined, "true"), true);
  assert.equal(isDevelopmentOtpEnabled("production", "true"), false);
  assert.equal(isDevelopmentOtpEnabled("development", "false"), false);
});

test("email OTP verification issues a one-time registration ticket", async () => {
  const harness = createHarness();
  await harness.service.request("farmer@example.com", "127.0.0.1");

  const ticket = harness.service.verify("farmer@example.com", harness.sentCode);
  assert.equal(typeof ticket, "string");
  assert.equal(harness.service.consumeTicket(ticket, "farmer@example.com"), true);
  assert.equal(harness.service.consumeTicket(ticket, "farmer@example.com"), false);
});

test("email OTP rejects wrong codes and expires", async () => {
  const harness = createHarness();
  await harness.service.request("farmer@example.com", "127.0.0.1");
  assert.throws(
    () => harness.service.verify("farmer@example.com", "000000"),
    /incorrect/
  );
  harness.advance(10 * 60 * 1000);
  assert.throws(
    () => harness.service.verify("farmer@example.com", harness.sentCode),
    /expired/
  );
});

test("email OTP enforces resend cooldown and hourly limit", async () => {
  const harness = createHarness();
  await harness.service.request("farmer@example.com", "127.0.0.1");
  await assert.rejects(
    harness.service.request("farmer@example.com", "127.0.0.1"),
    /one minute/
  );

  harness.advance(60 * 1000);
  await harness.service.request("farmer@example.com", "127.0.0.1");
  harness.advance(60 * 1000);
  await harness.service.request("farmer@example.com", "127.0.0.1");
  harness.advance(60 * 1000);
  await harness.service.request("farmer@example.com", "127.0.0.1");
  harness.advance(60 * 1000);
  await harness.service.request("farmer@example.com", "127.0.0.1");
  harness.advance(60 * 1000);
  await assert.rejects(
    harness.service.request("farmer@example.com", "127.0.0.1"),
    /Too many/
  );
});
