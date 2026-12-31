// Runs after `vite build`: writes the service worker that makes the app open offline.
import { generateSW } from "workbox-build";

const dir = ".cloudflare/output/v1/workers/default/assets";

const { count, size, warnings } = await generateSW({
  cleanupOutdatedCaches: true,
  clientsClaim: true,
  // Hashed file names never change content, so they need no extra revision.
  dontCacheBustURLsMatching: /^assets\//,
  globDirectory: dir,
  // Latin only; other scripts still load on demand when online.
  globIgnores: [
    "**/{inter,archivo}-{cyrillic,greek,vietnamese,extra}*",
    // Only for people who scan a receipt. Kept after the first scan, see below.
    "assets/{ocr.worker,ort-wasm}*",
    // The browser keeps it with the service worker.
    "push.js",
  ],
  globPatterns: ["**/*.{html,js,css,woff2,png,svg,wasm,webmanifest}"],
  importScripts: ["/push.js"],
  inlineWorkboxRuntime: true,
  navigateFallback: "/index.html",
  navigateFallbackDenylist: [/^\/api\//, /^\/_serverFn\//],
  runtimeCaching: [
    {
      handler: "CacheFirst",
      options: { cacheName: "receipt-reader" },
      urlPattern: /\/(ocr\/|assets\/(ocr\.worker|ort-wasm))/,
    },
  ],
  sourcemap: false,
  swDest: `${dir}/sw.js`,
});
if (warnings.length > 0 || count === 0) {
  throw new Error(`Service worker build: ${warnings.join("\n") || "no files found"}`);
}
console.log(`Service worker: ${count} files, ${(size / 1024).toFixed(0)} kB available offline`);
