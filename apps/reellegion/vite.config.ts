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
            for (const key of Object.keys(dict)) {
              const growth = key.startsWith('gift.') || ['upgrade','video'].includes(key)
              if (tap ? key.startsWith('iap.') : growth) delete dict[key]
            }
            return JSON.stringify(dict)
          }
        },
      },
      {
        name: 'classic-h5',
        transformIndexHtml(html) {
          if (tap) return html.replace('<script type="module" crossorigin', '<script defer')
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
