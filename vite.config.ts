import path from "node:path";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

/**
 * Config unificada na Etapa 8 -- combina o vite.config.ts do
 * tcu-bap-landing (root client/, build.outDir dist/public, proxy /api
 * para o backend) com a inclusao de pdfjs-dist em optimizeDeps do
 * SIACT (necessaria pro skill-pdf). Removidos os plugins especificos
 * da plataforma Manus (vite-plugin-manus-runtime, coletor de logs de
 * debug, allowlist de hosts *.manus*.computer) -- nao fazem sentido
 * fora daquele ambiente de hospedagem, consistente com a decisao de
 * abandonar o proxy Forge na Etapa 4.
 */
export default defineConfig({
  plugins: [react(), tailwindcss()],
  root: path.resolve(import.meta.dirname, "client"),
  publicDir: path.resolve(import.meta.dirname, "client", "public"),
  resolve: {
    alias: {
      "@": path.resolve(import.meta.dirname, "client", "src"),
      "@shared": path.resolve(import.meta.dirname, "shared"),
    },
  },
  envDir: path.resolve(import.meta.dirname),
  build: {
    outDir: path.resolve(import.meta.dirname, "dist/public"),
    emptyOutDir: true,
    target: "es2022",
  },
  esbuild: {
    target: "es2022",
  },
  optimizeDeps: {
    include: ["pdfjs-dist"],
    esbuildOptions: {
      target: "es2022",
    },
  },
  server: {
    host: true,
    port: 3000,
    fs: {
      strict: true,
      deny: ["**/.*"],
    },
    // Só usado quando 'dev-vite' roda o Vite isolado do backend --
    // o fluxo padrão ('dev') já serve os dois juntos via
    // server/_core/index.ts (Vite em modo middleware).
    proxy: {
      "/api": {
        target: "http://localhost:3000",
        changeOrigin: true,
        ws: true,
      },
      "/health": {
        target: "http://localhost:3000",
        changeOrigin: true,
      },
    },
  },
});
