import { rmSync } from 'node:fs'
import { join } from 'node:path'
import { taptapZh } from './src/i18n/taptap-zh'
import { defineConfig, loadEnv } from 'vite'
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd())
  const tap = env.VITE_CHANNEL === 'taptap_h5'
  const cg = env.VITE_CHANNEL === 'crazygames_h5'
  const basic = env.VITE_CG_BASIC !== '0'
  return {
    cacheDir: '.vite',
    define: {
      __H5__: JSON.stringify(tap),
      __CG__: JSON.stringify(cg),
      __CG_BASIC__: JSON.stringify(basic),
      __CG_ALLOW_LOCALHOST__: JSON.stringify(cg && env.VITE_CG_ALLOW_LOCALHOST === '1'),
    },
    esbuild: cg ? { drop: ['console', 'debugger'], legalComments: 'none' } : {},
    plugins: [
      {
        name: 'channel-resources',
        enforce: 'pre',
        transform(code, id) {
          if (cg && basic && id.endsWith('/src/platform/crazygamesAdapter.ts')) {
            // Keep the bridge API but exclude the SDK ad implementation from Basic.
            return code
              .replace(/get adsEnabled\(\)[\s\S]*?(?=  get adInFlight)/, 'get adsEnabled() { return false }\n')
              .replace(/private async request\([\s\S]*?(?=  mirrorSave\()/, 'private async request() { return false }\n')
          }
          if (/src\/i18n\/[^/]+\.json$/.test(id)) {
            const dict = JSON.parse(code)
            if (tap && id.endsWith('/zh-Hans.json')) Object.assign(dict, taptapZh)
            for (const key of Object.keys(dict)) {
              const growth = key.startsWith('gift.') || ['upgrade', 'video'].includes(key)
              if (cg) {
                if (
                  key.startsWith('iap.') ||
                  (basic && growth) ||
                  [
                    'share',
                    'privacy',
                    'rate',
                    'feedback',
                    'upgrade',
                    'gift.shortcut',
                    'gift.friends',
                    'gift.guide',
                    'gift.collect',
                    'gift.first',
                    'gift.extra',
                  ].includes(key)
                )
                  delete dict[key]
              } else if (tap ? key.startsWith('iap.') : growth) delete dict[key]
            }
            return JSON.stringify(dict)
          }
        },
        writeBundle({ dir }) {
          if (!dir || mode === 'core') return
          // Vite copies public/ wholesale. The original favicon is also the buyout icon.
          const unused = tap
            ? ['assets/icon-1024.png', 'favicon.png']
            : ['assets/taptap-icon-512.png']
          for (const file of unused) rmSync(join(dir, file), { force: true })
        },
      },
      {
        name: 'classic-h5',
        transformIndexHtml(html) {
          if (cg)
            return html
              .replace(
                '<title>ReelLegion</title>',
                '<title>ReelLegion · Spin & Summon</title>\n    <script src="https://sdk.crazygames.com/crazygames-sdk-v3.js"></script>',
              )
              .replace('<script type="module" crossorigin', '<script defer')
          if (tap)
            return html
              .replace('<html lang="en">', '<html lang="zh-Hans">')
              .replace(
                '<title>ReelLegion</title>',
                `<title>${taptapZh.emblem} · ${taptapZh.sub}</title>`,
              )
              .replace('./favicon.png', './assets/taptap-icon-512.png')
              .replace('<script type="module" crossorigin', '<script defer')
        },
      },
    ],
    base: './',
    build: {
      target: 'es2017',
      sourcemap: false,
      ...(mode === 'core'
        ? {
            lib: { entry: 'src/core/index.ts', formats: ['es'], fileName: 'reellegion' },
            outDir: 'dist/core',
            copyPublicDir: false,
          }
        : tap || cg
          ? {
              modulePreload: false,
              rollupOptions: {
                output: {
                  inlineDynamicImports: true,
                  format: 'iife',
                  ...(cg
                    ? {
                        entryFileNames: '[name]-[hash].js',
                        chunkFileNames: '[name]-[hash].js',
                        assetFileNames: '[name]-[hash][extname]',
                      }
                    : {}),
                },
              },
            }
          : {}),
    },
  }
})
