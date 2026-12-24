import { buildSync } from "esbuild";

import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";
import pkg from "./package.json";
export default defineConfig(({ mode }) => {
  const target = loadEnv(mode, ".").VITE_KANJI_PROXY
  return {
    plugins: [react(), {
      name: "pre-render-theme",
      transformIndexHtml(html) {
        // Run the shared calendar and migration before application modules.
        const script = buildSync({
          entryPoints: ["src/bootstrap.js"], bundle: true, write: false, format: "iife",
        }).outputFiles[0].text
        return html.replace('<script id="legacy-storage-migration">', tag => tag + script)
      },
    }],
    define: {
      "import.meta.env.APP_VERSION": JSON.stringify(pkg.version),
      "import.meta.env.BUILD_TIME": JSON.stringify(new Date().toISOString()),
    },
    server: {
      proxy: target ? { "^/api/kanji": { target, changeOrigin: true } } : undefined,
      host: "0.0.0.0",
      port: 8080,
      strictPort: true,
      hmr: { overlay: true },
    },
  }
});
