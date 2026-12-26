import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import { parse } from 'acorn'
import { build } from 'vite'

const denyGrowth =
  /taptap|createRewardedVideoAd|getOnlineBattleManager|adUnitId|window(?:\.tap\b|\[['"]tap['"]\])|showShareboard|onShareMessage|addShortcut|fastReward|🎁\s*福利|看广告|gift\.\w|GRANT_GROWTH|GRANT_VIDEO|REVIVE_RUN|stamina|\benergy\b|(?:购买|補充|消耗|恢复|购买更多)(?:体力|精力)|(?:体力|精力)(?:不足|耗尽|用完)/i
const denyGambling = /🎰|🎲|🃏|老虎机|拉霸|赌徒|赌博|高利贷|金拉杆|大满贯|安慰奖|滚轮|转盘|机柜|Gambler/i
const denyStore =
  /StoreKit|App Store|Game Center|purchaseIap|restoreIap|ackIap|GRANT_IAP|RESTORE_ENTITLEMENTS|iap\.\w|com\.laura\.reellegion\.|apps\.apple\.com|fonts\.googleapis\.com|Restore\s+Purchases|恢复购买|[$¥￥]\s*\d+(?:\.\d+)?|<textarea\b|<input\b(?![^>]*\btype\s*=)|<input\b[^>]*\btype\s*=\s*["']?text\b|contenteditable/i

export async function buildChannel(channel) {
  const h5 = channel === 'taptap_h5'
  const dir = h5 ? 'dist-taptap' : 'dist-buyout'
  const previous = process.env.VITE_CHANNEL
  process.env.VITE_CHANNEL = channel
  try {
    await build({
      build: { outDir: dir },
      plugins: [
        {
          name: 'verify-channel-options',
          configResolved(config) {
            assert.equal(config.base, './')
            if (h5) assert.equal(config.build.target, 'es2017')
          },
          generateBundle(_, bundle) {
            if (!h5) return
            const locales = Object.values(bundle)
              .flatMap((chunk) => Object.keys(chunk.modules ?? {}))
              .filter((id) => id.includes('/src/i18n/') && id.endsWith('.json'))
              .map((id) => id.split('/').pop())
            assert.deepEqual(locales, ['zh-Hans.json'])
          },
        },
      ],
    })
  } finally {
    if (previous === undefined) delete process.env.VITE_CHANNEL
    else process.env.VITE_CHANNEL = previous
  }

  const assets = readdirSync(dir, { recursive: true })
  if (h5) {
    assert(assets.includes('assets/taptap-icon-512.png'))
    assert(!assets.includes('assets/icon-1024.png') && !assets.includes('favicon.png'))
  }
  const files = assets.filter((f) =>
    /\.(?:html?|[cm]?js|css|json|svg|txt|map)$/i.test(f),
  )
  let bytes = 0
  const content = files
    .map((f) => {
      const source = readFileSync(dir + '/' + f, 'utf8')
      bytes += Buffer.byteLength(source)
      if (h5 && /\.[cm]?js$/i.test(f)) parse(source, { ecmaVersion: 2017 })
      if (h5 && /\.html?$/i.test(f)) {
        assert.doesNotMatch(source, /<script\b[^>]*type=["']?module/i)
        for (const [, body] of source.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi))
          parse(body, { ecmaVersion: 5 })
      }
      // Include escaped strings in minified JS and CSS injected by the classic H5 build.
      const decoded = source
        .replace(/\\(?:u\{([0-9a-f]+)\}|u([0-9a-f]{4})|x([0-9a-f]{2}))/gi, (_, a, b, c) =>
          String.fromCodePoint(parseInt(a || b || c, 16)),
        )
        .replace(/\\(["'])/g, '$1')
      for (const pattern of h5 ? [denyStore, denyGambling] : [denyGrowth]) {
        const match = decoded.match(pattern)
        assert(!match, dir + '/' + f + ' forbidden: ' + match?.[0])
      }
      return decoded
    })
    .join('\n')
  for (const token of h5
    ? [
        'createRewardedVideoAd',
        'getOnlineBattleManager',
        'showShareboard',
        'addShortcut',
        'gift.open',
      ]
    : ['purchaseIap', 'restoreIap', 'iap.title', 'com.laura.reellegion.shards_900'])
    assert(content.includes(token), dir + ' missing ' + token)
  if (h5) {
    assert.doesNotMatch(content, /icon-1024\.png|賭徒|Jackpot/)
    assert.match(content, /height:\s*100vh;\s*height:\s*100dvh/)
    assert.match(
      content,
      /max-height:min\(92vh,calc\(100vh[^;]+;\s*max-height:min\(92dvh,calc\(100dvh/,
    )
  }
  console.log(channel, files.length, 'text assets,', bytes, 'bytes, 0 forbidden matches')
  return dir
}
