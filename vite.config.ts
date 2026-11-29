import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';
import { loadEnv } from 'vite';
import type { Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { VitePWA } from 'vite-plugin-pwa';

// Netlify serve o app na raiz (a v1 no GitHub Pages usava /repz/; D32)
const BASE = '/';

// CSP só no build: o servidor de desenvolvimento usa scripts inline e websocket (HMR).
// O app só conversa com o projeto Supabase do Repz (D46); nenhum outro host
const SUPABASE = loadEnv('production', process.cwd(), 'VITE_').VITE_SUPABASE_URL ?? '';
const CSP = [
  "default-src 'self'",
  "script-src 'self'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "font-src 'self'",
  `connect-src 'self'${SUPABASE ? ` ${SUPABASE}` : ''}`,
  "worker-src 'self' blob:",
  "manifest-src 'self'",
  "base-uri 'self'",
  "form-action 'none'",
].join('; ');

function csp(): Plugin {
  return {
    name: 'repz-csp',
    apply: 'build',
    transformIndexHtml: (html) =>
      html.replace('<!--CSP-->', `<meta http-equiv="Content-Security-Policy" content="${CSP}" />`),
  };
}

// O jsPDF tem a URL de um script de CDN (pdfobject) para output('pdfobjectnewwindow'), que o REPZ não
// usa. Tirá-la do build garante que nenhum caminho do código aponte para fora (BRIEFING seção 11).
function jspdfSemCdn(): Plugin {
  const URL_CDN = 'https://cdnjs.cloudflare.com/ajax/libs/pdfobject/2.1.1/pdfobject.min.js';
  return {
    name: 'repz-jspdf-sem-cdn',
    transform(code, id) {
      if (!id.includes('/node_modules/jspdf/') || !code.includes(URL_CDN)) return null;
      return { code: code.replace(URL_CDN, ''), map: null };
    },
  };
}

// Dependências opcionais do jsPDF que o REPZ não usa (ver src/dados/vazio)
const VAZIO = fileURLToPath(new URL('./src/dados/vazio/index.ts', import.meta.url));

export default defineConfig({
  base: BASE,
  resolve: {
    alias: {
      html2canvas: VAZIO,
      canvg: VAZIO,
      dompurify: VAZIO,
      '@ds': fileURLToPath(new URL('./design-system/index.ts', import.meta.url)),
    },
  },
  plugins: [
    react(),
    tailwindcss(),
    csp(),
    jspdfSemCdn(),
    VitePWA({
      registerType: 'prompt',
      injectRegister: false,
      manifest: {
        name: 'REPZ · diário de treino',
        short_name: 'REPZ',
        description: 'Registre seu treino e receba sugestões de carga. Funciona offline.',
        lang: 'pt-BR',
        start_url: '.',
        scope: '.',
        display: 'standalone',
        orientation: 'portrait',
        // token bg do REPZ (design-system/tokens/tokens.json); o app tem tema único escuro
        background_color: '#050505',
        theme_color: '#050505',
        icons: [
          { src: 'icones/icone-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icones/icone-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icones/icone-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,mjs,css,html,woff2,png,svg,webmanifest}'],
        // o worker do pdf.js (M1) tem ~1,4 MB; o chunk do jsPDF (M6), ~400 KB
        maximumFileSizeToCacheInBytes: 3 * 1024 * 1024,
        navigateFallback: 'index.html',
        cleanupOutdatedCaches: true,
        // sem runtimeCaching: nada é buscado fora do precache
      },
    }),
  ],
  build: {
    target: 'es2022',
    sourcemap: false,
  },
  test: {
    include: [
      'tests/unit/**/*.test.ts',
      'tests/dados/**/*.test.ts',
      'tests/pdf/**/*.test.ts',
      // conector do Claude: ferramentas com banco falso, travas e grafo de imports da Edge Function
      'tests/agente/**/*.test.ts',
      // contra o projeto real; pulado sem .env.local (tests/rls/rls.test.ts)
      'tests/rls/**/*.test.ts',
    ],
    environment: 'node',
    coverage: {
      provider: 'v8',
      include: ['src/dominio/**/*.ts'],
      thresholds: { lines: 95 },
    },
  },
});
