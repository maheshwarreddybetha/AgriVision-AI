import assert from "node:assert/strict";
import { test } from "node:test";
import {
  buildCommunityQuery,
  COMMUNITY_CROPS,
  computeResizeDimensions,
  filterCommunityPosts,
  formatLocation,
  normalizeCrop,
  parseCommunityPosts,
} from "./communityForum.ts";
import { getCommunityUiStrings, getCropLabel } from "./communityForumUiText.ts";

test("normalizeCrop maps aliases and defaults to other", () => {
  assert.equal(normalizeCrop("Rice"), "rice");
  assert.equal(normalizeCrop("chili"), "chilli");
  assert.equal(normalizeCrop("paddy"), "rice");
  assert.equal(normalizeCrop("corn"), "maize");
  assert.equal(normalizeCrop("peanut"), "groundnut");
  assert.equal(normalizeCrop("arhar"), "tur");
  assert.equal(normalizeCrop("tuvar"), "tur");
  assert.equal(normalizeCrop("red gram"), "tur");
  assert.equal(normalizeCrop("sugar cane"), "sugarcane");
  assert.equal(normalizeCrop("wheat"), "wheat");
  assert.equal(normalizeCrop("banana"), "banana");
  assert.equal(normalizeCrop(undefined), "other");
  assert.equal(normalizeCrop("quinoa"), "other");
  assert.equal(COMMUNITY_CROPS.length, 13);
  assert.ok(COMMUNITY_CROPS.includes("other"));
});

test("parseCommunityPosts drops invalid rows, sorts newest first", () => {
  const posts = parseCommunityPosts([
    { id: "1", title: "A", description: "d1", crop: "rice", createdAt: "2026-01-01T00:00:00Z" },
    { id: "2", title: "B", description: "d2", crop: "chili", createdAt: "2026-01-03T00:00:00Z" },
    { title: "no id", description: "x" },
    null,
  ]);
  assert.equal(posts.length, 2);
  assert.equal(posts[0].id, "2");
  assert.equal(posts[0].crop, "chilli");
  assert.equal(posts[0].upvotes, 0);
});

test("filterCommunityPosts supports crop, search, solved", () => {
  const posts = parseCommunityPosts([
    { id: "1", title: "Yellow leaves", description: "paddy", authorName: "Ravi", crop: "rice", isSolved: false },
    { id: "2", title: "Boll drop", description: "cotton", authorName: "Sita", crop: "cotton", isSolved: true },
  ]);
  assert.equal(filterCommunityPosts(posts, { crop: "rice" }).length, 1);
  assert.equal(filterCommunityPosts(posts, { search: "yellow" }).length, 1);
  assert.equal(filterCommunityPosts(posts, { solved: "true" }).length, 1);
  assert.equal(filterCommunityPosts(posts, { solved: "false" }).length, 1);
  assert.equal(filterCommunityPosts(posts, {}).length, 2);
});

test("buildCommunityQuery omits empties", () => {
  assert.equal(buildCommunityQuery({}), "");
  assert.equal(buildCommunityQuery({ crop: "all" }), "");
  assert.match(buildCommunityQuery({ crop: "rice", solved: "true" }), /crop=rice/);
  assert.match(buildCommunityQuery({ search: "a b" }), /search=a\+b/);
});

test("computeResizeDimensions caps longest edge at 800", () => {
  assert.deepEqual(computeResizeDimensions(1600, 800), { width: 800, height: 400 });
  assert.deepEqual(computeResizeDimensions(400, 300), { width: 400, height: 300 });
  assert.deepEqual(computeResizeDimensions(0, 0), { width: 0, height: 0 });
});

test("formatLocation joins non-empty parts", () => {
  assert.equal(formatLocation({ state: "TS", district: "W", mandal: "M" }), "TS, W, M");
  assert.equal(formatLocation(undefined), "");
});

test("i18n: all four languages present, fallback to en", () => {
  for (const lang of ["en", "te", "hi", "ta"]) {
    const s = getCommunityUiStrings(lang);
    assert.ok(s.title.length > 0, lang);
    assert.ok(s.postReplyLabel.length > 0, lang);
    assert.equal(getCropLabel(s, "rice"), s.riceLabel);
    assert.equal(getCropLabel(s, "cotton"), s.cottonLabel);
    assert.equal(getCropLabel(s, "chilli"), s.chilliLabel);
    assert.equal(getCropLabel(s, "other"), s.otherLabel);
    assert.ok(getCropLabel(s, "maize").length > 0, `${lang}/maize`);
    assert.ok(getCropLabel(s, "tur").length > 0, `${lang}/tur`);
    assert.ok(getCropLabel(s, "banana").length > 0, `${lang}/banana`);
  }
  assert.equal(getCommunityUiStrings("fr").title, getCommunityUiStrings("en").title);
  assert.notEqual(getCommunityUiStrings("te").title, getCommunityUiStrings("en").title);
  assert.equal(getCropLabel(getCommunityUiStrings("en"), "maize"), "Maize");
  assert.equal(getCropLabel(getCommunityUiStrings("en"), "tur"), "Tur (Red Gram)");
  assert.equal(getCropLabel(getCommunityUiStrings("en"), "banana"), "Banana");
  assert.equal(getCropLabel(getCommunityUiStrings("en"), "quinoa"), "Other");
});
