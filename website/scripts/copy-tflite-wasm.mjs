import { copyFile, mkdir, readdir } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const scriptDir = path.dirname(fileURLToPath(import.meta.url));
const websiteDir = path.resolve(scriptDir, "..");
const sourceDir = path.join(
  websiteDir,
  "node_modules",
  "@litertjs",
  "core",
  "wasm"
);
const destinationDir = path.join(websiteDir, "public", "litert-wasm");

await mkdir(destinationDir, { recursive: true });
const files = await readdir(sourceDir);
const requiredWasmFiles = [
  "litert_wasm_internal.js",
  "litert_wasm_internal.wasm",
  "litert_wasm_compat_internal.js",
  "litert_wasm_compat_internal.wasm",
];
const wasmFiles = files.filter((file) => requiredWasmFiles.includes(file));
const missingWasmFiles = requiredWasmFiles.filter(
  (file) => !files.includes(file)
);
if (missingWasmFiles.length > 0) {
  throw new Error(
    `Missing LiteRT WASM runtime assets in ${sourceDir}: ${missingWasmFiles.join(", ")}`
  );
}
if (wasmFiles.length === 0) {
  throw new Error(`LiteRT WASM runtime assets not found in ${sourceDir}`);
}

for (const file of wasmFiles) {
  await copyFile(path.join(sourceDir, file), path.join(destinationDir, file));
}
console.log(`Copied ${wasmFiles.length} LiteRT WASM runtime assets.`);
