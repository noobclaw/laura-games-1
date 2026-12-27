import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { build } from 'vite'

export const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
export const dist = join(root, 'dist-itch')
export const archive = join(dist, 'reellegion-itch-v1.0.0.zip')
const python = (code, ...args) =>
  execFileSync(process.env.PYTHON || '/usr/bin/python3', ['-c', code, ...args], {
    encoding: 'utf8',
    cwd: root,
  })

export function prepare() {
  mkdirSync(dist, { recursive: true })
  // Keep all generated artifacts local without changing tracked ignore rules.
  writeFileSync(join(dist, '.gitignore'), '*\n')
}

export async function bundle(qa = false) {
  prepare()
  const outDir = join(dist, qa ? 'qa' : 'prod')
  process.env.VITE_CHANNEL = 'itch_web'
  process.env.VITE_QA = qa ? '1' : '0'
  await build({
    root,
    build: { outDir, emptyOutDir: true },
    plugins: [
      {
        name: 'itch-isolation',
        configResolved(config) {
          assert.equal(config.base, './')
        },
        generateBundle(_, output) {
          for (const chunk of Object.values(output)) {
            for (const [id, mod] of Object.entries(chunk.modules || {})) {
              if (mod.renderedLength)
                assert.doesNotMatch(id, /\/(treasury|benefits|taptapAdapter|iosBridge|iap)\.ts$/)
            }
          }
        },
      },
    ],
  })
  python(
    `
from pathlib import Path
from PIL import Image
import sys
out = Path(sys.argv[1])
with Image.open(out/'assets/icon-1024.png') as icon:
    icon.resize((768, 768), Image.Resampling.LANCZOS).save(out/'assets/hero.webp', quality=90)
with Image.open(out/'favicon.png') as icon:
    small = icon.resize((64, 64), Image.Resampling.LANCZOS)
small.save(out/'favicon.png', optimize=True)
for name in ('icon-1024.png', 'taptap-icon-512.png'):
    (out/'assets'/name).unlink(missing_ok=True)
`,
    outDir,
  )
  return outDir
}

export function pack(dir, zip) {
  python(
    `
from pathlib import Path
from zipfile import ZipFile, ZipInfo, ZIP_DEFLATED
import sys
root = Path(sys.argv[1])
with ZipFile(sys.argv[2], 'w') as z:
    for path in sorted(root.rglob('*')):
        if path.is_file():
            z.writestr(ZipInfo(path.relative_to(root).as_posix()), path.read_bytes(), ZIP_DEFLATED, 9)
`,
    dir,
    zip,
  )
}

const forbidden =
  /TapTap|createRewardedVideoAd|getOnlineBattleManager|adUnitId|StoreKit|purchaseIap|restoreIap|ackIap|GRANT_IAP|RESTORE_ENTITLEMENTS|Restore\s+Purchases|com\.laura\.reellegion\.|render_game_to_text|advanceTime|fonts\.googleapis|<textarea|prompt\s*\(|SharedArrayBuffer|wqs|bigpump|gift\.\w|iap\.\w|GRANT_VIDEO|GRANT_GROWTH|REVIVE_RUN|["'](?:upgrade|video)["']\s*:|icon-1024\.png/i

function checkText(name, source, files) {
  const decoded = source
    .replace(/\\(?:u\{([\da-f]+)\}|u([\da-f]{4})|x([\da-f]{2}))/gi, (_, a, b, c) =>
      String.fromCodePoint(parseInt(a || b || c, 16)),
    )
    .replace(/\\(["'])/g, '$1')
  for (const text of [source, decoded]) {
    const bad = text.match(forbidden)
    assert(!bad, name + ' forbidden ' + bad?.[0])
    assert(!/(?:^|[^.\w])\/assets\//i.test(text), name + ' absolute /assets/ path')
    assert(!/["'`](?:\.\.\/|assets\/)/i.test(text), name + ' nonrelative asset')
    for (const [link] of text.matchAll(/https:\/\/apps\.apple\.com[^"'\s<>]*/g))
      assert.equal(link, 'https://apps.apple.com/app/id6849845120')
  }
  const urls = name.endsWith('.html')
    ? /(?:src|href)\s*=\s*["']?([^"'\s>]+)/gi
    : name.endsWith('.css')
      ? /url\(\s*["']?([^"')\s]+)/gi
      : null
  if (urls)
    for (const [, url] of decoded.matchAll(urls)) {
      assert(url.startsWith('./'), name + ' nonrelative asset ' + url)
      const file = join(dirname(name), url)
      assert(files.has(file), 'missing asset ' + file)
    }
}

// Inspect the actual archive, then extract only validated regular paths to a new directory.
export function verifyZip(zip, destination) {
  const bytes = statSync(zip).size
  assert(bytes <= 10 * 1024 ** 2, 'ZIP exceeds 10 MiB')
  const entries = JSON.parse(
    python(
      `
from zipfile import ZipFile
import json, sys
with ZipFile(sys.argv[1]) as z:
    print(json.dumps([(i.orig_filename,i.file_size,i.external_attr >> 28) for i in z.infolist()]))
`,
      zip,
    ),
  )
  assert(entries.length <= 1000, 'file count')
  const files = new Set()
  let extracted = 0
  for (const [name, size, type] of entries) {
    assert(
      name.length <= 240 &&
        /^[\x20-\x7e]+$/.test(name) &&
        !/[\\:]/.test(name) &&
        name.split('/').every((part) => part && !part.startsWith('.')),
      'unsafe path ' + name,
    )
    assert((type === 0 || type === 8) && !files.has(name), 'invalid entry ' + name)
    extracted += size
    assert(size <= 200_000_000 && extracted <= 500_000_000, 'extraction limit')
    assert(!/\.map$|(?:icon-1024|taptap-icon-512)\.png$/i.test(name), 'excluded ' + name)
    files.add(name)
  }
  assert(files.has('index.html'), 'missing root index.html')
  const dir = mkdtempSync(join(dist, 'unzip-'))
  try {
    python('import sys, zipfile; zipfile.ZipFile(sys.argv[1]).extractall(sys.argv[2])', zip, dir)
    for (const name of files) {
      assert(/^(?:index\.html|favicon\.png|assets\/.+\.(?:js|css|webp|png|wav))$/.test(name), name)
      if (!/\.(webp|png|wav)$/.test(name)) checkText(name, readFileSync(join(dir, name), 'utf8'), files)
    }
    assert(files.has('assets/hero.webp') && files.has('favicon.png'), 'missing branding')
    python(
      `
from PIL import Image
import sys
with Image.open(sys.argv[1]) as icon:
    if icon.format != 'PNG' or icon.size != (64, 64): raise ValueError('invalid favicon')
    icon.verify()
`,
      join(dir, 'favicon.png'),
    )
    const report = {
      bytes,
      extracted,
      files: files.size,
      sha256: createHash('sha256').update(readFileSync(zip)).digest('hex'),
    }
    if (destination) cpSync(dir, destination, { recursive: true })
    return report
  } finally {
    rmSync(dir, { recursive: true })
  }
}

if (resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const prod = await bundle()
  pack(prod, archive)
  console.log(archive, verifyZip(archive))
}
