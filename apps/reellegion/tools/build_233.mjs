import { build } from 'vite'
import { parse } from 'acorn'
import { execFileSync } from 'node:child_process'
import { chmodSync, readFileSync, readdirSync, statSync, mkdirSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { fileURLToPath } from 'node:url'
import assert from 'node:assert/strict'
process.chdir(fileURLToPath(new URL('../', import.meta.url)))
process.env.VITE_CHANNEL = 'p233_h5'
const dir = 'dist-p233',
  zip = 'dist/g16-reellegion-233.zip'
await build({
  plugins: [
    {
      name: 'p233-audit',
      configResolved(config) {
        assert.equal(config.base, './')
        assert.equal(config.build.target, 'es2017')
        assert.equal(config.build.outDir, dir)
      },
      generateBundle(_, bundle) {
        const chunks = Object.values(bundle).filter((f) => f.type === 'chunk')
        assert.equal(chunks.length, 1)
        const ids = Object.keys(chunks[0].modules)
        assert.deepEqual(
          ids.filter((f) => f.includes('/i18n/') && f.endsWith('.json')).map((f) => f.split('/').pop()),
          ['zh-Hans.json'],
        )
        assert(!ids.some((f) => /(taptapAdapter|iosBridge|treasury)\.ts$/.test(f)))
      },
    },
  ],
})
const files = readdirSync(dir, { recursive: true }).filter((f) => statSync(dir + '/' + f).isFile())
assert(files.includes('index.html') && files.includes('assets/taptap-icon-512.png'))
const html = readFileSync(dir + '/index.html', 'utf8')
assert.match(html, /<script defer src="\.\/assets\/[^"]+\.js"/)
assert(html.indexOf('__jsb_null_fun') > 0 && html.indexOf('__jsb_null_fun') < html.indexOf('id="ds233"'))
assert.equal((html.match(/<script async /g) || []).length, 2)
for (const [, body] of html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/g))
  parse(body, { ecmaVersion: 5 })
const deny =
  /taptap\.cn|window\.tap\b|OnlineBattleManager|StoreKit|App Store|inAppPurchase|iap\.|adUnitId|createRewardedVideoAd|addShortcut|showShareboard|GRANT_IAP|RESTORE_ENTITLEMENTS|purchaseIap|<input|<textarea|contenteditable|prompt\(|老虎机|赌博|赌徒|大满贯|滚轮|金拉杆|拉霸|转盘|机柜|🎰|添加到桌面|分享给好友|render_game_to_text|advanceTime|\bmock\b|icon-1024\.png|favicon\.png/i
for (const file of files) {
  assert(!/[^\x20-\x7e]|node_modules|\.map$|\.env|favicon|icon-1024|sdk\.js|metah5ad/i.test(file), file)
  chmodSync(dir + '/' + file, 0o644)
  if (!/\.(html|js|css|json|txt|svg)$/.test(file)) continue
  const text = readFileSync(dir + '/' + file, 'utf8')
  if (file.endsWith('.js')) parse(text, { ecmaVersion: 2017 })
  const decoded = text.replace(/\\(?:u\{([a-f\d]+)\}|u([a-f\d]{4})|x([a-f\d]{2}))/gi, (_, a, b, c) =>
    String.fromCodePoint(parseInt(a || b || c, 16)),
  )
  const match = decoded.match(deny)
  assert(!match, file + ' forbidden: ' + match?.[0])
}
mkdirSync('dist', { recursive: true })
execFileSync('python3', [
  '-c',
  `
from pathlib import Path
from zipfile import ZipFile, ZIP_DEFLATED
import sys
root=Path(sys.argv[1])
paths=sorted(p for p in root.rglob('*') if p.is_file())
with ZipFile(sys.argv[2],'w',ZIP_DEFLATED,compresslevel=9) as z:
 for p in paths:
  assert not p.is_symlink()
  z.write(p,p.relative_to(root))
with ZipFile(sys.argv[2]) as z:
 assert z.testzip() is None and len(z.infolist())==len(paths)
 for e,p in zip(z.infolist(),paths):
  assert (e.external_attr>>16)&0o7777==0o644 and z.read(e)==p.read_bytes()
`,
  dir,
  zip,
])
console.log({
  zip,
  bytes: statSync(zip).size,
  entries: files.length,
  mode: '0644',
  sha256: createHash('sha256').update(readFileSync(zip)).digest('hex'),
})
