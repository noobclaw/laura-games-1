import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import {
  mkdirSync,
  readFileSync,
  readdirSync,
  writeFileSync,
  renameSync,
  mkdtempSync,
  rmSync,
  rmdirSync,
} from 'node:fs'
import { join, resolve } from 'node:path'
import { parse } from 'acorn'
import { transform } from 'esbuild'
import { build } from 'vite'

const sdk = 'https://sdk.crazygames.com/crazygames-sdk-v3.js'
const archive = resolve('dist/reellegion-crazygames-basic.zip')
const reportPath = 'dist/crazygames-build-report.json'
const sha = (data) => createHash('sha256').update(data).digest('hex')
const classic = (source) => parse(source, { ecmaVersion: 2017, sourceType: 'script' })
const forbidden = [
  /taptap|window\.tap|createRewardedVideoAd|getOnlineBattleManager|StoreKit|App Store|Google Play|Game Center|apps\.apple\.com|play\.google\.com|steampowered\.com|256btc\.com|Restore\s+Purchases|fonts\.googleapis\.com|xhs-minitool|xiaohongshu|redminitool|233DS|MetaH5Ad|googlesyndication|doubleclick|adUnitId/i,
  /\beval\s*\(|new\s+Function\b|console\s*\.|\bdebugger\b|sourceMappingURL|[¥￥]|[\u3400-\u9fff\u3040-\u30ff\uac00-\ud7af]/i,
  /PRIVATE KEY|AKIA[A-Z0-9]{16}|gh[pousr]_[\w]{30}|sk-[a-zA-Z0-9_-]{24}|\b(?:api[_-]?key|client[_-]?secret|access[_-]?token)\s*[:=]|\.internal\b|\.lan\b/i,
  /\biap\.|GRANT_IAP|RESTORE_ENTITLEMENTS|purchaseIap|restoreIap|gift\.(shortcut|friends|guide|collect|first|extra)/i,
]
function scan(file, source, basic, local) {
  const decoded = source
    .replace(/\\(?:u\{([\da-f]+)\}|u([\da-f]{4})|x([\da-f]{2}))/gi, (_, a, b, c) =>
      String.fromCodePoint(parseInt(a || b || c, 16)),
    )
    .replace(/\\(["'/])/g, '$1')
  for (const text of [source, decoded]) {
    for (const re of forbidden) assert(!re.test(text), file + ' failed purity rule ' + re)
    for (const [url] of text.matchAll(/https?:\/\/[^\s"'<>`\\]*/gi))
      assert(url === sdk || url === 'http://www.w3.org/2000/svg', file + ' unapproved URL')
    if (!local) assert.doesNotMatch(text, /__CG_STATE__|render_game_to_text|advanceTime/)
    assert.doesNotMatch(text, /navigator\s*\.\s*(?:canShare|share)|SHARE CARD|data-act=["']share["']|assets\//i)
    if (basic) assert.doesNotMatch(text, /requestAd|gift\.\w|GRANT_VIDEO|REVIVE_RUN|GRANT_GROWTH/)
  }
}

// Rewrite selected literals and SDK member names, never text inside templates,
// object keys or regular expressions. Decode once, outside the frame loop.
function protect(source) {
  const values = [],
    edits = []
  const sensitive =
    /^(?:\.?crazygames\.com|crazygames_h5|Available only on CrazyGames|localhost|127\.0\.0\.1|reellegion[.-].*|rl\.preferences|loadingStart|loadingStop|gameplayStart|gameplayStop|happytime|muteAudio|midgame|rewarded|GRANT_VIDEO|GRANT_GROWTH|REVIVE_RUN|START_RUN|START_BATTLE|RESOLVE_BATTLE|video\/|cleared|defeat)$/
  const members =
    /^(?:CrazyGames|SDK|addSettingsChangeListener|requestAd|muteAudio|getItem|setItem)$/
  const decoder = '_0x' + sha(source).slice(0, 8)
  function visit(node, parent) {
    if (!node?.type) return
    const member =
      node.type === 'MemberExpression' && !node.computed && members.test(node.property.name)
    const literal =
      node.type === 'Literal' &&
      typeof node.value === 'string' &&
      sensitive.test(node.value) &&
      !(parent?.type === 'Property' && parent.key === node)
    if (member || literal) {
      const value = member ? node.property.name : node.value
      let index = values.indexOf(value)
      if (index < 0) index = values.push(value) - 1
      const expression = decoder + '[' + index + ']'
      // Preserve parentheses around the member's object, e.g. (a || b).SDK.
      const start = member ? source.lastIndexOf('.', node.property.start) : node.start
      edits.push([start, node.end, member ? '[' + expression + ']' : '(' + expression + ')'])
    }
    for (const child of Object.values(node)) {
      if (Array.isArray(child)) child.forEach((item) => visit(item, node))
      else if (child?.type) visit(child, node)
    }
  }
  visit(classic(source))
  assert(values.includes('crazygames.com') && values.includes('Available only on CrazyGames'))
  const shift = Math.ceil(values.length / 3)
  const encoded = values.map((value, i) => {
    const buf = Buffer.from(value, 'ascii')
    for (let j = 0; j < buf.length; j++) buf[j] ^= (91 + i * 17 + j * 31) & 255
    return buf.toString('base64')
  })
  const rotated = [...encoded.slice(shift), ...encoded.slice(0, shift)]
  let end = source.length,
    tail = ''
  for (const [a, b, replacement] of edits.sort((x, y) => y[0] - x[0])) {
    assert(b <= end)
    tail = replacement + source.slice(b, end) + tail
    end = a
  }
  const prefix =
    'const ' +
    decoder +
    '=' +
    JSON.stringify(rotated) +
    '.map((_,i,a)=>Array.from(atob(a[(i+a.length-' +
    shift +
    ')%a.length]),(c,j)=>String.fromCharCode(c.charCodeAt(0)^((91+i*17+j*31)&255))).join(""));'
  const code = '(function(){"use strict";' + prefix + source.slice(0, end) + tail + '})();'
  classic(code)
  assert.doesNotMatch(code, /crazygames\.com|Available only on CrazyGames|crazygames_h5/i)
  return { code, strings: values.length, replacements: edits.length }
}

function checkPaths(files) {
  assert(files.includes('index.html') && files.length <= 150)
  assert.equal(new Set(files).size, files.length)
  for (const file of files) {
    assert(!file.includes('/'), file)
    assert(/^[\x20-\x7e]+$/.test(file) && !/\.\.|^\/|\\|:|\.DS_Store|\.map$/i.test(file), file)
  }
}
// Use the same prefixes for copied public files and runtime-generated URLs.
function flatten(text) {
  return text
    .replace(/(?:\.?\/)?assets\/audio\//g, 'audio-')
    .replace(/(?:\.?\/)?assets\/sprites\//g, 'sprite-')
    .replace(/(?:\.?\/)?assets\//g, '')
}

function flattenPublic(dir) {
  const names = new Set(readdirSync(dir))
  function move(folder) {
    for (const entry of readdirSync(join(dir, folder), { withFileTypes: true })) {
      const file = folder + '/' + entry.name
      if (entry.isDirectory()) move(file)
      else {
        const name = flatten(file)
        assert(entry.isFile() && !name.includes('/') && !names.has(name), file)
        names.add(name)
        renameSync(join(dir, file), join(dir, name))
      }
    }
    rmdirSync(join(dir, folder))
  }
  move('assets')
  return readdirSync(dir, { withFileTypes: true }).map((entry) => {
    assert(entry.isFile(), entry.name)
    return entry.name
  }).sort()
}

async function compile(dir, basic, local) {
  process.env.VITE_CHANNEL = 'crazygames_h5'
  process.env.VITE_CG_BASIC = basic ? '1' : '0'
  process.env.VITE_CG_ALLOW_LOCALHOST = local ? '1' : '0'
  const result = await build({ configLoader: 'runner', build: { outDir: dir } })
  const chunks = result.output.filter((o) => o.type === 'chunk')
  assert.equal(chunks.length, 1)
  const locales = Object.keys(chunks[0].modules).filter((id) => /\/i18n\/.*\.json$/.test(id))
  assert.deepEqual(
    locales.map((id) => id.split('/').pop()),
    ['en.json'],
  )
  const files = flattenPublic(dir)
  checkPaths(files)
  for (const name of ['icon-1024.png', 'favicon.png', 'arena-bg.webp', 'shop-bg.webp']) assert(files.includes(name))
  assert(!files.some((file) => /taptap/i.test(file)))
  for (const file of files.filter((name) => /\.(html|css|js)$/.test(name))) {
    const path = join(dir, file)
    const source = flatten(readFileSync(path, 'utf8'))
    for (const [url] of source.replaceAll(sdk, '').matchAll(/[\w./-]+\.(?:webp|png|wav|css|js)\b/g))
      assert(files.includes(url.replace(/^\.\//, '')), file + ' references ' + url)
    writeFileSync(path, source)
  }
  const html = readFileSync(join(dir, 'index.html'), 'utf8')
  assert(
    html.includes('<script src="' + sdk + '"></script>') &&
      html.includes('<script defer src="./' + chunks[0].fileName + '">'),
  )
  assert.doesNotMatch(html, /modulepreload|type="module"/i)
  const path = join(dir, chunks[0].fileName)
  const { code } = await transform(readFileSync(path, 'utf8'), {
    target: 'es2017',
    minify: true,
    drop: ['console', 'debugger'],
    legalComments: 'none',
    sourcemap: false,
  })
  scan(path, code, basic, local)
  const protectedScript = protect(code)
  writeFileSync(path, protectedScript.code)
  const manifest = files.map((file) => {
    const bytes = readFileSync(join(dir, file))
    if (/\.(html?|[cm]?js|css|svg|txt|json)$/i.test(file))
      scan(file, bytes.toString(), basic, local)
    return { file, bytes: bytes.length, sha256: sha(bytes) }
  })
  const bytes = manifest.reduce((n, m) => n + m.bytes, 0)
  assert(bytes <= 20_000_000)
  return {
    dir,
    basic,
    local,
    bytes,
    files: files.length,
    nested: 0,
    maps: 0,
    forbidden: 0,
    locales: ['en'],
    es2017: true,
    encoded: protectedScript.strings,
    replacements: protectedScript.replacements,
    manifest,
  }
}

mkdirSync('dist', { recursive: true })
const tmp = mkdtempSync(resolve('dist/.cg-'))
const report = { passed: false, builds: [] }
try {
  for (const args of [
    ['dist-crazygames-basic', true, false],
    ['dist-crazygames-qa', true, true],
    ['dist-crazygames-full-qa', false, true],
  ])
    report.builds.push(await compile(...args))
  const release = report.builds[0]
  const zip = join(tmp, 'basic.zip')
  const paths = release.manifest.map((m) => m.file)
  execFileSync('zip', ['-Xq', zip, ...paths], { cwd: release.dir })
  const entries = execFileSync('unzip', ['-Z1', zip], { encoding: 'utf8' }).trimEnd().split('\n')
  checkPaths(entries)
  assert.deepEqual(entries, paths)
  execFileSync('unzip', ['-q', zip, '-d', tmp])
  for (const m of release.manifest)
    assert.equal(sha(readFileSync(join(tmp, m.file))), m.sha256, m.file)
  const bytes = readFileSync(zip)
  assert(bytes.length <= 20_000_000)
  report.zip = {
    path: archive,
    bytes: bytes.length,
    sha256: sha(bytes),
    files: entries.length,
    nested: 0,
    maps: 0,
    verifiedContents: true,
  }
  renameSync(zip, archive)
  report.passed = true
  console.log(report.zip)
} catch (error) {
  report.error = error.message
  throw error
} finally {
  rmSync(tmp, { recursive: true, force: true })
  writeFileSync(reportPath, JSON.stringify(report, null, 2))
}
