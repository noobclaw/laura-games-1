import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync, readFileSync, readdirSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { act, advance, launchBrowser, mockSdk, serve, shots, state } from './crazygames-browser.mjs'

mkdirSync(shots, { recursive: true })
const browser = await launchBrowser()
const report = {
  passed: false,
  chrome: browser.version(),
  sdk: 'injected v3 spy',
  checks: [],
  errors: [],
}
const zip = 'dist/reellegion-crazygames-basic.zip'
const extracted = mkdtempSync('qa/crazygames-shots/.release-')
const saveKey = 'reellegion.v1'
const events = (page) => page.evaluate(() => window.events)
const diagnostics = (page) =>
  page.evaluate(() => ({
    ...window.__CG_STATE__,
    gains: window.buses.map((bus) => bus.gain.value),
    inert: document.querySelector('main').inert,
    dialogInert: document.querySelector('dialog').inert,
  }))
const saved = (p) => p.evaluate((key) => JSON.parse(localStorage.getItem(key)), saveKey)
const screenshot = (p, name) => p.screenshot({ path: shots + '/' + name + '.png' })
const count = (p, selector) => p.locator(selector).count()

async function checkImages(page) {
  const broken = await page.evaluate(async () => {
    const images = Array.from(document.images)
    await Promise.allSettled(images.map((img) => img.decode()))
    return images.filter((img) => !(img.complete && img.naturalWidth > 0)).map((img) => img.src)
  })
  assert.deepEqual(broken, [])
}

async function scenario(dir, name, width, height, test) {
  const server = await serve(dir)
  const p = await browser.newPage({
    viewport: { width, height },
    locale: 'zh-CN',
    hasTouch: width === 844,
  })
  const record = { name, width, height, layouts: [], passed: false }
  report.checks.push(record)
  p.setDefaultTimeout(6000)
  const error = (kind, detail) => report.errors.push({ name, kind, detail })
  p.on('pageerror', (e) => error('pageerror', e.message))
  p.on('console', (m) => {
    if (m.type() === 'error') error('console.error', m.text())
  })
  p.on('response', (r) => {
    if (r.status() >= 400) error('http', r.status() + ' ' + r.url())
  })
  p.on('requestfailed', (r) => error('requestfailed', r.url()))
  try {
    await p.addInitScript(() => {
      window.addEventListener('error', (e) => {
        if (e.target instanceof HTMLImageElement) console.error('Image failed: ' + e.target.src)
      }, true)
      // The game catches decode failures and falls back to synthesized sound.
      window.audioDecoded = 0
      const decode = AudioContext.prototype.decodeAudioData
      AudioContext.prototype.decodeAudioData = async function (...args) {
        try {
          const buffer = await decode.apply(this, args)
          window.audioDecoded++
          return buffer
        } catch (e) {
          console.error('Audio decode failed: ' + e.message)
          throw e
        }
      }
    })
    await mockSdk(p)
    await test(p, server.url, record)
    await checkImages(p)
    const files = readdirSync(dir)
    const audio = files.filter((file) => file.endsWith('.wav'))
    await p.waitForFunction((count) => window.audioDecoded === count, audio.length)
    record.audioDecoded = await p.evaluate(() => window.audioDecoded)
    const requested = await p.evaluate(() => performance.getEntriesByType('resource')
      .map((r) => new URL(r.name).pathname.slice(1)))
    for (const file of files.filter((name) => /^(sprite-|audio-)/.test(name)))
      assert(requested.includes(file), 'Missing request: ' + file)
    record.events = await events(p)
    assert.deepEqual(report.errors, [])
    record.passed = true
    console.log(name, 'passed')
  } catch (e) {
    record.events = await events(p)
    await p.screenshot({ path: 'qa/crazygames-shots/.failure-' + name + '.png' })
    throw e
  } finally {
    await p.unrouteAll({ behavior: 'wait' })
    await p.close()
    server.close()
  }
}

// Inspect rendered text ranges as well as controls. A scrollable list may
// extend vertically, but no text may be clipped by a hidden-overflow parent.
async function layout(page, record, screen, basic = true) {
  await checkImages(page)
  await page.evaluate(() => document.fonts.ready)
  const result = await page.evaluate(() => {
    const root = document.querySelector('dialog[open]') || document.querySelector('main')
    const issues = [],
      acts = [],
      controls = []
    function check(rect, el, text) {
      if (!rect.width || !rect.height) return
      let left = 0,
        top = 0,
        right = innerWidth,
        bottom = innerHeight
      for (let node = el; node && node !== document.body; node = node.parentElement) {
        const style = getComputedStyle(node),
          box = node.getBoundingClientRect()
        if (style.visibility === 'hidden' || +style.opacity === 0) return
        if (style.overflowY === 'auto' && node.scrollHeight > node.clientHeight + 1) {
          if (rect.bottom < box.top || rect.top > box.bottom) return
          if (node.dataset.panel === 'tree' || node.dataset.panel === 'codex') {
            top = -Infinity
            bottom = Infinity
          }
        }
        if (['hidden', 'clip'].includes(style.overflowX)) {
          left = Math.max(left, box.left)
          right = Math.min(right, box.right)
        }
        if (['hidden', 'clip'].includes(style.overflowY)) {
          top = Math.max(top, box.top)
          bottom = Math.min(bottom, box.bottom)
        }
      }
      if (
        rect.left < left - 1 ||
        rect.right > right + 1 ||
        rect.top < top - 1 ||
        rect.bottom > bottom + 1
      )
        issues.push([text, rect.toJSON(), { left, right, top, bottom }])
    }
    for (const el of root.querySelectorAll('*')) {
      if (!(el instanceof HTMLElement) || !el.getClientRects().length) continue
      if (
        el.matches('button,input,select,canvas') &&
        el.checkVisibility({ visibilityProperty: true, opacityProperty: true })
      ) {
        const box = el.getBoundingClientRect()
        const name = el.dataset.act || el.tagName
        check(box, el, name)
        if (el.matches('button,input,select')) {
          controls.push({ name, box })
          if (el.scrollWidth > el.clientWidth + 1 || el.scrollHeight > el.clientHeight + 1)
            issues.push([
              name,
              'control overflow',
              el.scrollWidth - el.clientWidth,
              el.scrollHeight - el.clientHeight,
            ])
        }
      }
      if (el.matches('select,option')) continue
      for (const node of el.childNodes) {
        if (node.nodeType !== 3 || !node.textContent.trim()) continue
        const range = new Range()
        range.selectNodeContents(node)
        for (const rect of range.getClientRects()) check(rect, el, node.textContent)
      }
    }
    for (const [i, { box: a, name }] of controls.entries())
      for (const { box: b, name: other } of controls.slice(i + 1)) {
        if (
          Math.min(a.right, b.right) - Math.max(a.left, b.left) > 1 &&
          Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 1
        )
          issues.push(['overlap', name, other])
      }
    for (const button of document.querySelectorAll('button')) acts.push(button.dataset.act)
    return {
      width: innerWidth,
      height: innerHeight,
      issues,
      controls: controls.length,
      acts,
      english: !/[\u4e00-\u9fff]/.test(document.body.innerText),
    }
  })
  const { acts, ...metrics } = result
  record.layouts.push({ screen, ...metrics })
  assert.equal(result.width, record.width)
  assert.equal(result.height, record.height)
  assert(result.english)
  const denied = [
    'privacy',
    'rate',
    'feedback',
    'treasury',
    'shortcut',
    'friends',
    'confirmGuide',
    'share',
    'card',
  ]
  if (basic) denied.push('benefits', 'gold', 'refill', 'revive', 'bonus', 'supply')
  assert.deepEqual(
    acts.filter((id) => denied.includes(id)),
    [],
  )
  assert.equal(
    await count(page, '#language,a[href],.rune-board,#hideSeed,.privacy-toggle,[download]'),
    0,
  )
  assert.deepEqual(result.issues, [], screen + ' ' + JSON.stringify(result.issues))
}
async function ready(page, url) {
  await page.goto(url + '?useLocalSdk=true')
  await page.waitForFunction(() => window.events.includes('loadingStop'))
  assert.deepEqual(await events(page), ['init', 'loadingStart', 'loadingStop'])
  assert.equal(await page.title(), 'ReelLegion · Spin & Summon')
  assert.equal(await count(page, '.home canvas'), 1)
}
async function codex(p, r, basic) {
  await act(p, 'codex')
  assert.equal(await count(p, 'dialog[open][data-panel=codex] .tabs button'), 5)
  assert.equal(await count(p, 'dialog #poster'), 0)
  await layout(p, r, 'codex', basic)
  await screenshot(p, r.name + '-codex')
  const last = p.locator('dialog[open] .list [data-act^="inspect:"]').last()
  await last.click()
  assert.equal(await count(p, 'dialog[open].inspect'), 1)
  await act(p, 'close')
  assert.equal(await count(p, 'dialog[open][data-panel=codex]'), 1)
  await act(p, 'close')
}
async function basic(p, url, r) {
  const click = (id) => act(p, id)
  const wide = r.width === 1280,
    small = r.width === 800
  await ready(p, url)
  const shot = async (screen, name) => {
    if (name) await screenshot(p, name)
    await layout(p, r, screen)
  }
  await shot('home', wide ? '01-home-1280x720' : small ? '06-home-800x450' : '08-home-844x390')
  await codex(p, r, true)
  await click('tree')
  await layout(p, r, 'tree')
  await click('close')
  await click('play')
  assert.equal((await events(p)).at(-1), 'gameplayStart')
  assert.equal(await count(p, '.cabinet .handle'), 1)
  await shot(
    'prepare',
    wide ? '02-prepare-1280x720' : small ? '07-game-800x450' : '09-game-844x390',
  )
  const first = await state(p)
  await click('spin')
  await advance(p, 1500)
  const paid = await state(p)
  assert(!paid.spinning && paid.army.length > first.army.length)
  r.summoned = paid.army.length - first.army.length
  await shot('jackpot', 'jackpot-' + r.width)
  await click('nudge:1:-1')
  await click('bench:0')
  await click('cell:5')
  assert.equal((await state(p)).army[0].xp, 1)
  await click('battle')
  await advance(p, 1100)
  assert.equal((await state(p)).mode, 'combat')
  await shot('combat', wide ? '03-battle-1280x720' : 'battle-' + r.width)
  await p.evaluate(() => window.dispatchEvent(new Event('blur')))
  const paused = await state(p)
  await advance(p, 2000)
  assert.equal((await state(p)).tick, paused.tick)
  assert((await diagnostics(p)).muted)
  await p.evaluate(() => window.dispatchEvent(new Event('focus')))
  await advance(p, 60000)
  const wave2 = await state(p)
  assert.equal(wave2.wave, 2)
  assert.equal(wave2.hearts, first.hearts)
  await click('shop')
  await shot('shop', wide ? '04-shop-1280x720' : 'shop-' + r.width)
  await click('close')
  await click('pause')
  assert.equal((await events(p)).at(-1), 'gameplayStop')
  await shot('pause', 'pause-' + r.width)
  await p.evaluate(() => window.settingsChange({ muteAudio: true }))
  const checkbox = p.locator('[data-pref=mute]')
  await checkbox.check()
  await checkbox.uncheck()
  for (const pref of ['bgm', 'sfx']) await p.locator('[data-pref=' + pref + ']').press('End')
  r.muted = await diagnostics(p)
  assert(r.muted.muted && !(await checkbox.isChecked()))
  assert.deepEqual(r.muted.gains, [0, 0])
  await p.evaluate(() => window.settingsChange({ muteAudio: false }))
  assert.deepEqual((await diagnostics(p)).gains, [1, 1])
  await click('home')
  assert.equal((await state(p)).mode, 'home')
  assert.equal((await events(p)).at(-1), 'gameplayStop')
  await click('settings')
  await shot('settings', wide ? '05-settings-1280x720' : 'settings-' + r.width)
  await click('close')
  r.guards = await p.evaluate(() => {
    const menu = new MouseEvent('contextmenu', { bubbles: true, cancelable: true })
    document.body.dispatchEvent(menu)
    const keys = [
      'Space',
      'ArrowUp',
      'ArrowLeft',
      'ArrowRight',
      'ArrowDown',
      'F5',
      'KeyR',
      'KeyW',
    ].map((code) => {
      const e = new KeyboardEvent('keydown', {
        code,
        bubbles: true,
        cancelable: true,
        ctrlKey: code.startsWith('Key'),
      })
      document.body.dispatchEvent(e)
      return e.defaultPrevented
    })
    return [menu.defaultPrevented, ...keys]
  })
  assert.deepEqual(r.guards, [true, true, true, true, true, true, false, false, false])
  assert(
    await p.evaluate((key) => sessionStorage.getItem(key) === localStorage.getItem(key), saveKey),
  )
  await click('continue')
  await click('pause')
  await click('resume')
  assert.equal((await events(p)).at(-1), 'gameplayStart')
  assert(!(await events(p)).some((e) => ['midgame', 'rewarded'].includes(e)))
}
async function ad(page, type, success) {
  assert.equal((await events(page)).at(-1), type)
  await page.evaluate(() => window.ad.adStarted())
  const during = await diagnostics(page)
  assert(during.paused && during.ad && during.inert && during.dialogInert && during.muted)
  assert.deepEqual(during.gains, [0, 0])
  const before = await state(page)
  await page.keyboard.press('Space')
  await advance(page, 1500)
  assert.deepEqual(await state(page), before)
  await page.evaluate((ok) => {
    if (ok) window.ad.adFinished()
    else window.ad.adError('AdBlock')
    window.ad.adFinished()
  }, success)
  const after = await diagnostics(page)
  assert(!after.paused && !after.muted && !after.ad && !after.inert && !after.dialogInert)
  assert(after.gains.every((g) => g > 0))
  return { type, success, during, after }
}
async function full(p, url, r) {
  await ready(p, url)
  await codex(p, r, false)
  await act(p, 'benefits')
  assert.equal(await count(p, '[data-act=supply]'), 1)
  await layout(p, r, 'benefits', false)
  await act(p, 'close')
  await act(p, 'play')
  for (let i = 0; i < 10 && !(await count(p, '[data-act=gold]')); i++) {
    await act(p, 'spin')
    await advance(p, 2000)
  }
  const start = await state(p)
  await act(p, 'gold')
  r.gold = await ad(p, 'rewarded', true)
  r.gold.delta = (await state(p)).gold - start.gold
  assert.equal(r.gold.delta, 12)
  assert.equal((await events(p)).at(-1), 'gameplayStart')
  for (let i = 0; i < 8 && (await state(p)).nudges; i++) {
    if (!(await count(p, '.arrows.show'))) await act(p, 'toggle')
    await act(p, 'nudge:0:1')
  }
  const before = await saved(p)
  assert.equal(before.nudges, 0)
  await act(p, 'refill')
  r.refill = await ad(p, 'rewarded', false)
  assert.deepEqual(await saved(p), before)
  assert.equal((await events(p)).at(-1), 'gameplayStart')
  await act(p, 'shop')
  await act(p, 'close')
  assert.equal((await events(p)).filter((e) => e === 'rewarded').length, 2)
  assert(!(await events(p)).includes('midgame'))
}

// Exercise the real RAF loop at controlled timestamps, keeping the same seed,
// elapsed time and input. Check movement before any hit-stop, then the outcome.
async function refresh(p, url, r, hz) {
  await p.goto(url + '?useLocalSdk=true&muteAudio=true')
  await p.waitForFunction(() => window.events.includes('loadingStop'))
  await act(p, 'play')
  assert.deepEqual((await diagnostics(p)).gains, [0, 0])
  await p.evaluate(async () => {
    const queue = []
    const raf = window.requestAnimationFrame.bind(window)
    window.requestAnimationFrame = (fn) => queue.push(fn)
    await new Promise(raf)
    window.stepFrame = (now) => queue.splice(0).forEach((fn) => fn(now))
  })
  r.sample = await p.evaluate((hz) => {
    const read = () => JSON.parse(window.render_game_to_text())
    const click = (id) => document.querySelector('[data-act="' + id + '"]').click()
    let now = performance.now()
    const run = (ms) => {
      for (let n = 1; n <= Math.round((ms * hz) / 1000); n++)
        window.stepFrame(now + Math.min(ms, (n * 1000) / hz))
      now += ms
    }
    window.stepFrame(now)
    click('spin')
    run(2000)
    const summoned = read().army.length
    click('battle')
    run(200)
    const tick = read().tick
    Object.defineProperty(document, 'hidden', { configurable: true, value: true })
    document.dispatchEvent(new Event('visibilitychange'))
    window.stepFrame((now += 500))
    const frozen = read().tick === tick && window.__CG_STATE__.paused
    delete document.hidden
    document.dispatchEvent(new Event('visibilitychange'))
    run(5000)
    return { hz, summoned, tick, frozen, wave: read().wave, hearts: read().hearts }
  }, hz)
  assert(r.sample.frozen)
  assert(Math.abs(r.sample.tick - 6) < 0.001)
  assert.equal(r.sample.summoned, 4)
  assert.equal(r.sample.wave, 2)
  assert.equal(r.sample.hearts, 3)
  assert.deepEqual((await diagnostics(p)).gains, [0, 0])
  assert.deepEqual(await events(p), [
    'init',
    'loadingStart',
    'loadingStop',
    'gameplayStart',
    'gameplayStop',
    'gameplayStart',
  ])
}

async function extraRewards(p, url, r) {
  await p.addInitScript(
    (key) =>
      sessionStorage.setItem(
        key,
        JSON.stringify({
          wave: 20,
          meta: { runs: 1 },
          phase: 'prepare',
        }),
      ),
    saveKey,
  )
  await ready(p, url)
  await act(p, 'continue')
  await act(p, 'battle')
  await advance(p, 90000)
  const start = await saved(p)
  assert(start.report.shards > 0)
  await act(p, 'bonus')
  r.bonus = await ad(p, 'rewarded', true)
  assert.equal((await saved(p)).meta.shards, start.meta.shards + start.report.shards)
  assert.equal(await count(p, '[data-act=bonus]'), 0)
  await act(p, 'revive')
  r.revive = await ad(p, 'rewarded', true)
  const revived = await state(p)
  assert.equal(revived.mode, 'prepare')
  assert.equal(revived.hearts, 1)
  assert.equal(revived.gold, start.gold + 8)
  await act(p, 'benefits')
  await act(p, 'supply')
  r.supply = await ad(p, 'rewarded', true)
  assert.equal((await state(p)).shards, revived.shards + 30)
  await act(p, 'close')
  assert.equal((await events(p)).filter((x) => x === 'rewarded').length, 3)
}

async function result(p, url, r, full, victory = false) {
  const fixture = { wave: 20, meta: { runs: 1 }, phase: 'prepare' }
  if (victory) {
    // Replay the final wave using a winning formation from the project's own bot.
    const { tsImport } = await import('tsx/esm/api')
    const { play } = await tsImport('./bots.ts', import.meta.url)
    const { s } = play(2, 'wide')
    assert.equal(s.phase, 'cleared')
    delete s.meta.receipts['result/' + s.meta.runs + '/campaign']
    Object.assign(fixture, s, { phase: 'prepare' })
  }
  await p.addInitScript(
    ([key, save]) => sessionStorage.setItem(key, JSON.stringify(save)),
    [saveKey, fixture],
  )
  await ready(p, url)
  await act(p, 'continue')
  await act(p, 'battle')
  await advance(p, 100000)
  assert.equal((await state(p)).mode, victory ? 'cleared' : 'defeat')
  assert((await saved(p)).report.shards > 0)
  assert.equal((await events(p)).filter((x) => x === 'happytime').length, victory ? 1 : 0)
  assert.equal((await events(p)).filter((x) => x === 'gameplayStop').length, 1)
  assert.equal(await count(p, '.rewards .row'), +victory)
  assert.equal(await count(p, '.rewards .row > [data-act=endless]:only-child:visible'), +victory)
  assert.equal(await count(p, '.rewards [data-act=again]:visible'), 1)
  await p.waitForFunction(() => {
    const canvas = document.querySelector('.result #poster')
    return canvas?.getContext('2d').getImageData(540, 675, 1, 1).data[3] === 255
  })
  await screenshot(p, r.name)
  await layout(p, r, 'result', !full)
  const poster = await p.locator('.result #poster').boundingBox()
  const rewards = await p.locator('.result .rewards').boundingBox()
  assert(poster.x + poster.width < rewards.x)
  assert(Math.abs(poster.y + poster.height / 2 - rewards.y - rewards.height / 2) <= 1)
  for (const button of await p.locator('.rewards button').all()) {
    const box = await button.boundingBox()
    assert(Math.abs(box.x - rewards.x) <= 1 && Math.abs(box.width - rewards.width) <= 1)
  }
  assert.equal(await count(p, '[data-act=bonus]'), +full)
  assert.equal(await count(p, '[data-act=revive]'), +(full && !victory))
  await act(p, 'again')
  if (full) r.midgame = await ad(p, 'midgame', true)
  assert.equal((await state(p)).wave, 1)
  assert.equal((await events(p)).at(-1), 'gameplayStart')
  assert.equal((await events(p)).filter((x) => x === 'midgame').length, +full)
}
try {
  report.zipSha256 = createHash('sha256').update(readFileSync(zip)).digest('hex')
  assert.equal(
    report.zipSha256,
    JSON.parse(readFileSync('dist/crazygames-build-report.json')).zip.sha256,
  )
  execFileSync('unzip', ['-q', zip, '-d', extracted])
  const contents = execFileSync('unzip', ['-p', zip], { maxBuffer: 20_000_000 }).toString('latin1')
  report.zipMatches = {
    navigatorShare: (contents.match(/navigator\s*\.\s*share/g) ?? []).length,
    navigatorCanShare: (contents.match(/navigator\s*\.\s*canShare/g) ?? []).length,
    download: (contents.match(/\.download\s*=/g) ?? []).length,
    posterFile: (contents.match(/ReelLegion\.png/g) ?? []).length,
  }
  assert.deepEqual(report.zipMatches, {
    navigatorShare: 0,
    navigatorCanShare: 0,
    download: 0,
    posterFile: 0,
  })
  await scenario(extracted, 'sitelock', 1280, 720, async (p, url) => {
    await p.goto(url)
    assert.equal(await p.locator('body').innerText(), 'Available only on CrazyGames')
    assert.equal(await count(p, 'main,.home,canvas'), 0)
    assert.deepEqual(await events(p), [])
    await p.mouse.click(50, 50)
    assert.equal(await p.evaluate(() => window.buses.length), 0)
    await screenshot(p, '00-sitelock-blocked')
    await p.route('https://games.crazygames.com/**', async (route) => {
      const path = new URL(route.request().url()).pathname
      await route.fulfill({ path: extracted + (path === '/' ? '/index.html' : path) })
    })
    await ready(p, 'https://games.crazygames.com/')
    await p.waitForLoadState('networkidle')
    const images = readdirSync(extracted).filter((f) => /\.(png|webp)$/.test(f))
    report.imagesDecoded = await p.evaluate(async (files) => {
      await Promise.all(files.map(async (file) => {
        const img = new Image()
        img.src = file
        await img.decode()
        if (!(img.complete && img.naturalWidth > 0)) throw Error(file)
      }))
      return files.length
    }, images)
    assert(
      await p.evaluate(
        () => !window.__CG_STATE__ && !window.advanceTime && !window.render_game_to_text,
      ),
    )
    await act(p, 'play')
    assert.equal((await events(p)).at(-1), 'gameplayStart')
  })
  const qa = 'dist-crazygames-qa',
    fullDir = 'dist-crazygames-full-qa'
  for (const [w, h] of [
    [1280, 720],
    [800, 450],
    [844, 390],
  ])
    await scenario(qa, 'basic-' + w, w, h, basic)
  await scenario(fullDir, 'full', 1280, 720, full)
  await scenario(fullDir, 'full-defeat', 800, 450, (...args) => result(...args, true))
  await scenario(fullDir, 'full-victory', 844, 390, (...args) => result(...args, true, true))
  await scenario(qa, 'basic-defeat', 800, 450, (...args) => result(...args, false))
  await scenario(qa, 'basic-victory', 1280, 720, (...args) => result(...args, false, true))
  await scenario(fullDir, 'full-rewards', 1280, 720, extraRewards)
  for (const hz of [60, 144, 165])
    await scenario(qa, 'raf-' + hz, 800, 450, (...args) => refresh(...args, hz))
  report.passed = true
} catch (e) {
  report.failure = e.message
  throw e
} finally {
  await browser.close()
  rmSync(extracted, { recursive: true, force: true })
  writeFileSync('qa/crazygames-verify-report.json', JSON.stringify(report, null, 2))
}
