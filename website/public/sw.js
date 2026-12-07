const CACHE_NAME = "ayvam-offline-diagnosis-v3";
const MODEL_ASSETS = [
  "/models/manifest.json",
  "/models/rice_class_names.json",
  "/models/cotton_class_names.json",
  "/models/chilli_class_names.json",
  "/models/rice_mobilenetv2_dynamic-range.tflite",
  "/models/cotton_mobilenetv2_dynamic-range.tflite",
  "/models/chilli_mobilenetv2_dynamic-range.tflite",
  "/litert-wasm/litert_wasm_internal.js",
  "/litert-wasm/litert_wasm_internal.wasm",
  "/litert-wasm/litert_wasm_compat_internal.js",
  "/litert-wasm/litert_wasm_compat_internal.wasm",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) => cache.addAll(MODEL_ASSETS))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => key.startsWith("ayvam-offline-diagnosis-") && key !== CACHE_NAME)
            .map((key) => caches.delete(key))
        )
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  const url = new URL(request.url);
  if (
    request.method !== "GET" ||
    url.origin !== self.location.origin ||
    !(
      url.pathname.startsWith("/models/") ||
      url.pathname.startsWith("/litert-wasm/")
    )
  ) {
    return;
  }
  event.respondWith(
    caches.match(request).then(
      (cached) =>
        cached ||
        fetch(request).then((response) => {
          if (response.ok) {
            const copy = response.clone();
            void caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
          }
          return response;
        })
    )
  );
});
