import assert from "node:assert/strict";
import test from "node:test";
import {
  getPhoneOtpSentNotice,
  getPhoneOtpStrings,
  getWhatsAppOtpStrings,
  isValidPhoneNumber,
  isValidUsername,
  normalizePhoneNumber,
  parseLocationHierarchy,
} from "./authValidation.ts";
import { createAuthSessionStorage, AUTH_SESSION_KEY } from "./authStorage.ts";

test("phone normalization defaults bare Indian numbers to +91 E.164", () => {
  assert.equal(normalizePhoneNumber("9876543210"), "+919876543210");
  assert.equal(normalizePhoneNumber("+91 98765 43210"), "+919876543210");
  assert.equal(normalizePhoneNumber("09876543210"), "+919876543210");
  assert.equal(normalizePhoneNumber("whatsapp:+919876543210"), "+919876543210");
  assert.equal(normalizePhoneNumber("+1 415 555 2671"), "+14155552671");
  assert.equal(isValidPhoneNumber("9876543210"), true);
});

test("phone normalization rejects short, undersized or invalid numbers", () => {
  assert.equal(normalizePhoneNumber("12345"), "");
  assert.equal(normalizePhoneNumber("0123456789"), "");
  assert.equal(normalizePhoneNumber(""), "");
  assert.equal(isValidPhoneNumber("12345"), false);
});

test("WhatsApp OTP strings resolve core languages and fall back to English", () => {
  assert.equal(getWhatsAppOtpStrings("te").sendButton.includes("OTP"), true);
  assert.equal(getWhatsAppOtpStrings("hi-IN").tabLabel.length > 0, true);
  assert.equal(getWhatsAppOtpStrings("kn").sendButton, getWhatsAppOtpStrings("en").sendButton);
  assert.equal(getWhatsAppOtpStrings().badge, "WhatsApp OTP");
});

test("phone OTP strings switch badge, hint and button per channel", () => {
  const whatsapp = getPhoneOtpStrings("en", "whatsapp");
  assert.equal(whatsapp.badge, "WhatsApp OTP");
  assert.equal(whatsapp.sendButton, "Send OTP via WhatsApp");
  assert.match(whatsapp.hint, /WhatsApp/);

  const sms = getPhoneOtpStrings("en", "sms");
  assert.equal(sms.badge, "SMS OTP");
  assert.equal(sms.sendButton, "Send OTP via SMS");
  assert.equal(sms.resendButton, "Resend SMS OTP");
  assert.match(sms.hint, /via SMS/);
  assert.equal(sms.sentNotice, "We sent a 6-digit OTP via SMS to your mobile");
  assert.equal(getPhoneOtpStrings("te", "sms").sendButton, "Send OTP via SMS");

  assert.match(getPhoneOtpSentNotice("sms", "+919052709941"), /via SMS to your mobile/);
  assert.match(getPhoneOtpSentNotice("whatsapp", "+919052709941"), /to your WhatsApp/);
});

test("username validation accepts only 3–24 lowercase letters, digits and underscores", () => {
  assert.equal(isValidUsername("farmer_24"), true);
  assert.equal(isValidUsername("ab"), false);
  assert.equal(isValidUsername("Farm Name"), false);
  assert.equal(isValidUsername("farmer".repeat(5)), false);
});

test("location hierarchy requires ordered Indian country, state, district, mandal and village values", () => {
  const valid = parseLocationHierarchy({
    country: "India",
    state: "Telangana",
    district: "Warangal",
    block: "Hanamkonda",
    village: "Kazipet",
    latitude: 17.9,
    longitude: 79.6,
  });
  assert.equal(valid?.village, "Kazipet");
  assert.equal(parseLocationHierarchy({ country: "India", state: "Telangana" }), null);
  assert.equal(
    parseLocationHierarchy({
      country: "India",
      state: "Telangana",
      district: "Warangal",
      block: "Hanamkonda",
      village: "Kazipet",
      latitude: 95,
      longitude: 79,
    }),
    null
  );
});

test("session storage persists profile, language and token and safely clears it", () => {
  const values = new Map();
  const storage = {
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, value),
    removeItem: (key) => values.delete(key),
  };
  const persistence = createAuthSessionStorage(storage);
  const session = {
    farmer: {
      id: "farmer-1",
      name: "Ravi",
      username: "ravi_1",
      email: "ravi@example.test",
      mobile: null,
      language: "te",
      farmLocation: {},
      createdAt: "2026-12-08",
    },
    token: "session-token",
    language: "te",
  };

  persistence.write(session);
  assert.deepEqual(persistence.read(), session);
  assert.equal(values.get(AUTH_SESSION_KEY) !== undefined, true);
  persistence.writeLanguage("hi");
  assert.equal(values.get("ayvam-language"), "hi");
  persistence.clear();
  assert.equal(persistence.read(), null);
});
