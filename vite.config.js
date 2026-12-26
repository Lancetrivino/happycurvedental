import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'

// Installable app (PWA) with light, safe caching:
// - Precache only the built JS/CSS/HTML and /images.
// - Pages (navigations) are NetworkFirst, so a new deploy shows on the next load; offline they fall
//   back to the precached index.html, so routes like /book and /admin still open.
// - Supabase, EmailJS and Cloudflare Web Analytics are never cached (network only).
// - autoUpdate: a new version installs in the background and is used on the next page load, no popup.
export default defineConfig(({ command, mode }) => {
  // Stop a build that has no database settings, so a broken site can never go live.
  const env = loadEnv(mode, process.cwd(), 'VITE_')
  if (command === 'build' && !(env.VITE_CLINIC_DB_URL && env.VITE_CLINIC_DB_KEY)) {
    throw new Error('Add VITE_CLINIC_DB_URL and VITE_CLINIC_DB_KEY (Cloudflare: Settings → Build → Variables) before building.')
  }
  return {
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      injectRegister: 'script', // tiny registerSW.js; no reload prompt
      includeAssets: [],
      includeManifestIcons: false, // icons load on demand; precache stays JS/CSS/HTML + /images
      manifest: {
        name: 'The Happy Curve Dental Clinic',
        short_name: 'Happy Curve',
        description: 'Dental clinic in Mendez, Cavite. Book your appointment online.',
        start_url: '/',
        scope: '/',
        display: 'standalone',
        theme_color: '#102B66',
        background_color: '#FAF8F3',
        icons: [
          { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: '/icons/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
        shortcuts: [
          { name: 'Book an appointment', short_name: 'Book', url: '/book', icons: [{ src: '/icons/icon-192.png', sizes: '192x192' }] },
          { name: 'Admin', short_name: 'Admin', url: '/admin', icons: [{ src: '/icons/icon-192.png', sizes: '192x192' }] },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html}', 'images/**/*.{webp,png,jpg,jpeg,svg}'],
        cleanupOutdatedCaches: true,
        // A new version takes over as soon as it's installed (no waiting for every tab to close, no popup).
        skipWaiting: true,
        clientsClaim: true,
        // No precache-first navigation route: pages use the NetworkFirst rule below instead.
        navigateFallback: null,
        runtimeCaching: [
          {
            // Never cache the database or the email service.
            urlPattern: ({ url }) => url.hostname.endsWith('.supabase.co') || url.hostname === 'api.emailjs.com',
            handler: 'NetworkOnly',
          },
          {
            // Cloudflare Web Analytics (beacon script and its reports): never cached.
            urlPattern: ({ url }) =>
              url.hostname === 'cloudflareinsights.com' || url.hostname.endsWith('.cloudflareinsights.com'),
            handler: 'NetworkOnly',
          },
          {
            urlPattern: ({ request }) => request.mode === 'navigate',
            handler: 'NetworkFirst',
            options: {
              cacheName: 'pages',
              networkTimeoutSeconds: 4,
              expiration: { maxEntries: 20 },
              // Offline (or the network fails): serve the app shell so any route opens.
              precacheFallback: { fallbackURL: 'index.html' },
            },
          },
        ],
      },
    }),
  ],
}
})
