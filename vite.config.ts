import path from 'path';
import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

const leafletSafeguardPlugin = () => ({
  name: 'leaflet-safeguard',
  transform(code: string, id: string) {
    if (id.includes('leaflet')) {
      let modified = code;
      // Guard getPosition
      modified = modified.replace(
        /return\s+el\._leaflet_pos\s*\|\|\s*new\s+Point\(0,\s*0\);/g,
        'return (el && el._leaflet_pos) || new Point(0, 0);'
      );
      // Guard setPosition
      modified = modified.replace(
        /function\s+setPosition\(el,\s*point\)\s*\{/g,
        'function setPosition(el, point) { if (!el) return;'
      );
      // Guard minified getPosition
      modified = modified.replace(
        /return\s+(\w+)\._leaflet_pos\s*\|\|\s*new\s+(\w+)\(0,\s*0\)/g,
        'return ($1 && $1._leaflet_pos) || new $2(0, 0)'
      );
      if (modified !== code) {
        return {
          code: modified,
          map: null
        };
      }
    }
    return null;
  }
});

export default defineConfig(({ mode }) => {
    const env = loadEnv(mode, process.cwd(), '');
    const googleMapsApiKey = (
      env.VITE_GOOGLE_MAPS_API_KEY ||
      env.GOOGLE_MAPS_API_KEY ||
      process.env.VITE_GOOGLE_MAPS_API_KEY ||
      process.env.GOOGLE_MAPS_API_KEY ||
      ''
    ).trim();

    return {
      define: {
        'import.meta.env.VITE_GOOGLE_MAPS_API_KEY': JSON.stringify(googleMapsApiKey)
      },
      server: {
        port: 3000,
        host: '0.0.0.0',
        hmr: false,
      },
      plugins: [
        leafletSafeguardPlugin(),
        react(),
        VitePWA({
          registerType: 'autoUpdate',
          includeAssets: [
            'favicon.ico',
            'apple-touch-icon.png',
            'icon.svg',
            'pwa-192x192.png',
            'pwa-512x512.png',
            'pwa-maskable-512x512.png',
            'pwa-screenshot-mobile.png',
            'pwa-screenshot-wide.png'
          ],
          manifest: {
            id: '/',
            name: 'Saarthi - Pro & Civic Health App',
            short_name: 'Saarthi',
            description: 'Zero-commission skilled Pros, live Swachhata dump truck radar, Kalaa Bazaar, and AI assistance across India.',
            theme_color: '#0F172A',
            background_color: '#0F172A',
            display: 'standalone',
            orientation: 'portrait-primary',
            start_url: '/',
            scope: '/',
            categories: ['utilities', 'business', 'lifestyle'],
            icons: [
              {
                src: '/pwa-192x192.png',
                sizes: '192x192',
                type: 'image/png',
                purpose: 'any',
              },
              {
                src: '/pwa-512x512.png',
                sizes: '512x512',
                type: 'image/png',
                purpose: 'any',
              },
              {
                src: '/pwa-maskable-512x512.png',
                sizes: '512x512',
                type: 'image/png',
                purpose: 'maskable',
              },
            ],
            screenshots: [
              {
                src: '/pwa-screenshot-mobile.png',
                sizes: '540x960',
                type: 'image/png',
                form_factor: 'narrow',
                label: 'Saarthi Mobile Home & Pro Radar'
              },
              {
                src: '/pwa-screenshot-wide.png',
                sizes: '1280x720',
                type: 'image/png',
                form_factor: 'wide',
                label: 'Saarthi Live Map & Civic Hub'
              }
            ]
          },
          workbox: {
            globPatterns: ['**/*.{js,css,html,ico,png,svg,woff,woff2}'],
            maximumFileSizeToCacheInBytes: 12 * 1024 * 1024,
            navigateFallbackDenylist: [/^\/api\//, /^\/\.well-known\//],
            runtimeCaching: [
              {
                urlPattern: /\/api\/.*/i,
                handler: 'NetworkOnly',
              },
              {
                urlPattern: /^https:\/\/maps\.googleapis\.com\/.*/i,
                handler: 'NetworkOnly',
              },
              {
                urlPattern: /^https:\/\/fonts\.googleapis\.com\/.*/i,
                handler: 'CacheFirst',
                options: {
                  cacheName: 'google-fonts-cache',
                  expiration: {
                    maxEntries: 10,
                    maxAgeSeconds: 60 * 60 * 24 * 365,
                  },
                  cacheableResponse: {
                    statuses: [0, 200],
                  },
                },
              },
              {
                urlPattern: /^https:\/\/fonts\.gstatic\.com\/.*/i,
                handler: 'CacheFirst',
                options: {
                  cacheName: 'gstatic-fonts-cache',
                  expiration: {
                    maxEntries: 10,
                    maxAgeSeconds: 60 * 60 * 24 * 365,
                  },
                  cacheableResponse: {
                    statuses: [0, 200],
                  },
                },
              },
            ],
          },
          devOptions: {
            enabled: true,
            type: 'module',
          },
        }),
      ],
      resolve: {
        alias: {
          '@': path.resolve(__dirname, '.'),
        }
      }
    };
});
