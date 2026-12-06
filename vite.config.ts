/// <reference types="vitest/config" />
import { defineConfig } from 'vite';
import { svelte } from '@sveltejs/vite-plugin-svelte';
import { VitePWA } from 'vite-plugin-pwa';
import pkg from './package.json' with { type: 'json' };

// GitHub Pages serves the site from /<repo>/. Override with BASE_PATH for forks.
const base = process.env.BASE_PATH ?? '/sky-team-flight-bag/';

export default defineConfig({
  base,
  // Own port, so this project never shares Vite's default 5173 with other local
  // projects (an IPv4 and an IPv6 server can both hold 5173, and localhost then
  // opens the wrong one). strictPort fails loudly instead of drifting.
  server: { port: 5181, strictPort: true },
  preview: { port: 4181, strictPort: true },
  define: {
    __APP_VERSION__: JSON.stringify(pkg.version),
  },
  plugins: [
    svelte(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['icon.svg', 'favicon.ico', 'apple-touch-icon-180x180.png'],
      manifest: {
        name: 'Flight Bag · Sky Team fan companion app',
        short_name: 'Flight Bag',
        description: 'Unofficial companion for the Sky Team board game: guides, Heading module and approach displays.',
        lang: 'en',
        theme_color: '#f7f4ec',
        background_color: '#f7f4ec',
        display: 'standalone',
        orientation: 'any',
        scope: base,
        start_url: base,
        icons: [
          { src: 'pwa-192x192.png', sizes: '192x192', type: 'image/png' },
          { src: 'pwa-512x512.png', sizes: '512x512', type: 'image/png' },
          { src: 'maskable-icon-512x512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,woff2,json}'],
        navigateFallback: `${base}index.html`,
      },
    }),
  ],
  test: {
    include: ['tests/**/*.test.ts'],
    environment: 'node',
  },
});
