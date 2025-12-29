import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'

// https://vite.dev/config/
export default defineConfig({
  build: {
    minify: false,
  },
  plugins: [
    react(),
    VitePWA({
      mode: 'development',
      registerType: 'autoUpdate',
      minify: false,
      includeAssets: ['favicon.svg', 'robots.txt'],
      workbox: {
        runtimeCaching: [],
        navigateFallback: '/index.html',
        navigateFallbackAllowlist: [/^\/.*$/],
      },
      manifest: {
        name: '今じゃない！',
        short_name: '今じゃない！',
        start_url: '/',
        display: 'standalone',
        background_color: '#0f172a',
        theme_color: '#0f172a',
        icons: [
          {
            src: '/pwa-192x192.png',
            sizes: '192x192',
            type: 'image/png',
          },
          {
            src: '/pwa-512x512.png',
            sizes: '512x512',
            type: 'image/png',
          },
        ],
      },
      devOptions: {
        enabled: false,
      },
    }),
  ],
})
