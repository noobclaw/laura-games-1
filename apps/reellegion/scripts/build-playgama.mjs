import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import {
  copyFileSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  renameSync,
  statSync,
  unlinkSync,
} from 'node:fs'
import { resolve } from 'node:path'
import { build } from 'vite'
import { parse } from 'acorn'
import {
  sdkUrl,
  schemaUrl,
  configName,
  zip,
  sha256,
  json,
  readJson,
  validateConfig,
  checkSchema,
} from './playgama-common.mjs'

const out = 'dist-playgama'
mkdirSync('dist', { recursive: true })
process.env.VITE_CHANNEL = 'playgama_h5'
validateConfig(readJson(configName))
const schemaPath = process.env.PLAYGAMA_SCHEMA_PATH
if (schemaPath) checkSchema(readJson(configName), readJson(schemaPath))
await build({
  build: { outDir: out, sourcemap: false },
  plugins: [
    {
      name: 'verify-playgama-modules',
      generateBundle(_, bundle) {
        const modules = Object.values(bundle).flatMap((v) => Object.keys(v.modules ?? {}))
        assert.equal(modules.filter((id) => /src\/i18n\/[^/]+\.json$/.test(id)).length, 10)
        assert(!modules.some((id) => /\/(iosBridge|taptapAdapter|treasury|iap)\.ts$/.test(id)))
      },
    },
  ],
})
copyFileSync(configName, out + '/' + configName)
unlinkSync(out + '/favicon.png')
renameSync(out + '/assets/audio/jackpot.wav', out + '/assets/audio/runeBurst.wav')
const files = readdirSync(out, { recursive: true })
  .filter((f) => statSync(out + '/' + f).isFile())
  .sort()
const audit = { forbidden: [], unapprovedUrls: [], localStorage: 0, maps: [], nonAscii: [] }
const deny =
  /localStorage|sessionStorage|document\s*\.\s*cookie|window\s*\.\s*open|crazygames|sitelock|taptap|window\.tap|createRewardedVideoAd|getOnlineBattleManager|StoreKit|App Store|Google Play|steampowered|256btc|fonts\.googleapis|xhs|233DS|adUnitId|gtag|googletagmanager|console\s*\.|debugger|sourceMappingURL|\beval\b|new\s+Function|<\s*(?:input|textarea|a\s+href)\b|\biap|grant_iap|restore_entitlements|paywall|purchase|share|privacy|openExternalUrl|requestSystemReview|jackpot|casino|gambl|payout|🎰|🎲|🃏|老虎机|老虎機|拉霸|赌|賭|도박|大当たり|大满贯|大滿貫|高利贷|金拉杆|安慰奖|滚轮|转盘|机柜|apuesta extrema|aposta extrema|pari extrême|azzardo estremo|spielrausch/gi
const allowed = new Set([
  sdkUrl,
  schemaUrl,
  'http://www.w3.org/2000/svg',
  'https://www.w3.org/2000/svg',
])
for (const f of files) {
  if (/[^\x20-\x7e]/.test(f)) audit.nonAscii.push(f)
  if (/\.map$/i.test(f)) audit.maps.push(f)
  assert.doesNotMatch(f, /jackpot|taptap|crazygames|storekit|iap|paywall/i)
  assert.match(f, /\.(js|html|css|webp|png|wav|json|svg)$/i)
  if (!/\.(js|html|css|json|svg)$/i.test(f)) continue
  const raw = readFileSync(out + '/' + f, 'utf8')
  if (f.endsWith('.js')) parse(raw, { ecmaVersion: 2017 })
  const source = raw
    .replace(/\\(?:u\{([0-9a-f]+)\}|u([0-9a-f]{4})|x([0-9a-f]{2}))/gi, (_, a, b, c) =>
      String.fromCodePoint(parseInt(a || b || c, 16)),
    )
    .replace(/\\(["'/])/g, '$1')
  audit.localStorage += (source.match(/localStorage/gi) || []).length
  for (const [term] of source.matchAll(deny)) audit.forbidden.push({ f, term })
  for (const [url] of source.matchAll(/https?:\/\/[^\s<>"'()\\]+/gi))
    if (!allowed.has(url)) audit.unapprovedUrls.push(url)
}
assert.deepEqual(audit, {
  forbidden: [],
  unapprovedUrls: [],
  localStorage: 0,
  maps: [],
  nonAscii: [],
})
const html = readFileSync(out + '/index.html', 'utf8')
assert(
  html
    .split('<head>')[1]
    .trimStart()
    .startsWith('<script src="' + sdkUrl + '"></script>'),
)
assert.equal(html.split(sdkUrl).length, 2)
assert(files.includes(configName))
const temp = resolve('dist/.reellegion-' + process.pid + '.zip')
execFileSync('zip', ['-q', '-X', '-9', temp, ...files], { cwd: out })
assert.deepEqual(
  execFileSync('unzip', ['-Z1', temp], { encoding: 'utf8' }).trim().split('\n'),
  files,
)
const bytes = statSync(temp).size
assert(bytes < 10000000)
renameSync(temp, zip)
const report = {
  passed: true,
  schemaSHA256: schemaPath ? sha256(schemaPath) : null,
  zip,
  bytes,
  sha256: sha256(zip),
  audit,
  files,
  config: readJson(out + '/' + configName),
}
json('dist/playgama-build-report.json', report)
console.log(zip, bytes, report.sha256, audit)
