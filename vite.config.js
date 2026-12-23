
import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";
export default defineConfig(({ mode }) => {
  const target = loadEnv(mode, ".").VITE_KANJI_PROXY
  return {
    plugins: [react()],
    server: {
      proxy: target ? { "^/api/kanji": { target, changeOrigin: true } } : undefined,
      host: "0.0.0.0",
      port: 8080,
      strictPort: true,
      hmr: { overlay: true },
    },
  }
});
