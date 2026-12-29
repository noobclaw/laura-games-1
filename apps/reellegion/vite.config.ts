import { readFileSync, existsSync, rmSync } from 'node:fs'
import { parseEnv } from 'node:util'
import { join } from 'node:path'
import { taptapZh } from './src/i18n/taptap-zh'
import { defineConfig, loadEnv } from 'vite'
export default defineConfig(({ mode }) => {
  const channel = loadEnv(mode, process.cwd()).VITE_CHANNEL
  const p233 = channel === 'p233_h5'
  const h5 = p233 || channel === 'taptap_h5'
  const file = '../../.233-agent/publish.env'
  const local = p233 && existsSync(file) ? parseEnv(readFileSync(file, 'utf8')) : {}
  const field = (key: string) =>
    (process.env['GAME_233_' + key] ?? local['GAME_233_' + key] ?? '').trim()
  const config = p233
    ? {
        gameId: field('ID'),
        appKey: field('APP_KEY'),
        cpId: field('CP_ID'),
        gamePackageName: field('PKG'),
        leaderboardId: field('RANK_ID'),
      }
    : {}
  return {
    define: { __H5__: JSON.stringify(h5), __P233_CONFIG__: JSON.stringify(config) },
    plugins: [
      {
        name: 'channel-resources',
        enforce: 'pre',
        transform(code, id) {
          if (/src\/i18n\/[^/]+\.json$/.test(id)) {
            const dict = JSON.parse(code)
            if (h5 && id.endsWith('/zh-Hans.json')) Object.assign(dict, taptapZh)
            if (p233 && id.endsWith('/zh-Hans.json')) {
              Object.assign(dict, {
                supply: '七日补给',
                video: '战后碎片翻倍',
                'gift.revive': '看视频恢复一颗心，续战本波',
              })
              for (const key of [
                'upgrade',
                'rate',
                'gift.shortcut',
                'gift.first',
                'gift.friends',
                'gift.extra',
                'gift.guide',
                'gift.collect',
              ])
                delete dict[key]
            }
            for (const key of Object.keys(dict)) {
              const growth = key.startsWith('gift.') || ['upgrade', 'video'].includes(key)
              if (h5 ? key.startsWith('iap.') : growth) delete dict[key]
            }
            return JSON.stringify(dict)
          }
        },
        writeBundle({ dir }) {
          if (!dir || mode === 'core') return
          // Vite copies public/ wholesale. The original favicon is also the buyout icon.
          const unused = h5 ? ['assets/icon-1024.png', 'favicon.png'] : ['assets/taptap-icon-512.png']
          for (const file of unused) rmSync(join(dir, file), { force: true })
        },
      },
      {
        name: 'classic-h5',
        transformIndexHtml(html) {
          if (p233)
            html = html
              .replace(
                '<meta charset="utf-8" />',
                '<meta charset="utf-8" />\n' + readFileSync('src/platform/p233-head.html', 'utf8'),
              )
              .replace(
                '<body>',
                '<body class="p233"><section id="playLimit" role="alert" hidden><p></p></section><section id="errorCard" role="alert" hidden>游戏启动失败，请检查网络后重新进入。</section>',
              )
          if (h5)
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
      ...(p233 ? { outDir: 'dist-p233' } : {}),
      ...(mode === 'core'
        ? {
            lib: { entry: 'src/core/index.ts', formats: ['es'], fileName: 'reellegion' },
            outDir: 'dist/core',
            copyPublicDir: false,
          }
        : h5
          ? {
              modulePreload: false,
              rollupOptions: { output: { inlineDynamicImports: true, format: 'iife' } },
            }
          : {}),
    },
  }
})
