import { readFileSync } from 'node:fs';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

interface HeaderRule {
  source: string;
  headers: { key: string; value: string }[];
}

/** `npm run preview` answers with the production headers, so a CSP problem shows up before release. */
function productionHeaders(): Record<string, string> {
  const { headers } = JSON.parse(readFileSync('./vercel.json', 'utf8')) as { headers: HeaderRule[] };
  const everywhere = headers.find((rule) => rule.source === '/(.*)')?.headers ?? [];
  return Object.fromEntries(
    everywhere
      .filter(({ key }) => key !== 'Strict-Transport-Security')
      .map(({ key, value }) => [key, value.replace('; upgrade-insecure-requests', '')])
  );
}

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: { port: 5173, host: true },
  preview: { port: 4173, headers: productionHeaders() },
  build: {
    target: 'es2022',
    sourcemap: false,
    assetsInlineLimit: 0,
    rollupOptions: {
      output: {
        manualChunks: { react: ['react', 'react-dom', 'react-dom/client'], motion: ['motion/react', 'motion/react-m'] },
      },
    },
  },
});
