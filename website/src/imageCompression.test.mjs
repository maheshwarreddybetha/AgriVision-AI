import assert from "node:assert/strict";
import { test } from "node:test";
import {
  LEAF_IMAGE_JPEG_QUALITY,
  LEAF_IMAGE_MAX_DIMENSION,
  MAX_SELECTABLE_IMAGE_BYTES,
  computeCompressedSize,
  shouldCompressImage,
} from "./imageCompression.ts";

test("mobile camera photos are downscaled to fit inside 1024px, aspect preserved", () => {
  // Typical 12 MP phone photo.
  const landscape = computeCompressedSize(4000, 3000);
  assert.equal(landscape.scaled, true);
  assert.equal(landscape.width, 1024);
  assert.equal(landscape.height, 768);

  const portrait = computeCompressedSize(3000, 4000);
  assert.equal(portrait.scaled, true);
  assert.equal(portrait.width, 768);
  assert.equal(portrait.height, 1024);

  // Exactly at the ceiling: untouched.
  const atCeiling = computeCompressedSize(1024, 1024);
  assert.deepEqual(atCeiling, { width: 1024, height: 1024, scaled: false });

  // Small screenshots/photos pass through unchanged (never upscale).
  const small = computeCompressedSize(640, 480);
  assert.deepEqual(small, { width: 640, height: 480, scaled: false });
});

test("compression constants match the upload contract (1024px, JPEG 0.8)", () => {
  assert.equal(LEAF_IMAGE_MAX_DIMENSION, 1024);
  assert.equal(LEAF_IMAGE_JPEG_QUALITY, 0.8);
  assert.equal(MAX_SELECTABLE_IMAGE_BYTES, 25 * 1024 * 1024);
});

test("degenerate dimensions never produce invalid sizes", () => {
  assert.deepEqual(computeCompressedSize(0, 0), {
    width: 0,
    height: 0,
    scaled: false,
  });
  const nan = computeCompressedSize(Number.NaN, 100);
  assert.equal(nan.scaled, false);
  assert.equal(nan.width, 0);

  // Extreme aspect ratios still yield >= 1px on the short side.
  const strip = computeCompressedSize(10000, 10);
  assert.equal(strip.width, 1024);
  assert.ok(strip.height >= 1);
});

test("custom ceilings and shouldCompressImage agree with the sizer", () => {
  const custom = computeCompressedSize(2000, 1000, 500);
  assert.deepEqual(custom, { width: 500, height: 250, scaled: true });

  assert.equal(shouldCompressImage(4000, 3000), true);
  assert.equal(shouldCompressImage(800, 600), false);
});
