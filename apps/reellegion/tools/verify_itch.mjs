import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { createServer } from 'node:http'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { extname, join } from 'node:path'
import { chromium } from 'playwright-core'
import { archive, bundle, dist, pack, prepare, verifyZip } from './build_itch.mjs'

prepare()
const tmp = mkdtempSync(join(dist, 'verify-'))
const evidence = join(dist, 'qa-evidence')
mkdirSync(evidence, { recursive: true })
const mount = '/html/9999999/'
const report = { passed: false, mount, rejected: [], runs: [] }
const viewports = [
  ['desktop_1280', 1280, 720, false],
  ['laptop_1024', 1024, 600, false],
  ['mobile_390', 390, 844, true],
]
const production = join(tmp, 'production')
const mime = {
  '.js': 'text/javascript',
  '.html': 'text/html',
  '.css': 'text/css',
  '.webp': 'image/webp',
  '.wav': 'audio/wav',
  '.png': 'image/png',
}
let browser, origin, qa

function negativeTests() {
  for (const [id, path, body, reason] of [
    ['missing-index', 'nested/index.html', '<main></main>', /missing root index.html/],
    [
      'qa-leak',
      'index.html',
      '<script>window.render_game_to_text=1</script>',
      /forbidden render_game_to_text/,
    ],
    ['absolute', 'index.html', '<script src="/assets/a.js"></script>', /absolute \/assets\//],
  ]) {
    const dir = join(tmp, id)
    mkdirSync(join(dir, 'nested'), { recursive: true })
    writeFileSync(join(dir, path), body)
    pack(dir, dir + '.zip')
    assert.throws(() => verifyZip(dir + '.zip'), reason)
    report.rejected.push(id)
    console.log('Rejected', id)
  }
}

const server = createServer((req, res) => {
  const path = new URL(req.url, origin).pathname
  res.setHeader('Access-Control-Allow-Origin', '*') // opaque sandbox module and audio requests
  res.setHeader('Cache-Control', 'no-store')
  if (path === mount + 'frame.html') {
    res.setHeader('Content-Type', 'text/html')
    return res.end(
      '<link rel="icon" href="./favicon.png"><style>*{margin:0;border:0}iframe{display:block;width:1280px;height:720px}</style><iframe sandbox="allow-scripts" src="./index.html"></iframe>',
    )
  }
  const rel = path.slice(mount.length) || 'index.html'
  try {
    if (!path.startsWith(mount) || !/^[\w./-]+$/.test(rel) || rel.includes('..')) throw Error()
    const data = readFileSync(rel.startsWith('qa/') ? join(qa, rel.slice(3)) : join(production, rel))
    res.setHeader('Content-Type', mime[extname(rel)] || 'application/octet-stream')
    res.end(data)
  } catch {
    res.writeHead(404).end()
  }
})

async function run([id, width, height, touch], kind) {
  const isQA = kind === 'qa',
    sandbox = kind === 'sandbox'
  const log = {
    id,
    kind,
    width,
    height,
    input: touch ? 'touch' : 'mouse',
    consoleErrors: [],
    pageErrors: [],
    httpErrors: [],
    failed: [],
    outside: [],
    requests: 0,
    links: [],
    actions: [],
    screenshots: [],
  }
  report.runs.push(log)
  // Embed a 1280x720 frame in a taller host, as on a game page. Capture only the frame.
  const page = await browser.newPage({
    locale: 'en-US',
    viewport: { width, height: sandbox ? height + 240 : height },
    hasTouch: touch,
    isMobile: touch,
    deviceScaleFactor: 1,
  })
  page.setDefaultTimeout(15000)
  page.on('console', (m) => {
    if (m.type() === 'error') log.consoleErrors.push(m.text())
  })
  page.on('pageerror', (e) => log.pageErrors.push(e.message))
  page.on('response', (r) => {
    if (r.status() >= 400) log.httpErrors.push([r.status(), r.url()])
  })
  page.on('requestfailed', (r) => log.failed.push([r.url(), r.failure()?.errorText]))
  const base = origin + mount + (isQA ? 'qa/' : '')
  await page.route('**/*', (route) => {
    const url = route.request().url()
    log.requests++
    if (url.startsWith(base)) return route.continue()
    log.outside.push(url)
    return route.abort()
  })
  const clean = () => {
    for (const key of ['consoleErrors', 'pageErrors', 'httpErrors', 'failed', 'outside'])
      assert.deepEqual(log[key], [], kind + ' ' + id + ' ' + key + ' ' + JSON.stringify(log[key]))
  }
  try {
    await page.goto(base + (sandbox ? 'frame.html' : isQA ? 'index.html' : ''), {
      waitUntil: 'networkidle',
    })
    const f = sandbox ? page.frames().find((frame) => frame.parentFrame()) : page.mainFrame()
    assert.deepEqual(await f.evaluate(() => [innerWidth, innerHeight]), [width, height])
    const act = (key) => f.locator(`[data-act="${key}"]:visible`).first()
    const press = async (key) => {
      clean()
      const target = act(key)
      if (touch) await target.tap()
      else await target.click()
      log.actions.push(key)
      if (sandbox) await page.waitForTimeout(150)
    }
    const shot = async (label) => {
      const file = [kind, id, label].join('_') + '.png'
      const path = join(evidence, file)
      if (!touch) await page.mouse.move(width - 2, height - 2)
      const buffer = await page.screenshot({ path, scale: 'css', clip: { x: 0, y: 0, width, height } })
      const [w, h, variance] = JSON.parse(
        execFileSync(process.env.PYTHON || '/usr/bin/python3', [
          '-c',
          `
from PIL import Image, ImageStat
import json, sys
im = Image.open(sys.argv[1])
print(json.dumps([*im.size, ImageStat.Stat(im.convert('L')).var[0]]))
`,
          path,
        ]),
      )
      assert.deepEqual([w, h], [width, height])
      assert(variance > 300, file + ' low luma variance')
      log.screenshots.push({ file, variance, sha256: createHash('sha256').update(buffer).digest('hex') })
    }
    const state = () => f.evaluate(() => JSON.parse(window.render_game_to_text()))
    const saved = () => f.evaluate(() => JSON.parse(localStorage.getItem('reellegion.v1')))
    const noStore = async () => {
      assert.equal(
        await f
          .locator(
            '[data-act="treasury"],[data-act="benefits"],[data-act="restore"],[data-act^="purchase:"]',
          )
          .count(),
        0,
      )
      assert.doesNotMatch(await f.locator('body').innerText(), /♛|🎁|Treasury|Restore Purchases|TapTap/i)
    }
    const link = async (selector, label, href) => {
      const a = f.locator(selector).getByRole('link', { name: label, exact: true })
      await a.waitFor()
      assert.equal(await a.getAttribute('href'), href)
      log.links.push({ selector, label, href })
      assert.equal(await a.getAttribute('target'), '_blank')
      assert.equal(await a.getAttribute('rel'), 'noopener noreferrer')
      assert(
        await a.evaluate((el) => {
          const r = el.getBoundingClientRect()
          return (
            r.left >= 0 &&
            r.right <= innerWidth &&
            r.top >= 0 &&
            r.bottom <= innerHeight &&
            el.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2))
          )
        }),
        label + ' not reachable',
      )
    }
    const storeLink = (selector) =>
      link(selector, 'iOS App Store ↗', 'https://apps.apple.com/app/id6849845120')
    clean()
    await act('play').waitFor()
    log.hooks = await f.evaluate(() => [typeof window.render_game_to_text, typeof window.advanceTime])
    assert.deepEqual(log.hooks, Array(2).fill(isQA ? 'function' : 'undefined'))
    assert.equal(await f.locator('html').getAttribute('lang'), 'en')
    assert.match(await act('play').innerText(), /PLAY/)
    if (isQA) assert.equal((await state()).mode, 'home')
    await noStore()
    await shot('title')
    await press('settings')
    await noStore()
    assert.equal(await f.locator('#language').inputValue(), 'en')
    await storeLink('dialog')
    await link('dialog', 'Privacy Policy ↗', 'https://256btc.com/privacy/')
    await shot('settings_ios')
    await press('close')
    if (sandbox) {
      log.storage = await f.evaluate(() => {
        try {
          localStorage.getItem('reellegion.v1')
        } catch (e) {
          return e.name
        }
      })
      assert.equal(log.storage, 'SecurityError')
      log.writeStorage = await f.evaluate(() => {
        try {
          localStorage.setItem('itch-probe', '1')
        } catch (e) {
          return e.name
        }
      })
      assert.equal(log.writeStorage, 'SecurityError')
      await press('tree')
      await press('claim')
      assert(await act('claim').isDisabled())
      await press('close')
    }
    await press('play')
    if (isQA) assert.equal((await state()).tutorial, 'spin')
    await press('spin')
    if (isQA) assert((await state()).spinning)
    await act('nudge:1:-1').waitFor()
    if (isQA) assert.equal((await state()).tutorial, 'nudge')
    await press('nudge:1:-1')
    await act('bench:0').waitFor()
    const summoned = sandbox ? null : await (isQA ? state() : saved())
    const xp = summoned && (summoned.bench[0].unitId === summoned.army[0].unitId ? 2 : 1)
    if (summoned) assert.equal(summoned.bench.length, 2)
    await f.locator('.banner').waitFor({ state: 'detached' })
    await f.locator('.goldPop').waitFor({ state: 'detached' })
    await shot('reel')
    await press('bench:0')
    await f.locator('.picked[data-act="bench:0"]').waitFor()
    await press('cell:5')
    await f.locator('[data-act="bench:1"]').waitFor({ state: 'detached' })
    assert(await act('bench:0').isVisible())
    if (isQA) {
      const s = await state()
      assert.equal(s.tutorial, 'battle')
      assert.equal(s.army[0].xp, xp)
      log.merged = s.army[0]
    }
    await press('battle')
    await f.locator('.combat').waitFor()
    if (isQA) assert.equal((await state()).mode, 'combat')
    if (!sandbox) {
      await press('pause')
      const before = await saved()
      assert.equal(before.phase, 'combat')
      assert.equal(before.army[0].xp, xp)
      await page.reload({ waitUntil: 'networkidle' })
      await press('continue')
      await f.locator('.combat').waitFor()
      assert.deepEqual(await saved(), before)
      if (isQA) {
        const s = await state()
        assert.equal(s.mode, 'combat')
        assert.deepEqual(s.army, before.army)
      }
      log.resumed = { wave: before.wave, battleSeed: before.battleSeed, xp: before.army[0].xp }
    }
    await page.waitForTimeout(width === 1280 ? 780 : 450)
    await f.locator('.combat').waitFor()
    await shot('battle')
    // Normal in-game speed controls only. Keep the starter army until the run ends.
    await press('speed')
    await press('speed')
    for (let turn = 0; turn < 50; turn++) {
      await f.locator('.combat').waitFor({ state: 'detached', timeout: 35000 })
      if (await f.locator('.result').count()) break
      if (turn === 0) {
        await f.locator('.prepare').waitFor()
        assert.match(await f.locator('.progress').innerText(), /WAVE 2\b/i)
        if (touch) await shot('formation')
      }
      const choice = f
        .locator('dialog[open] :is([data-act^="shrine:"],[data-act^="decree:"]):enabled')
        .first()
      if (await choice.count()) {
        await press(await choice.getAttribute('data-act'))
        continue
      }
      await press('battle')
      await f.locator('.combat').waitFor()
    }
    await f.locator('.result').waitFor()
    log.result = await f.locator('.rewards h2').textContent()
    assert.match(log.result, /^(DEFEAT|VICTORY)$/)
    if (isQA) assert.equal((await state()).mode, log.result === 'VICTORY' ? 'cleared' : 'defeat')
    await storeLink('.result')
    await noStore()
    await shot('summary')
    log.battles = log.actions.filter((k) => k === 'battle').length
    clean()
    console.log(kind, id, log.result, log.actions.length, 'inputs', log.requests, 'requests')
  } catch (e) {
    log.error = e.message
    console.error(kind, id, log.actions, log.consoleErrors, log.pageErrors, log.failed, e.message)
    throw e
  } finally {
    await page.close()
  }
}

try {
  negativeTests()
  report.zip = verifyZip(archive, production)
  qa = await bundle(true)
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
  origin = 'http://127.0.0.1:' + server.address().port
  browser = await chromium.launch({
    headless: true,
    args: ['--window-size=1440,960'],
    executablePath: process.env.CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  })
  report.chrome = browser.version()
  for (const kind of ['sandbox', 'production', 'qa']) {
    const cases = kind === 'sandbox' ? viewports.slice(0, 1) : viewports
    const results = await Promise.allSettled(cases.map((v) => run(v, kind)))
    for (const r of results) if (r.status === 'rejected') throw r.reason
  }
  report.minVariance = Math.min(...report.runs.flatMap((r) => r.screenshots.map((s) => s.variance)))
  report.passed = true
} finally {
  await browser?.close()
  server.close()
  rmSync(tmp, { recursive: true })
  writeFileSync(join(evidence, 'itch-verify-report.json'), JSON.stringify(report, null, 2) + '\n')
}
