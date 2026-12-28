import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync, writeFileSync } from 'node:fs'
import { setTimeout as sleep } from 'node:timers/promises'
import { act, launchBrowser, serve, state } from './crazygames-browser.mjs'

const dir = 'dist-crazygames-qa'
const build = JSON.parse(readFileSync('dist/crazygames-build-report.json'))
const script = build.builds.find((b) => b.dir === dir).manifest.find((m) => m.file.endsWith('.js'))
assert(build.passed && script)
assert.equal(
  createHash('sha256')
    .update(readFileSync(dir + '/' + script.file))
    .digest('hex'),
  script.sha256,
)
const browser = await launchBrowser()
const server = await serve(dir)
const viewport = { width: 1280, height: 720 }
const errors = [],
  checkpoints = []
const counts = {
  cycles: 0,
  restarts: 0,
  spins: 0,
  fusions: 0,
  promotions: 0,
  decrees: 0,
  shrines: 0,
}
const report = {
  passed: false,
  chrome: browser.version(),
  viewport,
  dir,
  script,
  zipSha256: build.zip.sha256,
  sdk: 'local v3 stub with sessionStorage',
  checkpoints,
  counts,
  errors,
}
const save = () => writeFileSync('qa/crazygames-soak.json', JSON.stringify(report, null, 2) + '\n')
const page = await browser.newPage({ viewport })
page.setDefaultTimeout(8000)
page.on('pageerror', (e) => errors.push('pageerror: ' + e.message))
page.on('console', (m) => {
  if (m.type() === 'error') errors.push('console.error: ' + m.text())
})
page.on('requestfailed', (r) => errors.push('requestfailed: ' + r.url()))
page.on('response', (r) => {
  if (r.status() >= 400) errors.push(r.status() + ' ' + r.url())
})
page.on('crash', () => errors.push('page crashed'))
page.on('download', () => errors.push('unexpected download'))

const cdp = await page.context().newCDPSession(page)
async function metrics() {
  const { metrics } = await cdp.send('Performance.getMetrics')
  const { JSHeapUsedSize, Nodes, JSEventListeners } = Object.fromEntries(
    metrics.map(({ name, value }) => [name, value]),
  )
  assert(JSHeapUsedSize > 0 && Nodes > 0 && JSEventListeners > 0)
  return { JSHeapUsedSize, Nodes, JSEventListeners }
}

let start
const elapsed = () => (performance.now() - start) / 1000
async function record(minute, s) {
  const elapsedSeconds = Number(elapsed().toFixed(3))
  const raw = await metrics()
  await cdp.send('HeapProfiler.collectGarbage')
  const collected = await metrics()
  const frameMs = await page.evaluate(async () => {
    const frame = () => new Promise((resolve) => requestAnimationFrame(resolve))
    const first = await frame()
    let last
    for (let i = 0; i < 30; i++) last = await frame()
    return Number(((last - first) / 30).toFixed(3))
  })
  const row = {
    minute,
    elapsedSeconds,
    ...counts,
    mode: s.mode,
    wave: s.wave,
    spinning: s.spinning,
    ...collected,
    raw,
    frameMs,
    errors: [...errors],
  }
  checkpoints.push(row)
  console.log(row)
  save()
  assert(frameMs > 0 && Number.isFinite(frameMs))
  assert(elapsedSeconds >= minute * 60 && elapsedSeconds < minute * 60 + 5)
  if (minute) {
    const previous = checkpoints.at(-2)
    for (const key of ['cycles', 'restarts', 'spins'])
      assert(row[key] > previous[key], key + ' stalled')
  }
}

// Poll only the read-only QA snapshot. A cycle ends when combat actually resolves.
async function play() {
  let spins = 0,
    fighting = false,
    lastAction = performance.now()
  while (checkpoints.length < 4) {
    const s = await state(page)
    if (fighting && s.mode !== 'combat') {
      counts.cycles++
      fighting = false
      spins = 0
    }
    const minute = checkpoints.length * 10
    if (elapsed() >= minute * 60) await record(minute, s)
    assert.deepEqual(errors, [])
    if (minute === 30 && checkpoints.length === 4) break
    assert(performance.now() - lastAction < 60000, 'no progress in ' + s.mode)
    if (s.spinning || s.mode === 'combat') {
      await sleep(100)
      continue
    }
    lastAction = performance.now()
    if (s.mode === 'defeat' || s.mode === 'cleared') {
      assert.equal(
        await page
          .locator('[data-act=share],[data-act=card],#hideSeed,.rewards .row:empty')
          .count(),
        0,
      )
      await act(page, 'again')
      const next = await state(page)
      assert.equal(next.mode, 'prepare')
      assert.equal(next.wave, 1)
      counts.restarts++
      if (counts.restarts === 1 || counts.restarts % 10 === 0)
        console.log('T+', Math.floor(elapsed()), counts)
    } else if (s.mode === 'decree' || s.mode === 'shrine') {
      await page
        .locator('dialog[open] [data-act^="' + s.mode + ':"]:enabled')
        .first()
        .click()
      assert.notEqual((await state(page)).mode, s.mode)
      if (s.mode === 'decree') counts.decrees++
      else counts.shrines++
    } else {
      assert.equal(s.mode, 'prepare')
      const pending = s.army.filter((u) => u.level >= 3 && !u.promotionId).length
      if (pending) {
        await page.locator('dialog[open] [data-act^="promote:"]').first().click()
        assert.equal(
          (await state(page)).army.filter((u) => u.level >= 3 && !u.promotionId).length,
          pending - 1,
        )
        counts.promotions++
      } else if (s.tutorial === 'nudge') {
        await act(page, 'nudge:1:-1')
        assert.notEqual((await state(page)).tutorial, 'nudge')
      } else if (s.bench.length) {
        const target = s.army[0]
        await act(page, 'bench:0')
        await act(page, 'cell:' + (target.row * 3 + target.col))
        assert.equal((await state(page)).bench.length, s.bench.length - 1)
        counts.fusions++
      } else if (spins < 2 && (await page.locator('[data-act=spin]').isEnabled())) {
        await page.keyboard.press('Space')
        assert.equal((await state(page)).spinning, true)
        counts.spins++
        spins++
      } else {
        await page.keyboard.press('Enter')
        assert.equal((await state(page)).mode, 'combat')
        fighting = true
      }
    }
  }
}

try {
  // Substitute only the external SDK. Keep native RNG, clock, RAF and all game storage untouched.
  await page.route('https://sdk.crazygames.com/crazygames-sdk-v3.js', (route) =>
    route.fulfill({
      contentType: 'text/javascript',
      body: `window.CrazyGames = { SDK: {
      async init() {}, environment: 'local', data: sessionStorage,
      game: { settings: { muteAudio: false }, addSettingsChangeListener() {},
        loadingStart() {}, loadingStop() {}, gameplayStart() {}, gameplayStop() {}, happytime() {} }
    } }`,
    }),
  )
  await cdp.send('Performance.enable')
  await page.goto(server.url + '?useLocalSdk=true')
  await act(page, 'play')
  assert.equal((await state(page)).mode, 'prepare')
  await act(page, 'speed')
  await act(page, 'speed')
  assert.equal(await page.locator('[data-act=speed]').innerText(), '3×')
  report.startedAt = new Date().toISOString()
  start = performance.now()
  await play()
  assert.deepEqual(
    checkpoints.map((p) => p.minute),
    [0, 10, 20, 30],
  )
  assert(counts.restarts >= 10 && counts.fusions > 0 && counts.promotions > 0)
  // Allow live scene differences and JIT warm-up, but bound retained growth after GC.
  for (const p of checkpoints.slice(1)) {
    assert(p.Nodes <= checkpoints[0].Nodes + 1000, 'retained DOM growth')
    assert(p.JSEventListeners <= checkpoints[0].JSEventListeners + 40, 'retained listener growth')
    assert(
      p.JSHeapUsedSize <= checkpoints[0].JSHeapUsedSize + 8 * 1024 * 1024,
      'retained heap growth',
    )
  }
  assert.deepEqual(errors, [])
  report.passed = true
} catch (e) {
  report.failure = e.message
  throw e
} finally {
  report.finishedAt = new Date().toISOString()
  save()
  await browser.close()
  server.close()
}
