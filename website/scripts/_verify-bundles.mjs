import { readFileSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const file = resolve(here, "..", "src", "i18n", "generatedLocales.ts");

function loadBundlesWithRetry(attempts = 12) {
  let lastError;
  for (let i = 0; i < attempts; i++) {
    try {
      const text = readFileSync(file, "utf8");
      const start = text.indexOf("{\n");
      const end = text.lastIndexOf("\n};");
      // end points at the "\n" before the root "}"; +2 includes that "}".
      return JSON.parse(text.slice(start, end + 2));
    } catch (e) {
      lastError = e;
      // Generator checkpoint-writes the file after each language; a read
      // mid-write sees truncated content. Wait briefly and retry.
      const until = Date.now() + 2500;
      while (Date.now() < until) {
        /* busy-wait ~2.5s */
      }
    }
  }
  throw lastError;
}
const bundles = loadBundlesWithRetry();

const EXPECTED = [
  "as", "bn", "brx", "doi", "gu", "kn", "ks", "kok", "mai", "ml",
  "mni", "mr", "ne", "or", "pa", "sa", "sat", "sd", "ur",
];

function countStrings(node) {
  if (typeof node === "string") return node.trim() ? 1 : 0;
  if (Array.isArray(node)) return node.reduce((s, v) => s + countStrings(v), 0);
  if (node && typeof node === "object")
    return Object.values(node).reduce((s, v) => s + countStrings(v), 0);
  return 0;
}

const codes = Object.keys(bundles).sort();
console.log(`bundles present (${codes.length}): ${codes.join(",")}`);
console.log(`missing: ${EXPECTED.filter((c) => !codes.includes(c)).join(",") || "(none)"}`);

for (const code of EXPECTED) {
  const b = bundles[code];
  if (!b) {
    console.log(`${code}: ABSENT`);
    continue;
  }
  const cd = b.cropDicts || {};
  const dictShapes = ["names", "soils", "seasons", "waterClasses", "diseases", "pests", "categories"]
    .map((s) => `${s}=${Array.isArray(cd[s]) ? "ARRAY" : typeof cd[s] === "object" && cd[s] ? Object.keys(cd[s]).length : "MISSING"}`)
    .join(" ");
  console.log(
    `${code}: strings=${countStrings(b)} app.dashboard=${JSON.stringify(b.app?.dashboard)} ` +
      `cropAiAdvice=${b.cropAiAdvice ? Object.keys(b.cropAiAdvice).length + " keys" : "MISSING"} ` +
      `whatsapp=${b.whatsapp ? Object.keys(b.whatsapp).join("/") : "MISSING"} ` +
      `cropDicts[${dictShapes}]`
  );
}
console.log(`\nkn crop name sample: ${JSON.stringify(bundles.kn?.cropDicts?.names?.Cotton)}`);
console.log(`kn whatsapp weatherRain: ${JSON.stringify(bundles.kn?.whatsapp?.weatherRain)?.slice(0, 120)}`);
console.log(`as app.dashboard: ${JSON.stringify(bundles.as?.app?.dashboard)}`);
