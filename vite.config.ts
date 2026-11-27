import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { fileURLToPath, URL } from 'node:url';

function devRelaxedCspPlugin(): Plugin {
  const devCsp =
    "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self'; connect-src 'self' ws://localhost:* wss://localhost:*; worker-src 'self'; object-src 'none'; base-uri 'none'; form-action 'none'; frame-src 'none';";

  return {
    name: 'privacyshield-dev-relaxed-csp',
    transformIndexHtml(html, ctx) {
      // Only relax CSP when served by the Vite dev server (never in production build)
      if (!ctx.server) {
        return html;
      }
      return html.replace(
        /content="default-src 'self';[^"]*"/,
        `content="${devCsp}"`
      );
    },
  };
}

export default defineConfig({
  plugins: [react(), tailwindcss(), devRelaxedCspPlugin()],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  worker: {
    format: 'es',
  },
});
