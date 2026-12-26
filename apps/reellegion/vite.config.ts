import { rmSync } from 'node:fs'
import { join } from 'node:path'
import { taptapZh } from './src/i18n/taptap-zh'
import { defineConfig, loadEnv } from 'vite'
export default defineConfig(({ mode }) => {
  const tap = loadEnv(mode, process.cwd()).VITE_CHANNEL === 'taptap_h5'
  return {
    define: { __H5__: JSON.stringify(tap) },
    plugins: [
      {
        name: 'channel-resources',
        enforce: 'pre',
        transform(code, id) {
          if (/src\/i18n\/[^/]+\.json$/.test(id)) {
            const dict = JSON.parse(code)
            if (tap && id.endsWith('/zh-Hans.json')) Object.assign(dict, taptapZh)
            for (const key of Object.keys(dict)) {
              const growth = key.startsWith('gift.') || ['upgrade','video'].includes(key)
              if (tap ? key.startsWith('iap.') : growth) delete dict[key]
            }
            return JSON.stringify(dict)
          }
        },
        writeBundle({ dir }) {
          if (!dir || mode === 'core') return
          // Vite copies public/ wholesale. The original favicon is also the buyout icon.
          const unused = tap ? ['assets/icon-1024.png', 'favicon.png'] : ['assets/taptap-icon-512.png']
          for (const file of unused) rmSync(join(dir, file), { force: true })
        },
      },
      {
        name: 'classic-h5',
        transformIndexHtml(html) {
          if (tap)
            return html
              .replace('<html lang="en">', '<html lang="zh-Hans">')
              .replace('<title>ReelLegion</title>', `<title>${taptapZh.emblem} · ${taptapZh.sub}</title>`)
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
        : tap
          ? {
              modulePreload: false,
              rollupOptions: { output: { inlineDynamicImports: true, format: 'iife' } },
            }
          : {}),
    },
  }
})
