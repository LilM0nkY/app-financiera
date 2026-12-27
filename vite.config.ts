import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { VitePWA } from "vite-plugin-pwa";
const base = process.env.PAGES_BASE || "/app-financiera/";
export default defineConfig({
  base,
  build: {
    rollupOptions: {
      output: { manualChunks: { database: ["dexie", "dexie-react-hooks"] } },
    },
  },
  plugins: [
    react(),
    VitePWA({
      registerType: "autoUpdate",
      injectRegister: null,
      manifest: {
        name: "Mi saldo",
        short_name: "Mi saldo",
        lang: "es-CL",
        start_url: base,
        scope: base,
        display: "standalone",
        background_color: "#0E0E10",
        theme_color: "#0E0E10",
        icons: [192, 512].map((n) => ({
          src: "icon-" + n + ".png",
          sizes: n + "x" + n,
          type: "image/png",
          purpose: "any maskable",
        })),
      },
      workbox: {
        globPatterns: ["**/*.{js,css,html,woff2,png,svg,webmanifest}"],
        navigateFallback: base + "index.html",
      },
    }),
  ],
});
