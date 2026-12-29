/// <reference types="vitest" />
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  base: process.env.BASE_PATH ?? '/',
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      injectRegister: false, // Anmeldung und Neuladen: src/ui/update.ts
      includeAssets: ['apple-touch-icon.png'],
      manifest: {
        name: 'Mein Alltag',
        short_name: 'Alltag',
        lang: 'de',
        display: 'standalone',
        start_url: '.',
        theme_color: '#FAFAFE',
        background_color: '#FAFAFE',
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any maskable' },
        ],
      },
      // Nur die App-Dateien cachen; Daten kommen aus dem Store-Zwischenspeicher.
      workbox: { skipWaiting: true, clientsClaim: true, globPatterns: ['**/*.{js,css,html,png,svg,woff2}'], navigateFallback: 'index.html' },
    }),
  ],
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: ['tests/setup.ts'],
  },
});
