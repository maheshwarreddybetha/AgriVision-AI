const assert = require("node:assert/strict");
const { test } = require("node:test");
const {
  normalizeUsername,
  validUsername,
  parseFarmerLocation,
} = require("./authValidation");

test("username validation normalizes case and limits characters and length", () => {
  assert.equal(normalizeUsername(" Farmer_1 "), "farmer_1");
  assert.equal(validUsername("farmer_1"), true);
  assert.equal(validUsername("ab"), false);
  assert.equal(validUsername("farmer-name"), false);
  assert.equal(validUsername("farmer".repeat(5)), false);
});

test("farmer location parser validates the country-to-village hierarchy and farm details", () => {
  const result = parseFarmerLocation({
    country: "India",
    state: "Telangana",
    district: "Warangal",
    block: "Hanamkonda",
    village: "Kazipet",
    crop: "Rice",
    landSize: 2.5,
    landUnit: "acres",
    latitude: 17.9,
    longitude: 79.6,
  });
  assert.equal(result.valid, true);
  assert.equal(result.location.village, "Kazipet");

  assert.equal(
    parseFarmerLocation({ country: "India", state: "Telangana" }).valid,
    false
  );
  assert.equal(
    parseFarmerLocation({
      country: "India",
      state: "Telangana",
      district: "Warangal",
      block: "Hanamkonda",
      village: "Kazipet",
      crop: "Rice",
      landSize: 0,
      landUnit: "acres",
    }).valid,
    false
  );
});
