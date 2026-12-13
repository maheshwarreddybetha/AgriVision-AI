import { test } from "node:test";
import assert from "node:assert/strict";
import {
  AFFILIATE_MARKETPLACES, addToSharedMandiSlip, buildAgroStarUrl, buildAmazonUrl, buildBigHaatUrl, buildDealerWaitlistHref, buildFlipkartUrl,
  buildMandiListText, buildMarketplaceLinks, buildRetailerSearchLinks, classifyProduct, fallbackCatalog,
  getCompanionInputs, getRecommendedTreatmentsForDiagnosis, GOVT_FERTILIZER_PORTALS, govtPortalUrl, isOnlineBuyable, isSubsidizedFco,
  mandiLineKey, marketplaceQueryFor, MANDI_SLIP_STORAGE_KEY, mergeSupplementalCatalog, OFFICIAL_COMPANY_STORES,
  parseMandiListLines, readAffiliateEnv, readSharedMandiSlip, treatmentToMandiLine, upsertMandiListLine, writeSharedMandiSlip,
} from "./agriStore.ts";
import { getAgriStoreLanguage, getAgriStoreUiStrings } from "./agriStoreUiText.ts";

const TAGS = { amazonTag: "ayvam-21", flipkartAffid: "ayvamfk", bighaatPrefix: "&affid=bighaat-ayvam" };

test("affiliate URLs work with no env tags", () => {
  assert.equal(buildAmazonUrl("Neem Cake 25 kg"), "https://www.amazon.in/s?k=Neem%20Cake%2025%20kg");
  assert.equal(buildFlipkartUrl("Zinc Sulphate 10 kg"), "https://www.flipkart.com/search?q=Zinc%20Sulphate%2010%20kg");
  assert.equal(buildBigHaatUrl("Vermicompost 50 kg"), "https://www.bighaat.com/search?q=Vermicompost%2050%20kg");
  const links = buildMarketplaceLinks("Neem Cake 25 kg", {});
  assert.ok(!links.amazon.includes("tag=") && !links.flipkart.includes("affid=") && !links.bighaat.includes("affid="));
});

test("affiliate URLs attach tracking tags when env IDs are present", () => {
  assert.equal(buildAmazonUrl("Bio-fertilizer Azotobacter 1 kg pack", TAGS),
    "https://www.amazon.in/s?k=Bio-fertilizer%20Azotobacter%201%20kg%20pack&tag=ayvam-21");
  assert.equal(buildFlipkartUrl("Knapsack Sprayer 16 litre", TAGS),
    "https://www.flipkart.com/search?q=Knapsack%20Sprayer%2016%20litre&affid=ayvamfk");
  assert.equal(buildBigHaatUrl("Neem Cake 25 kg", TAGS),
    "https://www.bighaat.com/search?q=Neem%20Cake%2025%20kg&affid=bighaat-ayvam");
  assert.equal(buildBigHaatUrl("Neem Cake 25 kg", { bighaatPrefix: "bh-07" }),
    "https://www.bighaat.com/search?q=Neem%20Cake%2025%20kg&affid=bh-07");
  assert.equal(buildBigHaatUrl("Neem Cake 25 kg", { bighaatPrefix: "https://www.bighaat.com/search?q={query}&src=ayvam" }),
    "https://www.bighaat.com/search?q=Neem%20Cake%2025%20kg&src=ayvam");
});

test("readAffiliateEnv trims and drops blank values", () => {
  assert.deepEqual(
    readAffiliateEnv({ VITE_AMAZON_AFFILIATE_TAG: "  ayvam-21 ", VITE_FLIPKART_AFFID: "", VITE_BIGHAAT_AFFILIATE_PREFIX: "  ", VITE_AGROSTAR_AFFILIATE_PREFIX: " ag-01 " }),
    { amazonTag: "ayvam-21", flipkartAffid: undefined, bighaatPrefix: undefined, agrostarPrefix: "ag-01" },
  );
  assert.deepEqual(readAffiliateEnv({}), { amazonTag: undefined, flipkartAffid: undefined, bighaatPrefix: undefined, agrostarPrefix: undefined });
});

test("3-tier buying architecture configs", () => {
  assert.deepEqual(GOVT_FERTILIZER_PORTALS.map((p) => p.url), [
    "https://fsas.agriwelfare.gov.in/",
    "https://urvarak.nic.in/",
    "https://play.google.com/store/search?q=Framework+for+Fertilizer+Sale&c=apps",
    "https://tnagriculture.in/people_app/fertilizer/ffs/en/20/2020",
  ]);
  assert.equal(govtPortalUrl("ffs-booking"), "https://fsas.agriwelfare.gov.in/");
  assert.deepEqual(OFFICIAL_COMPANY_STORES.map((s) => s.url), [
    "https://www.iffcobazar.in/",
    "https://www.kribhco.net/",
    "https://www.coromandel.biz/",
    "https://www.mahadhan.co.in/",
    "https://www.yara.in/",
    "https://nurture.farm/",
  ]);
  assert.deepEqual(AFFILIATE_MARKETPLACES.map((m) => m.baseUrl), [
    "https://www.bighaat.com/",
    "https://www.agrostar.in/",
    "https://www.amazon.in/",
    "https://www.flipkart.com/",
  ]);
  assert.equal(buildAgroStarUrl("Neem Cake 25 kg"), "https://www.agrostar.in/search?q=Neem%20Cake%2025%20kg");
  assert.equal(buildAgroStarUrl("Neem Cake 25 kg", { agrostarPrefix: "ag-01" }),
    "https://www.agrostar.in/search?q=Neem%20Cake%2025%20kg&affid=ag-01");
  const links = buildMarketplaceLinks("Neem Cake 25 kg", {});
  assert.ok(links.agrostar.startsWith("https://www.agrostar.in/search"));
  const companions = getCompanionInputs(fallbackCatalog());
  assert.equal(companions.length, 3);
  assert.ok(companions.every((p) => classifyProduct(p) === "online"));
});

test("subsidized FCO vs online-buyable classification", () => {
  const byId = Object.fromEntries(fallbackCatalog().map((p) => [p.id, p]));
  for (const id of ["urea-46n-50kg", "dap-18-46-0-50kg", "mop-0-0-60-50kg", "npk-20-20-0-13-50kg", "npk-10-26-26-50kg", "gypsum-50kg"]) {
    assert.equal(classifyProduct(byId[id]), "subsidized", id);
    assert.ok(isSubsidizedFco(byId[id])); assert.ok(!isOnlineBuyable(byId[id]));
  }
  for (const id of ["vermicompost-50kg", "neem-cake-25kg", "zinc-sulphate-10kg", "micronutrient-mix-5kg", "neem-oil-1l", "trichoderma-1kg", "bio-fertilizer-azotobacter-1kg", "knapsack-sprayer-16l", "hand-weeder-tool"]) {
    assert.equal(classifyProduct(byId[id]), "online", id);
    assert.ok(isOnlineBuyable(byId[id]));
  }
  assert.equal(classifyProduct({ id: "x", name: "Urea Gold", category: "Fertilizers" }), "subsidized");
  assert.equal(classifyProduct({ id: "y", name: "Neem Cake", category: "Organic" }), "online");
});

test("catalog operators: query, supplemental merge, fallback coverage", () => {
  assert.equal(marketplaceQueryFor({ name: "Neem  Cake", packSize: " 25 kg bag " }), "Neem Cake 25 kg bag");
  const merged = mergeSupplementalCatalog(fallbackCatalog().slice(0, 2));
  assert.equal(merged.length, 5);
  assert.ok(merged.some((p) => p.id === "knapsack-sprayer-16l"));
  assert.equal(mergeSupplementalCatalog(fallbackCatalog()).length, fallbackCatalog().length);
});

test("Mandi Shopping List helpers", () => {
  let list = upsertMandiListLine([], { productId: "urea-46n-50kg", quantity: 2, recommendedDosage: "46 kg/ha" });
  list = upsertMandiListLine(list, { productId: "urea-46n-50kg", quantity: 3 });
  assert.equal(list.length, 1); assert.equal(list[0].quantity, 3);
  const text = buildMandiListText(
    [{ productId: "urea-46n-50kg", quantity: 3, name: "Urea (46% N)", packSize: "50 kg bag", recommendedDosage: "46 kg/ha" }],
    "My Mandi Shopping List / Soil Dosage Slip",
  );
  assert.ok(text.includes("Urea (46% N) (50 kg bag) × 3"));
  assert.ok(text.includes("46 kg/ha"));
  assert.equal(buildMandiListText([], "Header"), "Header");
});

test("shared Mandi slip parsing, custom-line keys and storage round-trip", () => {
  const parsed = parseMandiListLines([
    { productId: "custom:tricyclazole-75-wp", quantity: 2.6, customName: " Tricyclazole 75 WP ", customPackSize: "100 g", source: "diagnosis", diagnosis: "Rice blast", crop: "rice", requiresReview: true },
    { customName: "Calendar Input", quantity: 0, source: "calendar" },
    { productId: "urea-46n-50kg", quantity: 500, source: "unknown" },
    { productId: "", quantity: 1 },
    null,
    "not-a-line",
  ]);
  assert.equal(parsed.length, 3);
  assert.equal(parsed[0].quantity, 3);
  assert.equal(parsed[0].customName, "Tricyclazole 75 WP");
  assert.equal(parsed[0].source, "diagnosis");
  assert.equal(parsed[1].productId, "custom:calendar input");
  assert.equal(parsed[1].quantity, 1);
  assert.equal(parsed[1].source, "calendar");
  assert.equal(parsed[2].quantity, 100);
  assert.equal(parsed[2].source, "catalog");
  assert.equal(
    mandiLineKey({ productId: "custom:ignored-id", customName: " Tricyclazole 75 WP " }),
    mandiLineKey({ productId: "other-id", customName: "tricyclazole 75 wp" }),
  );

  const storage = new Map();
  const fakeStorage = {
    getItem: (key) => storage.get(key) ?? null,
    setItem: (key, value) => storage.set(key, value),
  };
  let event = null;
  const first = addToSharedMandiSlip(parsed[0], fakeStorage, (nextEvent) => { event = nextEvent; return true; });
  assert.equal(first.length, 1);
  assert.ok(storage.has(MANDI_SLIP_STORAGE_KEY));
  assert.equal(event?.type, "ayvam-mandi-slip-updated");
  const second = addToSharedMandiSlip({ ...parsed[0], quantity: 5 }, fakeStorage, () => true);
  assert.equal(second.length, 1);
  assert.equal(second[0].quantity, 5);
  assert.deepEqual(readSharedMandiSlip(fakeStorage), second);

  writeSharedMandiSlip([{ ...parsed[1], quantity: 4 }], fakeStorage, () => true);
  assert.equal(readSharedMandiSlip(fakeStorage)[0].customName, "Calendar Input");
});

test("diagnosis treatment matching returns detailed 2-3 options and retailer links", () => {
  const blast = getRecommendedTreatmentsForDiagnosis("Rice blast caused by Magnaporthe", "rice");
  assert.ok(blast.detailed.length >= 2 && blast.detailed.length <= 3);
  assert.deepEqual(blast.treatments, blast.detailed.map((treatment) => treatment.label));
  assert.ok(blast.detailed.some((treatment) => treatment.kind === "chemical" && treatment.name === "Tricyclazole 75 WP"));
  assert.ok(blast.detailed.some((treatment) => treatment.kind === "organic" && treatment.name === "Trichoderma Bio-fungicide"));
  assert.ok(blast.detailed.every((treatment) => treatment.label && treatment.dosage && treatment.productId && treatment.searchQuery));

  const deficiency = getRecommendedTreatmentsForDiagnosis("Nitrogen deficiency with uniform yellowing in maize", "maize");
  assert.ok(deficiency.detailed.length >= 2);
  assert.ok(deficiency.detailed.some((treatment) => treatment.kind === "nutrient" && treatment.productId === "urea-46n-50kg"));

  const unknown = getRecommendedTreatmentsForDiagnosis("unrecognized leaf pattern", "banana");
  assert.equal(unknown.detailed.length, 2);
  assert.ok(unknown.detailed.every((treatment) => treatment.kind === "organic"));

  const treatment = blast.detailed[0];
  const links = buildRetailerSearchLinks(treatment.searchQuery, TAGS);
  assert.ok(links.bighaat.includes("Tricyclazole%2075%20WP%20fungicide"));
  assert.ok(links.agrostar.includes("ag-01") === false);
  assert.ok(links.amazon.includes("tag=ayvam-21"));
  assert.ok(links.flipkart.includes("affid=ayvamfk"));
  assert.ok(links.iffcoBazar.startsWith("https://www.iffcobazar.in/search?q="));
  assert.ok(links.gromor.startsWith("https://www.coromandel.biz/search?q="));

  const line = treatmentToMandiLine(treatment, "Rice blast", "rice", 2);
  assert.equal(line.productId, treatment.productId);
  assert.equal(line.quantity, 2);
  assert.equal(line.source, "diagnosis");
  assert.equal(line.diagnosis, "Rice blast");
  assert.equal(line.crop, "rice");
  assert.equal(line.requiresReview, true);
  if (treatment.productId.startsWith("custom:")) {
    assert.equal(line.customName, treatment.name);
    assert.equal(line.customPackSize, "As per label pack");
  }
});

test("dealer waitlist href: WhatsApp preferred, mailto fallback", () => {
  const wa = buildDealerWaitlistHref({ whatsapp: "+91 98765 43210" }, "Subject", "Body");
  assert.ok(wa.startsWith("https://wa.me/919876543210?text="));
  const mail = buildDealerWaitlistHref({}, "Subject", "Body");
  assert.ok(mail.startsWith("mailto:partners@ayvam.ai?subject=Subject"));
  const custom = buildDealerWaitlistHref({ email: "dealers@ayvam.ai" }, "S", "B");
  assert.ok(custom.startsWith("mailto:dealers@ayvam.ai"));

test("4-language UI strings: keys present, localized, exact disclosure", () => {
  for (const [code, lang] of [["te", "te"], ["hi", "hi"], ["ta", "ta"], ["xx", "en"], [undefined, "en"]]) {
    assert.equal(getAgriStoreLanguage(code), lang);
  }
  const keyChecks = [
    "title", "disclosure", "buyOnAmazon", "buyOnFlipkart", "buyOnBighaat",
    "fcoBadge", "listTitle", "addToListLabel", "notifyLabel", "dealerLinkLabel",
  ];
  const en = getAgriStoreUiStrings("en");
  for (const l of ["en", "te", "hi", "ta"]) {
    const s = getAgriStoreUiStrings(l);
    for (const key of keyChecks) assert.ok(s[key], `${l}.${key}`);
    assert.ok(s.shoppingListLabel(2).includes("2"));
    assert.ok(s.soilHintReady("Farm A", "Rice").includes("Farm A"));
    assert.ok(s.disclosure.includes("e-PoS"));
    assert.ok(s.fcoBadge.includes("e-PoS"));
  }
  assert.equal(en.disclosure,
    "AYVAM AI compares standard input options. Purchasing through Amazon, Flipkart, or BigHaat links supports AYVAM AI via a small partner commission at zero extra cost to you. Subsidized Urea/DAP/MOP must be purchased at authorized local e-PoS outlets.");
  assert.equal(en.fcoBadge,
    "Subsidized FCO Fertilizer — Available at Local Govt / PACS / Mandal Dealer (Aadhaar e-PoS Required)");
  for (const l of ["te", "hi", "ta"]) {
    assert.notEqual(getAgriStoreUiStrings(l).title, en.title, l);
    assert.notEqual(getAgriStoreUiStrings(l).disclosure, en.disclosure, l);
    assert.notEqual(getAgriStoreUiStrings(l).fcoBadge, en.fcoBadge, l);
  }
});

});
