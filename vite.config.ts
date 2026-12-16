import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';
import { execSync } from 'node:child_process';

function version() {
  const date = new Date().toISOString().slice(0, 10);
  try {
    return `${date} (${execSync('git rev-parse --short HEAD').toString().trim()})`;
  } catch {
    return date;
  }
}

// The app lives at https://<owner>.github.io/ukulele/ on GitHub Pages,
// so every file path starts with /ukulele/.
export default defineConfig({
  base: '/ukulele/',
  define: { __APP_VERSION__: JSON.stringify(version()) },
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['favicon.png', 'apple-touch-icon.png'],
      manifest: {
        name: 'The Uke',
        short_name: 'The Uke',
        description: 'The Uke: personal ukulele songbook and practice app',
        lang: 'en',
        start_url: '/ukulele/',
        scope: '/ukulele/',
        display: 'standalone',
        orientation: 'any',
        background_color: '#fbf7f0',
        theme_color: '#b5542c',
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        // Save every app file on the device so it works offline.
        globPatterns: ['**/*.{js,css,html,png,webp,svg,ico,webmanifest,json}'],
        navigateFallback: '/ukulele/index.html',
      },
    }),
  ],
  test: {
    include: ['src/**/*.test.ts'],
  },
});
