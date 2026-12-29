import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdirSync } from 'node:fs'
import { withGame, openGame, sdkPath, shots, check } from './playgama-browser.mjs'
import { zip, sha256, sdkUrl, json } from './playgama-common.mjs'

const report = { zip, sha256: sha256(zip), passed: false, scenarios: [] }
const negative = process.argv.includes('--negative')
const record = async (g, name, details = {}) => {
  const { size, steps, errors, touch } = g
  if (!g.real) details.events = await g.log()
  await g.page.close()
  assert.deepEqual(errors, [])
  report.scenarios.push({ name, size, touch, steps, errors, ...details })
  console.log('PASS', name, size)
}
const has = async (g, ...event) =>
  assert(
    (await g.log()).some((e) => JSON.stringify(e) === JSON.stringify(event)),
    JSON.stringify(event),
  )
const audio = async (g, muted, paused = false) => {
  await g.page.waitForFunction(
    ([mute, pause]) =>
      qa.buses.length === 2 &&
      qa.buses.every((g) => (mute ? g.gain.value === 0 : g.gain.value > 0)) &&
      qa.audio.state === (pause ? 'suspended' : 'running') &&
      document.querySelector('main').inert === pause,
    [muted, paused],
    { timeout: 3000 },
  )
}
async function ad(g, cmd, placement, outcome = 'success') {
  const { emit, click } = g
  const before = g.profile()
  const count = (await g.log()).length
  await click(cmd)
  assert.deepEqual(
    (await g.log()).slice(count).find((e) => e[0] === 'showRewarded'),
    ['showRewarded', placement],
  )
  await emit('rewarded', 'opened')
  await audio(g, true, true)
  if (outcome !== 'early') await emit('rewarded', 'rewarded')
  assert.deepEqual(g.profile(), before)
  await emit('rewarded', outcome === 'failed' ? 'failed' : 'closed')
  await emit('rewarded', 'closed')
  await audio(g, false)
  if (outcome !== 'success') {
    assert.deepEqual(g.profile(), before)
    await g.page.waitForSelector('output:not([hidden]):not(:empty)')
  } else assert.equal(g.profile().meta.adCount, (before.meta.adCount || 0) + 1)
}

async function matrix(env, width, height) {
  const g = await openGame(env, width, height, { touch: width < 900, audio: false, paused: true })
  const { page, click, emit, profile, button, log } = g
  const init = await log()
  assert.deepEqual(
    init.filter((e) => !['flush', 'set'].includes(e[0])),
    [
      ['initialize', 'javascript', '1.0.0'],
      ['progress', 50, false],
      ['get', ['reellegion.v1', 'rl.preferences', 'rl.lang.playgama'], false],
      ['progress', 100, true],
      ['game_ready'],
    ],
  )
  assert(!('rl.lang.playgama' in g.storage))
  assert(await page.locator('main').evaluate((e) => e.inert))
  await emit('pause', false)
  await check(g, 'home', width === 1280 || width === 390)
  await click('settings')
  await audio(g, true)
  await check(g, 'settings', width === 844)
  await emit('audio', true)
  await audio(g, false)
  const slider = page.locator('[data-setting=bgm]')
  await slider.click()
  await page.evaluate(() => {
    window.keys = []
    window.addEventListener('keydown', (e) => keys.push(e.defaultPrevented))
    window.addEventListener('contextmenu', (e) => (window.guarded = e.defaultPrevented))
  })
  const start = Number(await slider.getAttribute('aria-valuenow'))
  await slider.press('ArrowRight')
  assert.equal(Number(await slider.getAttribute('aria-valuenow')), start + 5)
  for (const arrow of ['ArrowUp', 'ArrowLeft', 'ArrowDown']) await slider.press(arrow)
  await page.mouse.click(10, 10, { button: 'right' })
  assert.deepEqual(await page.evaluate(() => [...keys, window.guarded, scrollY]), [
    true,
    true,
    true,
    true,
    true,
    0,
  ])
  await page.locator('[data-setting=mute]').click()
  await audio(g, true)
  await emit('audio', false)
  await page.locator('[data-setting=mute]').click()
  await audio(g, true)
  await emit('audio', true)
  await audio(g, false)
  await click('close')
  await click('benefits')
  await check(g, 'gifts', width === 390)
  for (const outcome of ['early', 'failed', 'success']) await ad(g, 'supply', 'supply', outcome)
  assert.equal(profile().meta.shards, 30)
  await click('close')
  await click('play')
  await has(g, 'gameplay_started')
  await has(g, 'level_started', { world: '1', level: '1' })
  await check(g, 'prepare', width < 900)
  await click('spin')
  await g.wait('.arrows.show')
  await page.waitForSelector('.banner', { state: 'detached' })
  await check(g, 'summon', true)
  await click('nudge:1:-1')
  await click('bench:0')
  await click('cell:5')
  assert.equal(profile().army[0].xp, 1)
  await click('speed')
  await click('speed')
  await click('battle')
  await g.wait('.combat')
  await emit('pause', true)
  await audio(g, true, true)
  const frozen = () => page.locator('main canvas').evaluate((c) => c.toDataURL())
  const frame = await frozen()
  await page.keyboard.press('Space')
  await page.waitForTimeout(220)
  assert((await frozen()) === frame)
  await has(g, 'gameplay_stopped')
  await emit('audio', false)
  await emit('pause', false)
  await audio(g, true)
  await emit('audio', true)
  await audio(g, false)
  await check(g, 'combat', width === 1280)
  await page.waitForFunction(() => qa.log.some(([k]) => k === 'showInterstitial'))
  await has(g, 'showInterstitial', 'wave_clear')
  await has(g, 'level_completed', { world: '1', level: '1' })
  await emit('interstitial', 'opened')
  await audio(g, true, true)
  await emit('pause', true)
  await emit('interstitial', 'closed')
  await audio(g, true, true)
  await emit('pause', false)
  await audio(g, false)
  await has(g, 'level_started', { world: '1', level: '2' })
  assert.equal(profile().wave, 2)
  await click('shop')
  await check(g, 'shop', width === 844)
  await click('close')
  const flushes = (await log()).filter((e) => e[0] === 'flush').length
  await click('pause')
  assert.equal((await log()).filter((e) => e[0] === 'flush').length, flushes + 1)
  await check(g, 'pause', width === 1024)
  await click('resume')
  const length = (await log()).length
  await page.evaluate(() => window.dispatchEvent(new Event('pagehide')))
  assert.deepEqual((await log()).slice(length), [['flush']])
  const before = profile(),
    events = await log()
  assert.equal(events.filter((e) => e[0] === 'game_ready').length, 1)
  await g.boot(true)
  await emit('pause', false)
  await emit('audio', true)
  await click('continue')
  await check(g, 'continued')
  assert.equal(
    await page
      .locator('.progress')
      .innerText()
      .then((t) => t.trim()),
    'WAVE 2 / 20',
  )
  assert.equal(await page.locator('.wallet').innerText(), before.gold + 'G')
  await click('pause')
  assert.equal(Number(await slider.getAttribute('aria-valuenow')), start)
  await click('home')
  await record(g, 'real-input', {
    beforeReload: events,
    pausedFrameStable: true,
    guards: true,
    reloadWave: before.wave,
  })
}

async function locales(env) {
  for (const [language, expected, label] of [
    ['ja-JP', 'ja', 'プレイ'],
    ['zh-CN', 'zh-Hans', '开始游戏'],
    ['zh-HK', 'zh-Hant', '開始遊戲'],
  ]) {
    const g = await openGame(env, 1280, 720, { language, rewarded: false })
    const { page, button, click, storage } = g
    assert.equal(await page.getAttribute('html', 'lang'), expected)
    assert((await button('play').innerText()).includes(label))
    await check(g, expected, true)
    assert.equal(await button('benefits').count(), 0)
    assert(!('rl.lang.playgama' in storage))
    if (language === 'ja-JP') {
      await page.evaluate(() => (bridge.advertisement.isRewardedSupported = true))
      await click('benefits')
      await g.wait('[data-act=supply]')
      await page.evaluate(() => (bridge.advertisement.isRewardedSupported = false))
      await page.waitForSelector('[data-act=supply]', { state: 'detached' })
      await click('close')
      await click('settings')
      const select = page.locator('dialog[open] #language')
      const codes = await select.locator('option').evaluateAll((nodes) => nodes.map((n) => n.value))
      assert.deepEqual(codes, [
        'en',
        'zh-Hant',
        'zh-Hans',
        'ja',
        'ko',
        'de',
        'fr',
        'es',
        'pt-BR',
        'it',
      ])
      for (const code of codes) {
        await select.selectOption(code)
        assert.equal(await page.getAttribute('html', 'lang'), code)
        await check(g, 'manual-' + code)
      }
      assert.equal(storage['rl.lang.playgama'], 'it')
      await g.boot(true)
      assert.equal(await page.getAttribute('html', 'lang'), 'it')
    }
    await record(g, 'locale ' + language)
  }
}

// Exercise late-game paths with an existing Bridge save. All decisions, battles
// and grants below go through the release UI and the unmodified simulation.
async function endgame(env, victory, width, height) {
  const data = { wave: 20, phase: 'prepare', meta: { runs: 1 }, gold: 0, nudges: 0, spins: 2 }
  if (victory) {
    const { tsImport } = await import('tsx/esm/api')
    const { play } = await tsImport('../scripts/bots.ts', import.meta.url)
    const { army, manuals, coreIds, relicIds, decreeIds } = play(2, 'wide').s
    Object.assign(data, { army, manuals, coreIds, relicIds, decreeIds })
  }
  const g = await openGame(env, width, height, {
    storage: { 'reellegion.v1': JSON.stringify(data) },
    touch: width < 900,
  })
  const { click, profile, page, emit } = g
  await click('continue')
  await check(g, 'low-resources', true)
  await ad(g, 'gold', 'bonus_gold')
  assert.equal(profile().gold, 12)
  await ad(g, 'refill', 'refill')
  assert.equal(profile().nudges, 2)
  await click('speed')
  await click('speed')
  await click('battle')
  await g.wait('.result')
  const result = profile()
  assert.equal(result.phase, victory ? 'cleared' : 'defeat')
  await check(g, victory ? 'victory' : 'defeat', true)
  await has(g, victory ? 'level_completed' : 'level_failed', { world: '4', level: '20' })
  if (victory) await has(g, 'player_got_achievement')
  await ad(g, 'bonus', 'double_shards')
  assert.equal(profile().meta.shards, result.meta.shards + result.report.shards)
  assert.equal(await g.button('bonus').count(), 0)
  if (!victory) {
    await ad(g, 'revive', 'revive')
    assert.equal(profile().hearts, 1)
    assert.equal(profile().phase, 'prepare')
    await click('battle')
    await g.wait('.result')
    assert.equal(await g.button('revive').count(), 0)
  }
  await click(victory ? 'home' : 'again')
  await has(g, 'showInterstitial', 'run_end')
  await emit('interstitial', 'opened')
  await audio(g, true, true)
  await emit('interstitial', 'closed')
  await audio(g, false)
  await g.wait(victory ? '.home' : '.prepare')
  if (!victory) assert.equal(profile().wave, 1)
  await record(g, victory ? 'clear and home' : 'defeat, revive and retry', {
    fixture: 'wave 20 Bridge save',
  })
}

async function smoke(env) {
  const g = await openGame(env, 1280, 720, { real: true })
  const sdk = await g.page.evaluate(() => ({
    version: bridge.version,
    initialized: bridge.isInitialized,
    platform: bridge.platform.id,
    overlay: window.overlayEvents,
    mocked: !!window.qa,
  }))
  assert.equal(sdk.version, '2.5.3')
  assert(sdk.initialized && !sdk.mocked)
  assert.deepEqual(sdk.overlay, ['shown', 'removed'])
  assert.deepEqual(g.config, [200])
  assert.deepEqual(g.requests, [sdkUrl])
  await check(g, 'sdk-home')
  await g.click('play')
  await g.click('spin')
  await g.wait('.arrows.show')
  await g.page.waitForSelector('.banner', { state: 'detached' })
  await check(g, 'sdk-game', true)
  await record(g, 'real SDK', { sdk, config: g.config, sdkSHA256: sha256(sdkPath) })
}

mkdirSync(shots, { recursive: true })
if (negative) {
  await withGame(async (env) => {
    const g = await openGame(env, 1280, 720)
    assert.equal(
      await g.page.locator('html').getAttribute('lang'),
      'deliberately-wrong',
      'negative locale assertion',
    )
  })
} else {
  try {
    const red = spawnSync(process.execPath, [process.argv[1], '--negative'], { encoding: 'utf8' })
    assert.equal(red.status, 1, red.stderr)
    assert.match(red.stderr, /AssertionError.*negative locale assertion/)
    report.negativeExit = red.status
    await withGame(async (env) => {
      const runs = await Promise.allSettled(
        [
          [1280, 720],
          [1024, 600],
          [390, 844],
          [844, 390],
        ].map((pair) => matrix(env, ...pair)),
      )
      for (const r of runs) if (r.status === 'rejected') console.error(r.reason)
      assert(runs.every((r) => r.status === 'fulfilled'))
      await locales(env)
      await endgame(env, false, 390, 844)
      await endgame(env, true, 844, 390)
      if (sdkPath || process.argv.includes('--require-real-sdk')) await smoke(env)
    })
    const steps = report.scenarios.flatMap((s) => s.steps)
    report.summary = {
      scenes: steps.length,
      errors: report.scenarios.flatMap((s) => s.errors).length,
      layoutIssues: steps.flatMap((s) => s.issues).length,
      screenshots: steps.filter((s) => s.shot).length,
    }
    report.passed = true
  } finally {
    json('qa/playgama-verify-report.json', report)
  }
}
