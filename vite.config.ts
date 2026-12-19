import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';
import { readFileSync } from 'node:fs';

/**
 * Versão do ícone (icon.config.json). Ela entra no nome dos arquivos para que o
 * manifest mude a cada novo desenho: é isso que faz o Android atualizar o ícone
 * do app já instalado.
 */
const ICON = JSON.parse(readFileSync('icon.config.json', 'utf8')).version as string;

export default defineConfig({
  plugins: [
    react(),
    {
      name: 'icon-version',
      // 'pre': substitui antes do Vite ler os links do HTML como URLs
      transformIndexHtml: { order: 'pre', handler: (html) => html.replaceAll('%ICON_VERSION%', ICON) },
    },
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: [`icon-${ICON}.svg`],
      // as fontes (woff2) também ficam guardadas para o jogo abrir offline
      workbox: { globPatterns: ['**/*.{js,wasm,css,html,woff2}'] },
      manifest: {
        name: 'Bate!',
        short_name: 'Bate!',
        description: 'Jogo de ritmo e reflexo: Bate! Gira! Puxa!',
        lang: 'pt-BR',
        display: 'fullscreen',
        orientation: 'any',
        background_color: '#1b1033',
        theme_color: '#1b1033',
        icons: [
          { src: `icon-${ICON}-192.png`, sizes: '192x192', type: 'image/png' },
          { src: `icon-${ICON}-512.png`, sizes: '512x512', type: 'image/png' },
          { src: `icon-${ICON}-512-maskable.png`, sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
    }),
  ],
  test: { environment: 'node' },
});
