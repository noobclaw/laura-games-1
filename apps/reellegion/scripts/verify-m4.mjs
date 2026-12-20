// Built-client input checks. Only the named late-game and miss fixtures inject saves.
import assert from 'node:assert/strict'
import { mkdirSync, writeFileSync } from 'node:fs'
import { chromium } from 'playwright-core'
import { preview } from 'vite'
import {
  applyAction,
  createState,
  serializeSave,
  fighter,
  shrineAt,
  blueprints,
  branches,
} from '../dist/core/reellegion.js'
const dir = 'qa/m4-shots'
mkdirSync(dir, { recursive: true })
const server = await preview({ preview: { host: '127.0.0.1', port: 0 } })
const errors = [],
  shots = [],
  rates = []
let browser
try {
  browser = await chromium.launch().catch(() => chromium.launch({ channel: 'chrome' }))
  async function open(state) {
    const p = await browser.newPage({
      viewport: { width: 844, height: 390 },
      deviceScaleFactor: 2,
      locale: 'zh-CN',
    })
    p.setDefaultTimeout(7000)
    p.on('pageerror', (e) => errors.push(e.message))
    p.on('console', (m) => {
      if (m.type() === 'error') errors.push(m.text())
    })
    if (state) state.meta.runs = 1
    await p.addInitScript(
      (save) => {
        if (save) localStorage.setItem('reellegion.v1', save)
        window.decoded = 0
        window.sounds = []
        const decode = AudioContext.prototype.decodeAudioData
        AudioContext.prototype.decodeAudioData = async function (bytes) {
          const audio = await decode.call(this, bytes)
          window.decoded++
          return audio
        }
        const start = AudioBufferSourceNode.prototype.start
        AudioBufferSourceNode.prototype.start = function (...args) {
          window.sounds.push({ loop: this.loop, duration: this.buffer.duration })
          return start.apply(this, args)
        }
      },
      state ? serializeSave(state) : null,
    )
    await p.goto(server.resolvedUrls.local[0])
    await click(p, state ? 'continue' : 'play')
    await p.waitForFunction(() => window.decoded === 18)
    return p
  }
  const click = (p, cmd) => p.click('[data-act="' + cmd + '"]')
  const snap = (p) => p.evaluate(() => JSON.parse(window.render_game_to_text()))
  const advance = (p, ms) => p.evaluate((t) => window.advanceTime(t), ms)
  async function shot(p, name) {
    await p.screenshot({ path: dir + '/' + name + '.png' })
    const { mode, tick, wave, army } = await snap(p)
    shots.push({ name, mode, wave, tick, units: army.length })
  }
  const p = await open()
  assert.equal(await p.locator('.cell[data-act^="enemy"]').count(), 4)
  assert(await p.isEnabled('[data-act=battle]'))
  await click(p, 'spin')
  await p.waitForSelector('.rolling')
  assert.deepEqual(
    await p.locator('.drum').evaluateAll((nodes) => nodes.map((n) => n.children.length)),
    [15, 15, 15],
  )
  await p.waitForTimeout(155)
  await shot(p, '01-tumbling')
  await p.waitForSelector('.rolling.hot')
  await shot(p, '02-tease')
  await p.waitForSelector('.summon')
  await p.waitForTimeout(65)
  await shot(p, '03-summon')
  assert.equal((await snap(p)).army.length, 4)
  assert.equal(await p.locator('.badge').count(), 4)
  assert.equal(await p.locator('.arrows button:enabled').count(), 6)
  await click(p, 'nudge:1:-1')
  await p.waitForTimeout(1000)
  await click(p, 'bench:0')
  await shot(p, '04-fuse')
  await click(p, 'cell:5')
  await p.waitForSelector('.burstStats')
  assert.equal((await snap(p)).bench.length, 1)
  await click(p, 'bench:0')
  await click(p, 'cell:5')
  await p.waitForSelector('[data-act="promote:bastion_golem"] img[src$="ally_bastion_golem.webp"]')
  await shot(p, '05-awakening')
  await click(p, 'promote:bastion_golem')
  await click(p, 'battle')
  await p.waitForFunction(() => JSON.parse(window.render_game_to_text()).tick >= 32)
  await shot(p, '06-wave1')
  await advance(p, 15000)
  assert.equal((await snap(p)).wave, 2)
  assert.equal(await p.evaluate(() => window.sounds.filter((s) => s.loop).length), 1)
  const sounds = await p.evaluate(() => window.sounds.length)
  assert(sounds > 10)
  await p.close()
  const s = createState(13)
  s.wave = 8
  s.army = [
    ['aegis_pawn', 'bastion_golem'],
    ['lance_rider', 'volt_lancer'],
    ['wild_jester', 'fortune_king'],
    ['wild_jester', 'chaos_harlequin'],
    ['bolt_marksman', 'gale_volley'],
    ['ember_weaver', 'nova_archmage'],
  ].map(([id, promotionId], i) => ({
    ...fighter(id, 2),
    promotionId,
    xp: 3,
    level: 3,
    col: [2, 2, 0, 0, 1, 0][i],
    row: [0, 2, 1, 0, 1, 2][i],
    bonusHp: 1200,
    bonusAtk: 115,
  }))
  const evo = await open(s)
  await shot(evo, '07-champions')
  await click(evo, 'battle')
  await advance(evo, 1100)
  await shot(evo, '08-evolved-battle')
  await evo.close()
  const shrine = createState(13)
  shrine.wave = [4, 8, 14, 18].find((wave) => shrineAt({ ...shrine, wave }) === 'anvil')
  shrine.wave--
  const eventPage = await open(shrine)
  await click(eventPage, 'battle')
  await advance(eventPage, 70000)
  assert.equal((await snap(eventPage)).mode, 'shrine')
  assert.equal(await eventPage.locator('dialog .shrine button').count(), 3)
  await shot(eventPage, '09-shrine')
  const gold = (await snap(eventPage)).gold
  await click(eventPage, 'shrine:1')
  assert.equal((await snap(eventPage)).gold, gold + 12)
  await eventPage.close()
  let miss = createState()
  while (applyAction(miss, { type: 'SPIN' }).events[0].lines.length)
    miss = createState(miss.seed + 1)
  const dry = await open(miss)
  await click(dry, 'spin')
  await advance(dry, 1450)
  await dry.waitForSelector('.consolation')
  assert.equal((await snap(dry)).gold, miss.gold + 1)
  await shot(dry, '10-spark')
  await dry.close()
  for (const [index, bp] of blueprints.entries()) {
    for (const wave of [1, 2]) {
      let run = createState(20261220, undefined, index)
      if (wave === 2) {
        run.tutorial = 'spin'
        for (const a of [
          { type: 'SPIN' },
          { type: 'NUDGE', col: 1, direction: -1 },
          { type: 'ABSORB_UNIT', index: 0, target: 0 },
          { type: 'START_BATTLE' },
          { type: 'RESOLVE_BATTLE' },
        ])
          run = applyAction(run, a).nextState
      }
      let unitHits = 0,
        hits = 0,
        combos = 0
      for (let i = 0; i < 1000; i++) {
        const { events, nextState } = applyAction(run, { type: 'SPIN' })
        const n = events[0].lines.length
        if (events[0].lines.some((line) => line.symbol !== 'coin')) unitHits++
        if (n) hits++
        if (n > 1) combos++
        run.rng = nextState.rng
      }
      rates.push({ name: bp.name, wave: run.wave, spins: 1000, hits, unitHits, combos })
    }
  }
  // Each branch must draw its own illustration in all four consumers.
  const verifiedForms = []
  for (const [unitId, options] of Object.entries(branches)) {
    for (const promotionId of options) {
      const state = createState()
      state.army = [{ ...fighter(unitId), level: 3, xp: 3 }]
      const page = await open(state)
      const file = 'ally_' + promotionId + '.webp'
      const command = '[data-act="promote:' + promotionId + '"]'
      assert.equal(await page.locator(command + ' img[src$="' + file + '"]').count(), 1)
      await page.evaluate(() => {
        window.framesDrawn = []
        const draw = CanvasRenderingContext2D.prototype.drawImage
        CanvasRenderingContext2D.prototype.drawImage = function (img, ...args) {
          if (img.src?.includes('/sprites/ally_'))
            window.framesDrawn.push([this.canvas.id, img.src])
          return draw.call(this, img, ...args)
        }
      })
      await click(page, 'promote:' + promotionId)
      await click(page, 'battle')
      await page.waitForFunction(
        (f) => window.framesDrawn.some(([id, url]) => id === 'field' && url.endsWith(f)),
        file,
      )
      await advance(page, 80000)
      await click(page, 'pause')
      await click(page, 'home')
      await click(page, 'codex')
      assert.equal(
        await page
          .locator('dialog [data-act="inspect:' + promotionId + '"] img[src$="' + file + '"]')
          .count(),
        1,
      )
      await click(page, 'card')
      await page.waitForFunction(
        (f) => window.framesDrawn.some(([id, url]) => id === 'poster' && url.endsWith(f)),
        file,
      )
      assert.deepEqual(
        await page.locator('#poster').evaluate((canvas) => [canvas.width, canvas.height]),
        [1080, 1350],
      )
      verifiedForms.push(promotionId)
      await page.close()
    }
  }
  assert.equal(new Set(verifiedForms).size, 14)
  assert.deepEqual(errors, [])
  const report = {
    browser: browser.version(),
    verifiedForms,
    decodedWav: 18,
    sounds,
    shots,
    rates,
    errors,
  }
  writeFileSync('qa/m4-report.json', JSON.stringify(report, null, 2) + '\n')
  console.log(report)
} finally {
  await browser?.close()
  server.httpServer.close()
}
