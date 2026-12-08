import assert from "node:assert/strict";
import test from "node:test";
import { isValidUsername, parseLocationHierarchy } from "./authValidation.ts";
import { createAuthSessionStorage, AUTH_SESSION_KEY } from "./authStorage.ts";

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
