import { defineConfig, type Plugin } from "vite";

import { tanstackStart } from "@tanstack/react-start/plugin/vite";

import viteReact, { reactCompilerPreset } from "@vitejs/plugin-react";
import babel from "@rolldown/plugin-babel";
import tailwindcss from "@tailwindcss/vite";
import { cloudflare } from "@cloudflare/vite-plugin";

// `bun run preview` shares this address and leaves its service worker in the browser, which would keep
// serving the old build here. The browser asks for /sw.js on each visit, so answer with one that removes itself.
const removeServiceWorker: Plugin = {
  name: "remove-service-worker",
  configureServer(server) {
    server.middlewares.use("/sw.js", (_req, res) => {
      res.setHeader("Content-Type", "text/javascript");
      res.end(`
        addEventListener("install", () => skipWaiting());
        addEventListener("activate", (event) => event.waitUntil((async () => {
          for (const key of await caches.keys()) await caches.delete(key);
          await registration.unregister();
          for (const client of await clients.matchAll({ type: "window" })) client.navigate(client.url);
        })()));
      `);
    });
  },
};

const config = defineConfig({
  // Start signals "render only the shell" through a Node env var that workerd can't see. Without this
  // the home page is baked into index.html, and every other URL fails to hydrate.
  define: { "process.env.TSS_SHELL": JSON.stringify("true") },
  build: {
    // React, the router and Zod are all needed at startup, so splitting them would save nothing.
    chunkSizeWarningLimit: 600,
    // The import cycle it reports is inside TanStack Start's own packages.
    rolldownOptions: { checks: { ineffectiveChunkOptimization: false } },
  },
  resolve: {
    // The default build is twice the size, for graphics cards, and too big for Cloudflare's free plan.
    alias: [{ find: /^onnxruntime-web$/, replacement: "onnxruntime-web/wasm" }],
    tsconfigPaths: true,
  },
  worker: { format: "es" },
  plugins: [
    removeServiceWorker,
    // Cloud AI has no local version. Without this, `bun run dev` would need a Cloudflare login.
    cloudflare({
      remoteBindings: process.env.CLOUD_AI === "1",
      viteEnvironment: { name: "ssr" },
    }),
    tailwindcss(),
    tanstackStart({
      spa: { enabled: true, prerender: { outputPath: "/index.html" } },
    }),
    viteReact(),
    babel({ presets: [reactCompilerPreset()] }),
  ],
});

export default config;
