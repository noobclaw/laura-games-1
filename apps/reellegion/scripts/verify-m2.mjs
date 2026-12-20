import * as c from '../dist/core/reellegion.js'
function sim(seed) {
  let s = c.createState()
  const actions = []
  function act(type, opts = {}) {
    const n = c.applyAction(s, { type, ...opts }).nextState
    if (n === s) throw Error(type)
    s = n
    actions.push([type, opts])
  }
  act('START_RUN', { seed })
  act('SPIN')
  act('NUDGE', { col: 1, direction: -1 })
  act('ABSORB_UNIT', { index: 0, target: 0 })
  act('START_BATTLE')
  act('RESOLVE_BATTLE')
  act('OPEN_SHOP')
  act('FORGE_REEL_TILE', { pricing: 'sunforge', col: 0, index: 4, symbol: 'wild_gear' })
  act('CLOSE_SHOP')
  while (s.phase === 'prepare') {
    for (let j = 0; j < 4; j++) {
      let cost = c.spinCost(s.spins, s)
      if (
        cost > s.gold ||
        (j >= 2 && s.wave > 3 && s.gold - cost < Math.min(30, s.wave * 2) && s.wave % 5)
      )
        break
      act('SPIN')
      if (s.nudges) {
        let best = c.computeNudgePreviews(s).sort((a, b) => b.lines.length - a.lines.length)[0]
        if (best.lines.length) act('NUDGE', { col: best.col, direction: best.direction })
      }
      while (s.bench.length) {
        let u = s.bench[0]
        if (!s.army.some((p) => p.unitId === u.unitId) && s.army.length < 5) {
          const cell = [3, 0, 6, 8, 2, 1].find((i) => !s.army.some((p) => p.row * 3 + p.col === i))
          act('PLACE_UNIT', { index: 0, row: Math.floor(cell / 3), col: cell % 3 })
        } else {
          let carry = s.army.findIndex((p) => p.unitId === 'bolt_marksman'),
            healer = s.army.findIndex((p) => p.unitId === 'ember_weaver' && !p.promotionId)
          let target =
            healer >= 0 && s.army[0].xp >= 2
              ? healer
              : carry >= 0 && s.army[0].xp >= 3 && s.army[carry].xp < s.army[0].xp * 1.7
                ? carry
                : 0
          act('ABSORB_UNIT', { index: 0, target })
          const p = s.army[target]
          if (p.level === 3 && !p.promotionId)
            act('CHOOSE_PROMOTION', { index: target, promotionId: c.branches[p.unitId][0] })
        }
      }
    }
    if (s.gold >= 7) {
      act('OPEN_SHOP')
      const col = s.wave % 3,
        index = s.strips[col].findIndex((t) => t !== 'wild_gear'),
        id = [
          'wild_gear',
          'ratchet',
          'flywheel',
          'clutch',
          'jog',
          'column_sync',
          'magnet',
          'prism',
          'regicide',
          'wall',
          'fang',
          'plates',
          'sabre',
          'coal',
          'spring',
          'resonant_anvil',
          'thorn',
          'heart',
          'blood',
          'lens',
          'pike',
          'banner',
          'treasury',
          'bell',
        ].find((t) => s.offers.includes(t))
      if (
        !s.forged &&
        s.gold >= c.forgeCost(s, true, 'sunforge') + 6 &&
        s.strips[col].filter((t) => t === 'wild_gear').length < 2
      )
        act('FORGE_REEL_TILE', { pricing: 'sunforge', col, index, symbol: 'wild_gear' })
      else if (id && s.gold >= (id in c.cores ? 10 : 7) + (s.wave % 5 ? 6 : 0))
        act(id in c.cores ? 'BUY_CORE' : 'BUY_RELIC', { id })
      act('CLOSE_SHOP')
    }
    act('START_BATTLE')
    act('RESOLVE_BATTLE')
    if (s.phase === 'shrine') act('VISIT_SHRINE', { choice: 2 })
    if (s.choices.length)
      act('CHOOSE_DECREE', {
        id:
          [
            'anvil',
            'oath',
            'scorch',
            'eclipse',
            'pilgrim',
            'hoard',
            'famine',
            'haste',
            'tithe',
          ].find((t) => s.choices.includes(t)) || s.choices[0],
      })
  }
  assert.equal(s.phase, 'cleared')
  return actions
}
import assert from 'node:assert/strict'
import { mkdir, writeFile } from 'node:fs/promises'
import { existsSync } from 'node:fs'
import { chromium } from 'playwright-core'
import { preview } from 'vite'

const dir = 'qa/m2-shots',
  errors = [],
  results = []
await mkdir(dir, { recursive: true })
const server = await preview({ preview: { host: '127.0.0.1', port: 0 } })
const url = server.resolvedUrls.local[0]
let browser
try {
  const chrome = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
  browser = await chromium.launch().catch((err) => {
    if (!existsSync(chrome)) throw err
    return chromium.launch({ executablePath: chrome })
  })
  for (const [width, height, deviceScaleFactor] of [
    [844, 390, 2],
    [1280, 800, 1],
    [1366, 1024, 1],
  ]) {
    const phone = width === 844,
      tablet = width === 1366
    const p = await browser.newPage({
      viewport: { width, height },
      deviceScaleFactor,
      hasTouch: phone || tablet,
      isMobile: phone || tablet,
      locale: 'en-US',
    })
    p.setDefaultTimeout(10000)
    p.on('pageerror', (e) => errors.push(e.message))
    p.on('console', (m) => {
      if (m.type() === 'error') errors.push(m.text())
    })
    p.on('response', (r) => {
      if (r.status() >= 400) errors.push(r.url())
    })
    // Fix only the random starting seed. Drive all decisions through the actual UI.
    await p.addInitScript(() => {
      const original = crypto.getRandomValues.bind(crypto)
      crypto.getRandomValues = (a) =>
        a instanceof Uint32Array && a.length === 1 ? a.fill(1) : original(a)
    })
    await p.goto(url, { waitUntil: 'networkidle' })
    const el = (k) => p.locator('[data-act="' + k + '"]').first()
    const click = async (k) => {
      assert.deepEqual(errors, [])
      await el(k).click()
    }
    const snapshot = () => p.evaluate(() => JSON.parse(window.render_game_to_text()))
    const save = () => p.evaluate(() => JSON.parse(localStorage.getItem('reellegion.v1')))
    const advance = (ms) => p.evaluate((ms) => window.advanceTime(ms), ms)
    const shot = async (name) => {
      await p.waitForTimeout(130)
      await p.screenshot({ path: dir + '/' + name + '.png' })
    }
    const home = await p.locator('.home :is(button,a,input,select,[role=button]):visible').count()
    assert(home > 0 && home <= 10)
    if (phone) await shot('01-home-phone')
    await click('play')
    const hud = await p.evaluate(
      () => [...document.querySelectorAll('header > *')].filter((e) => e.textContent.trim()).length,
    )
    assert(hud > 0 && hud <= 5)
    assert(
      await p.locator('#field').evaluate((el) => {
        const data = el.getContext('2d').getImageData(0, 0, el.width, el.height).data
        const colors = new Set()
        for (let i = 0; i < data.length; i += 4096) colors.add(data[i] * 256 + data[i + 1])
        return colors.size > 50
      }),
    )
    assert.equal(await p.locator('.cell').count(), 9 + c.waveArmy(1).units.length)
    if (tablet) {
      await click('pause')
      await p.locator('#language').selectOption('zh-Hans')
      for (const key of ['mute', 'reducedFlash', 'reducedMotion'])
        await p.locator('[data-pref="' + key + '"]').check()
      await click('resume')
      assert.equal(await p.locator('html').getAttribute('lang'), 'zh-Hans')
      const swipe = async (dy) => {
        const box = await p.locator('[data-col="1"]').boundingBox()
        const x = box.x + box.width / 2,
          y = box.y + box.height / 2
        await p.mouse.move(x, y)
        await p.mouse.down()
        await p.mouse.move(x, y + dy, { steps: 5 })
        await p.mouse.up()
        await p.waitForTimeout(320)
      }
      await swipe(85)
      await advance(1800)
      assert.equal((await snapshot()).tutorial, 'nudge')
      await swipe(-85)
      assert.equal((await snapshot()).tutorial, 'absorb')
      await p.reload()
      await click('settings')
      for (const key of ['mute', 'reducedFlash', 'reducedMotion'])
        assert(await p.locator('[data-pref="' + key + '"]').isChecked())
      await click('close')
      await click('continue')
      assert.equal((await snapshot()).tutorial, 'absorb')
      await click('pause')
      await click('home')
      await click('help')
      await click('practice')
      await click('spin')
      await advance(1800)
      await click('nudge:1:-1')
      await click('bench:0')
      await click('cell:5')
      await click('battle')
      await advance(12000)
      await click('home')
      assert.equal((await save()).tutorial, 'absorb')
      await click('tree')
      await click('claim')
      assert.equal((await save()).meta.shards, 1)
      await click('close')
      await click('codex')
      for (const [index, count] of [21, 36, 18, 12, 25].entries()) {
        await click('tab:' + index)
        assert.equal(await p.locator('dialog .list > *').count(), count)
      }
      await click('close')
      await click('modes')
      await click('daily')
      await click('confirm')
      assert.match((await save()).daily, /^\d{4}-\d{2}-\d{2}$/)
      await p.close()
      results.push({ width, height, home, hud, locale: 'zh-Hans' })
      continue
    }
    if (!phone) await shot('06-hud-landscape')
    await click('spin')
    await p.waitForFunction(() => !JSON.parse(window.render_game_to_text()).spinning)
    assert.equal((await snapshot()).tutorial, 'nudge')
    if (phone) await shot('02-hud-prep-phone')
    await click('nudge:1:-1')
    assert.equal((await snapshot()).bench.length, 2)
    if (phone) {
      await click('bench:0')
      await click('cell:5')
    } else {
      await el('bench:0').dragTo(el('cell:5'))
      await p.waitForTimeout(250)
    }
    assert.equal((await snapshot()).army[0].xp, 2)
    await click('battle')
    const fps = await p.evaluate(async () => {
      const frames = []
      for (let j = 0; j < 22; j++) frames.push(await new Promise(requestAnimationFrame))
      return Math.round(21000 / (frames.at(-1) - frames[0]))
    })
    if (phone) {
      await p.waitForFunction(() => JSON.parse(window.render_game_to_text()).tick >= 43)
      await shot('03-hud-battle-phone')
    } else {
      await click('pause')
      const tick = (await snapshot()).tick
      await p.waitForTimeout(120)
      assert.equal((await snapshot()).tick, tick)
      await p.reload()
      await click('continue')
      assert.equal((await snapshot()).mode, 'combat')
    }
    await p.waitForSelector('.prepare', { timeout: 18000 })
    assert.equal((await snapshot()).wave, 2)
    await click('shop')
    await click('tile:4')
    if (phone) await shot('04-shop-phone')
    const originalGold = (await save()).gold
    await click('forge')
    assert.equal((await save()).gold, originalGold - 10)
    assert.equal((await save()).strips[0][4], 'wild_gear')
    await click('next')
    if (phone) {
      // Compare the remaining decisions with the deterministic plan from the production core.
      const actions = sim(1).slice(9)
      for (const [type, a] of actions) {
        if (type === 'START_BATTLE') console.log('Wave', (await snapshot()).wave)
        switch (type) {
          case 'SPIN':
            await click('spin')
            await advance(1600)
            break
          case 'NUDGE':
            await click('toggle')
            await click('nudge:' + a.col + ':' + a.direction)
            break
          case 'PLACE_UNIT':
          case 'ABSORB_UNIT': {
            const u = type === 'PLACE_UNIT' ? a : (await snapshot()).army[a.target]
            await click('bench:0')
            await click('cell:' + (u.row * 3 + u.col))
            break
          }
          case 'CHOOSE_PROMOTION':
            await click('promote:' + a.promotionId)
            break
          case 'OPEN_SHOP':
            await click('shop')
            break
          case 'FORGE_REEL_TILE':
            await click('col:' + a.col)
            await click('tile:' + a.index)
            await click('forge')
            break
          case 'BUY_RELIC':
          case 'BUY_CORE':
            if (!(await el('buy:' + a.id).count())) await click('more')
            await click('buy:' + a.id)
            break
          case 'CLOSE_SHOP':
            await click('next')
            break
          case 'START_BATTLE':
            await click('battle')
            break
          case 'RESOLVE_BATTLE':
            await advance(80000)
            break
          case 'VISIT_SHRINE':
            await click('shrine:' + a.choice)
            break
          case 'CHOOSE_DECREE':
            await click('decree:' + a.id)
            break
          default:
            throw Error(type)
        }
      }
      assert.equal((await snapshot()).mode, 'cleared')
      await shot('05-result-phone')
      const [download] = await Promise.all([p.waitForEvent('download'), click('share')])
      const { readFile } = await import('node:fs/promises')
      const buffer = await readFile(await download.path())
      assert.equal(buffer.readUInt32BE(16), 1080)
      assert.equal(buffer.readUInt32BE(20), 1350)
      await click('endless')
      assert.equal((await snapshot()).wave, 21)
    } else {
      await p.keyboard.press('z')
      assert.equal((await snapshot()).mode, 'shop')
      await click('next')
      await p.keyboard.press('s')
      const beforeRoll = (await save()).gold
      await click('reroll')
      assert.equal((await save()).gold, beforeRoll - 3)
      await click('close')
      await click('pause')
      await click('home')
      const before = await save()
      await click('help')
      await click('practice')
      await click('spin')
      await advance(1800)
      await click('pause')
      await click('home')
      assert.deepEqual(await save(), before)
      await click('tree')
      await click('claim')
      assert(await el('claim').isDisabled())
      await p.reload()
      await click('tree')
      assert(await el('claim').isDisabled())
      await click('close')
      await click('continue')
      await click('speed')
      await click('speed')
      for (let i = 0; i < 10 && (await snapshot()).mode === 'prepare'; i++) {
        await p.keyboard.press('Enter')
        await advance(80000)
        if ((await snapshot()).mode === 'shrine') await click('shrine:2')
        if ((await snapshot()).mode === 'decree')
          await p.locator('[data-act^="decree:"]').first().click()
      }
      assert.equal((await snapshot()).mode, 'defeat')
      await click('again')
      assert.equal((await snapshot()).wave, 1)
    }
    results.push({
      width,
      height,
      deviceScaleFactor,
      home,
      hud,
      fps,
      result: phone ? 'victory + endless' : 'defeat + restart',
    })
    await p.close()
  }
  assert.deepEqual(errors, [])
  const report = { browser: browser.version(), results, errors }
  console.log(report)
  await writeFile('qa/m2-report.json', JSON.stringify(report, null, 2) + '\n')
} finally {
  await browser?.close()
  server.httpServer.close()
}
