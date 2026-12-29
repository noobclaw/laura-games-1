import { playgamaLocales } from './scripts/playgama-locales'
import { rmSync } from 'node:fs'
import { join } from 'node:path'
import { taptapZh } from './src/i18n/taptap-zh'
import { defineConfig, loadEnv } from 'vite'
export default defineConfig(({ mode }) => {
  const channel = loadEnv(mode, process.cwd()).VITE_CHANNEL
  const tap = channel === 'taptap_h5'
  const pg = channel === 'playgama_h5'
  return {
    define: { __PLAYGAMA__: pg, __H5__: JSON.stringify(tap || pg) },
    esbuild: pg ? { drop: ['console', 'debugger'], legalComments: 'none', charset: 'utf8' } : {},
    plugins: [
      {
        name: 'channel-resources',
        enforce: 'pre',
        transform(code, id) {
          if (pg && id.endsWith('/src/main.ts')) return code + "\nimport './ui/playgama.css'"
          if (pg && id.endsWith('/src/platform/bridge.ts'))
            return 'export const platformBridge = null, initPlatform = null, tapRuntime = null'
          if (pg && id.endsWith('/src/ui/style.css'))
            return code
              .replace(/(?:dialog:has\(#poster\) )?\.privacy-toggle\s*\{[^}]*\}/g, '')
              .replace(',[data-act=privacy]', '')
              .replace('dialog[data-panel=treasury],', '')
          // Only video receipts are supported. Fold the social bonus branch out of this bundle.
          if (pg && /src\/core\/(growth|reducer)\.ts$/.test(id))
            return code.replace(/a\.type\s*===\s*'GRANT_GROWTH'/g, 'false')
          if (/src\/i18n\/[^/]+\.json$/.test(id)) {
            const dict = JSON.parse(code)
            if (pg) {
              const locale = id.split('/').pop()!.slice(0, -5)
              const overrides = playgamaLocales[locale]
              if (!overrides) throw Error(locale)
              for (const [key, value] of Object.entries(overrides)) {
                const tokens = (s: string) =>
                  s
                    .match(/\{\w+\}/g)
                    ?.sort()
                    .join()
                if (!dict[key] || !value || tokens(dict[key]) !== tokens(value))
                  throw Error(locale + '/' + key)
                dict[key] = value
              }
              for (const key of Object.keys(dict))
                if (
                  key.startsWith('iap.') ||
                  [
                    'share',
                    'privacy',
                    'feedback',
                    'rate',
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
              return JSON.stringify(dict)
            }
            if (tap && id.endsWith('/zh-Hans.json')) Object.assign(dict, taptapZh)
            for (const key of Object.keys(dict)) {
              const growth = key.startsWith('gift.') || ['upgrade', 'video'].includes(key)
              if (tap ? key.startsWith('iap.') : growth) delete dict[key]
            }
            return JSON.stringify(dict)
          }
        },
        renderChunk(code) {
          // Keep the channel's save fields, achievement keys and sample names consistent.
          if (pg) return code.replace(/jackpot/g, 'runeBurst').replace(/payout/g, 'summonReward')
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
          if (pg)
            return html
              .replace(
                '<head>',
                '<head>\n    <script src="https://bridge.playgama.com/v2/stable/playgama-bridge.js"></script>',
              )
              .replace('<script type="module" crossorigin', '<script defer')
              .replace('./favicon.png', './assets/icon-1024.png')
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
      ...(mode === 'core'
        ? {
            lib: { entry: 'src/core/index.ts', formats: ['es'], fileName: 'reellegion' },
            outDir: 'dist/core',
            copyPublicDir: false,
          }
        : tap || pg
          ? {
              modulePreload: false,
              rollupOptions: { output: { inlineDynamicImports: true, format: 'iife' } },
            }
          : {}),
    },
  }
})
