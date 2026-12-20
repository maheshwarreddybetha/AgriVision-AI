import assert from "node:assert/strict";
import { test } from "node:test";
import {
  COMPANY_STORES, DEFAULT_APK_DOWNLOAD_URL, GOVERNMENT_LINKS, INSTAGRAM_HANDLE,
  INSTAGRAM_URL, LANDING_APK_FILE, LANDING_BRAND, LANDING_EXPANSION, LANDING_TAGLINE,
  SUPPORT_EMAIL, SUPPORT_EMAIL_URL, WHATSAPP_CHAT_URL, WHATSAPP_PHONE_DISPLAY,
  WHATSAPP_PHONE_LINK, WHATSAPP_URL, getApkDownloadUrl, getLandingStrings,
} from "./landingContent.ts";
import { SUPPORTED_LANGUAGES } from "../i18n/languages.ts";
import { buildQrMatrix } from "./qrCode.ts";

const EXPECTED_CODES = ["as","bn","brx","doi","gu","hi","kn","ks","kok","mai","ml","mni","mr","ne","or","pa","sa","sat","sd","ta","te","ur"];

test("landing renders brand title, tagline and expansion", () => {
  assert.equal(LANDING_BRAND, "AYVAM AI");
  assert.equal(LANDING_EXPANSION, "Agricultural Yield & Vision Assistance Management");
  assert.equal(getLandingStrings("en").tagline, "AI-Powered Smart Farming 🌱");
  assert.equal(LANDING_TAGLINE, "AI-Powered Smart Farming 🌱");
});

test("APK download link points to the v1.0.0 GitHub release asset (env-overridable)", () => {
  assert.equal(DEFAULT_APK_DOWNLOAD_URL,
    "https://github.com/maheshwarreddybetha/AgriVision-AI/releases/latest/download/ayvam-ai-v1.0.0.apk");
  assert.equal(getApkDownloadUrl(""), DEFAULT_APK_DOWNLOAD_URL);
  assert.equal(getApkDownloadUrl(null), DEFAULT_APK_DOWNLOAD_URL);
  assert.equal(getApkDownloadUrl("https://example.com/ayvam.apk"), "https://example.com/ayvam.apk");
  assert.equal(LANDING_APK_FILE, "ayvam-ai-v1.0.0.apk");
});

test("WhatsApp, email and Instagram support channels are present", () => {
  assert.equal(WHATSAPP_PHONE_DISPLAY, "+91 93904 58793");
  assert.equal(WHATSAPP_PHONE_LINK, "tel:+919390458793");
  assert.ok(WHATSAPP_URL.startsWith("https://wa.me/919390458793"));
  assert.equal(WHATSAPP_CHAT_URL,
    "https://wa.me/919390458793?text=Namaste%20AYVAM%20AI!%20I%20need%20help%20with%20my%20crop.");
  assert.equal(SUPPORT_EMAIL, "ayvamaiofficial@gmail.com");
  assert.equal(SUPPORT_EMAIL_URL, "mailto:ayvamaiofficial@gmail.com");
  assert.equal(INSTAGRAM_HANDLE, "@ayvam.ai");
  assert.equal(INSTAGRAM_URL, "https://www.instagram.com/ayvam.ai");
});

test("all 23 language options are offered (English + 22 Scheduled Languages)", () => {
  assert.equal(SUPPORTED_LANGUAGES.length, 23);
  const codes = SUPPORTED_LANGUAGES.map((l) => l.code);
  assert.ok(codes.includes("en"));
  for (const code of EXPECTED_CODES) assert.ok(codes.includes(code), `missing ${code}`);
  for (const code of ["ur", "ks", "sd"]) {
    assert.equal(SUPPORTED_LANGUAGES.find((l) => l.code === code)?.dir, "rtl", `${code} must be RTL`);
  }
});

test("feature grid, 3-step install guide and region modes are complete", () => {
  const en = getLandingStrings("en");
  assert.equal(en.features.length, 6);
  assert.ok(en.features[0].text.includes("42-entry"));
  assert.ok(en.features[1].text.includes("fsas.agriwelfare.gov.in"));
  assert.equal(en.steps.length, 3);
  assert.ok(en.steps[1].text.includes("Allow from this source"));
  assert.equal(en.regionIndia, "India (₹ / Acres)");
  assert.equal(en.regionGlobal, "Global ($ / € / Hectares)");
  for (const lang of ["hi", "te", "ta"]) {
    const s = getLandingStrings(lang);
    assert.equal(s.features.length, 6, lang);
    assert.equal(s.steps.length, 3, lang);
    assert.notEqual(s.tagline, en.tagline, lang);
  }
  assert.match(getLandingStrings("te").downloadCta, /డౌన్‌లోడ్/);
  assert.match(getLandingStrings("hi").downloadCta, /डाउनलोड/);
  assert.match(getLandingStrings("ta").downloadCta, /பதிவிறக்க/);
});

test("government subsidy portals and official company stores link out", () => {
  assert.ok(GOVERNMENT_LINKS.some((l) => l.url.includes("fsas.agriwelfare.gov.in")));
  assert.ok(GOVERNMENT_LINKS.some((l) => l.url.includes("urvarak.nic.in")));
  const names = COMPANY_STORES.map((s) => s.name);
  for (const n of ["IFFCO Bazar", "KRIBHCO", "Coromandel Gromor", "Mahadhan", "Yara India", "nurture.farm"])
    assert.ok(names.includes(n), n);
});

test("QR code for the APK URL is a valid square matrix with finder patterns", () => {
  const qr = buildQrMatrix(DEFAULT_APK_DOWNLOAD_URL);
  assert.equal(qr.size % 4, 1);
  assert.equal(qr.modules.length, qr.size);
  assert.ok(qr.modules.every((row) => row.length === qr.size));
  const darkAt = (x, y) => qr.modules[y][x];
  assert.equal(darkAt(0, 0), true); // top-left finder outer ring
  assert.equal(darkAt(3, 3), true); // finder centre
  assert.equal(darkAt(qr.size - 1, 0), true);
  assert.equal(darkAt(0, qr.size - 1), true);
});
