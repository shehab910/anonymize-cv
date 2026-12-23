import { readFileSync } from "node:fs"
import { resolve } from "node:path"
import tailwindcss from "@tailwindcss/vite"
import { tanstackRouter } from "@tanstack/router-plugin/vite"
import react from "@vitejs/plugin-react"
import { defineConfig } from "vite"

interface VercelConfig {
  headers: { source: string; headers: { key: string; value: string }[] }[]
}

/** The headers vercel.json sets on every route (CSP etc.), so `vite preview` mirrors production. */
function productionHeaders(): Record<string, string> {
  const config = JSON.parse(readFileSync(resolve(import.meta.dirname, "vercel.json"), "utf8")) as VercelConfig
  const global = config.headers.filter((rule) => rule.source === "/(.*)").flatMap((rule) => rule.headers)
  return Object.fromEntries(global.map(({ key, value }) => [key, value]))
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [tanstackRouter({ target: "react", autoCodeSplitting: true }), react(), tailwindcss()],
  resolve: {
    alias: {
      "@": resolve(import.meta.dirname, "./src"),
    },
  },
  // MuPDF ships its own WASM loader that uses top-level await and import.meta.url.
  optimizeDeps: { exclude: ["mupdf"] },
  worker: { format: "es" },
  build: { target: "es2022" },
  preview: { headers: productionHeaders() },
})
