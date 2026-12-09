/// <reference types="vitest/config" />
import { existsSync, rmSync } from 'node:fs';
import path from 'node:path';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';
import { defineConfig, type Plugin } from 'vite';

const LOCAL_PORTRAIT_FILES = ['son.jpg', 'daughter-in-law.jpg', 'grandson.jpg'] as const;
const PORTRAIT_FILE = /^(?:son|daughter-in-law|grandson)(?:-[A-Za-z0-9_-]+)?\.jpg$/;

function localPortraitGuard(include: boolean): Plugin {
  let outDir = path.resolve('dist');
  return {
    name: 'nivad-local-portrait-guard',
    apply: 'build',
    enforce: 'pre',
    configResolved(config) {
      outDir = path.resolve(config.root, config.build.outDir);
    },
    renderStart: {
      order: 'post',
      handler() {
        if (include) return;
        for (const name of LOCAL_PORTRAIT_FILES) {
          rmSync(path.join(outDir, 'demo', name), { force: true });
        }
      },
    },
    generateBundle(_options, bundle) {
      if (include) return;
      for (const fileName of Object.keys(bundle)) {
        if (PORTRAIT_FILE.test(path.basename(fileName))) delete bundle[fileName];
      }
    },
    closeBundle: {
      order: 'pre',
      handler() {
        if (include) return;
        for (const name of LOCAL_PORTRAIT_FILES) {
          rmSync(path.join(outDir, 'demo', name), { force: true });
        }
      },
    },
  };
}

// Vitest 5 docs: a Vite config keeps defineConfig from 'vite' and adds this
// triple-slash reference so the `test` key is typed. A separate vitest.config
// would replace this file and drop the app plugins.
export default defineConfig(({ command }) => {
  const optedIn = process.env.NIVAD_INCLUDE_LOCAL_PORTRAITS === '1';
  const onDisk = LOCAL_PORTRAIT_FILES.filter((name) => existsSync(path.resolve('public/demo', name)));
  const exposePortraits = command === 'serve' || optedIn ? onDisk : [];

  return {
    plugins: [
      localPortraitGuard(optedIn),
      VitePWA({
        registerType: 'autoUpdate',
        injectRegister: false,
        manifestFilename: 'manifest.webmanifest',
        filename: 'sw.js',
        includeAssets: ['logo.svg', 'logo.png'],
        manifest: {
          name: 'निवड — Nivad',
          short_name: 'निवड',
          description: 'Marathi bedside communication aid. Not therapy.',
          lang: 'mr',
          dir: 'ltr',
          display: 'standalone',
          background_color: '#FAF4E8',
          theme_color: '#FAF4E8',
          icons: [
            { src: 'logo.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'any' },
            { src: 'logo.png', sizes: '576x512', type: 'image/png', purpose: 'any' },
          ],
        },
        workbox: {
          skipWaiting: true,
          clientsClaim: true,
          cleanupOutdatedCaches: true,
          maximumFileSizeToCacheInBytes: 30 * 1024 * 1024,
          navigateFallback: 'index.html',
          navigateFallbackDenylist: [/^\/models\//, /^\/audio\//],
          ignoreURLParametersMatching: [/.*/],
          globPatterns: ['**/*.{js,css,html,svg,png,jpg,ico,webp,woff,woff2,webmanifest,json,mp3,wasm,tflite}'],
          globIgnores: [
            '**/node_modules/**/*',
            '**/son.jpg',
            '**/daughter-in-law.jpg',
            '**/grandson.jpg',
            // includeAssets and the manifest entry already precache these.
            // The dist glob would list each one a second time.
            '**/logo.svg',
            '**/logo.png',
            '**/manifest.webmanifest',
          ],
          manifestTransforms: [
            (entries) => {
              const seen = new Set<string>();
              const manifest = entries.filter((entry) => {
                if (seen.has(entry.url)) return false;
                seen.add(entry.url);
                return true;
              });
              return { manifest, warnings: [] };
            },
          ],
        },
        devOptions: { enabled: false },
      }),
      react(),
      tailwindcss(),
    ],
    define: {
      __NIVAD_LOCAL_PORTRAITS__: JSON.stringify(exposePortraits),
    },
    base: process.env.VITE_BASE ?? '/',
    server: {
      host: true,
    },
    build: {
      rolldownOptions: {
        output: {
          codeSplitting: {
            groups: [{ name: 'react-runtime', test: /\/node_modules\/(?:react|react-dom|scheduler)\// }],
          },
        },
      },
    },
    test: {
      environment: 'jsdom',
      setupFiles: ['src/test/setup.ts'],
      include: ['src/**/*.test.{ts,tsx}'],
      restoreMocks: true,
    },
  };
});
