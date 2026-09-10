import path from 'path';
import { fileURLToPath } from 'url';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export default defineConfig(({ mode }) => {
    return {
      server: {
        port: 3000,
        host: '0.0.0.0',
      },
      plugins: [react(), tailwindcss()],
      build: {
        target: 'es2022'
      },
      esbuild: {
        target: 'es2022'
      },
      optimizeDeps: {
        include: ['pdfjs-dist'],
        esbuildOptions: {
          target: 'es2022',
        }
      },
      // GEMINI_API_KEY deliberadamente NAO entra aqui -- Etapa 4 da
      // unificacao moveu toda chamada ao Gemini pro servidor
      // (server/routers/analysis.ts, server/routers/quesitos.ts).
      // Expor a chave no bundle do cliente via `define` era o achado de
      // seguranca original deste repo (ver Diario de Bordo); qualquer
      // codigo em client/src/_legacy-siact/ que ainda espere
      // process.env.API_KEY/GEMINI_API_KEY do bundle esta desconectado
      // do roteamento (client/src/App.tsx) e sera reconciliado na
      // Etapa 5, chamando os routers tRPC acima em vez do Gemini direto.
      define: {
        'process.env.NODE_ENV': JSON.stringify(mode),
      },
      resolve: {
        alias: {
          '@': path.resolve(__dirname, '.'),
        }
      }
    };
});
