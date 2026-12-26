import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, rmSync } from 'node:fs'
import { resolve } from 'node:path'
import { chromium } from 'playwright-core'
import { preview } from 'vite'
import { archive, folder, verifyArchive } from './taptap-archive.mjs'

const shots = 'qa/taptap-shots'
const key = 'reellegion.v1'
const capsule = { left: 740, right: 832, top: 8, bottom: 40, width: 92, height: 32 }
const errors = []
const temp = mkdtempSync('build/verify-h5-')
let browser, server

function installHost(rect) {
  localStorage.setItem('rl.lang.h5', 'en') // Legacy language preferences must not override zh-Hans.
  // Keep the host storage across document reloads, isolated from the game's localStorage.
  const trace = (window.trace = {
    options: [],
    events: [],
    shortcuts: 0,
    boards: 0,
    shares: 0,
    reads: [],
    closes: [],
  })
  const random = crypto.getRandomValues.bind(crypto)
  crypto.getRandomValues = (a) =>
    a instanceof Uint32Array && a.length === 1 ? a.fill(1) : random(a)
  let share,
    first = true
  window.reelLegionShareTemplateId = 'fixture'
  window.tap = {
    getMenuButtonBoundingClientRect: () => rect,
    getStorageSync(k) {
      trace.reads.push(k)
      return sessionStorage.getItem(k)
    },
    setStorageSync(k, v) {
      sessionStorage.setItem(k, v)
    },
    addShortcut({ success }) {
      trace.shortcuts++
      setTimeout(success, 15)
    },
    onShareMessage(fn) {
      share = fn
    },
    showShareboard({ templateId, sceneParam, success }) {
      trace.boards++
      trace.template = { templateId, sceneParam }
      success()
      trace.beforeShare = JSON.parse(localStorage.getItem('reellegion.v1')).meta.shards
      setTimeout(() => {
        trace.shares++
        share({ errMsg: 'onShareMessage:ok', channel: 'friend' })
      }, 20)
    },
    createRewardedVideoAd(options) {
      trace.options.push(options)
      trace.hasUnitId = 'adUnitId' in options
      let ready, error, close
      return {
        onLoad(fn) {
          ready = fn
        },
        onError(fn) {
          error = fn
        },
        onClose(fn) {
          close = fn
        },
        async load() {
          trace.events.push('load')
          ready()
        },
        async show() {
          trace.events.push('show')
          if (first) {
            first = false
            const e = { errCode: '1004' }
            error(e)
            throw e
          }
          const isEnded = !window.skip
          window.skip = false
          setTimeout(() => {
            trace.closes.push(isEnded)
            close({ isEnded })
            close({ isEnded }) // A repeated callback must never double the reward.
          }, 25)
        },
      }
    },
  }
}

try {
  const files = verifyArchive(archive)
  assert(files.includes(folder + '/assets/taptap-icon-512.png'))
  assert(!files.some((file) => file.endsWith('/icon-1024.png') || file.endsWith('/favicon.png')))
  execFileSync('unzip', ['-q', archive, '-d', temp])
  server = await preview({
    configFile: false,
    root: resolve(temp),
    build: { outDir: folder },
    preview: { host: '127.0.0.1', port: 0 },
  })
  browser = await chromium.launch().catch(() => chromium.launch({ channel: 'chrome' }))
  const p = await browser.newPage({
    viewport: { width: 844, height: 390 },
    hasTouch: true,
    isMobile: true,
    locale: 'en-US',
  })
  p.setDefaultTimeout(6000)
  p.on('pageerror', (e) => errors.push(e.message))
  p.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text())
  })
  p.on('response', (r) => {
    if (r.status() >= 400) errors.push(r.url())
  })
  await p.addInitScript(installHost, capsule)
  const button = (cmd) => p.locator('[data-act="' + cmd + '"]:visible')
  const click = (cmd) => button(cmd).click()
  const snap = () => p.evaluate(() => JSON.parse(window.render_game_to_text()))
  const trace = () => p.evaluate(() => window.trace)
  const saved = () => p.evaluate((k) => JSON.parse(localStorage.getItem(k)), key)
  const advance = (ms) => p.evaluate((ms) => window.advanceTime(ms), ms)
  const waitForCount = (n) =>
    p.waitForFunction(([k, n]) => JSON.parse(localStorage.getItem(k)).meta.adCount === n, [key, n])
  const shot = async (name) => {
    await p.evaluate(() => Promise.all([...document.images].map((i) => i.decode())))
    await p.screenshot({ path: shots + '/' + name + '-cn.png', animations: 'disabled' })
  }
  const gaps = []
  async function clearCapsule(selector) {
    const buttons = await p.locator(selector).evaluateAll(
      (list, c) =>
        list.map((el) => {
          const r = el.getBoundingClientRect()
          return {
            action: el.dataset.act,
            gap: Math.max(c.left - r.right, r.left - c.right, c.top - r.bottom, r.top - c.bottom),
          }
        }),
      capsule,
    )
    assert(buttons.length > 0)
    for (const b of buttons) assert(b.gap >= 0, JSON.stringify(b))
    gaps.push(...buttons.map((b) => b.gap))
  }

  mkdirSync(shots, { recursive: true })
  await p.goto(server.resolvedUrls.local[0])
  await p.waitForSelector('.home')
  assert.equal(await p.locator('html').getAttribute('lang'), 'zh-Hans')
  assert.equal((await snap()).shards, 0)
  assert.equal(await button('benefits').innerText(), '🎁 福利')
  await clearCapsule('.corners button')
  const icon = './assets/taptap-icon-512.png'
  assert.equal(await p.locator('.hero > img').getAttribute('src'), icon)
  assert.equal(await p.locator('link[rel=icon]').getAttribute('href'), icon)
  assert.equal(await p.locator('.hero .mini').count(), 0)
  await shot('01-home')
  await click('settings')
  await p.waitForSelector('dialog[open]')
  assert.equal(await p.locator('#language').count(), 0)
  await click('close')
  await click('benefits')
  for (const [cmd, title] of [
    ['shortcut', '添加到桌面'],
    ['friends', '分享给好友'],
    ['supply', '看广告领补给'],
  ])
    assert((await button(cmd).innerText()).includes(title))
  await shot('02-benefits')
  await click('shortcut')
  await p.waitForSelector('[data-act=shortcut]:disabled')
  assert.equal((await snap()).shards, 60)
  // Playwright's locator.click() waits forever on disabled buttons. Use the physical point.
  const box = await button('shortcut').boundingBox()
  await p.mouse.click(box.x + box.width / 2, box.y + box.height / 2)
  assert.equal((await trace()).shortcuts, 1)
  assert.equal((await saved()).meta.shards, 60)
  assert((await saved()).meta.receipts['growth/shortcut'])
  await click('friends')
  await p.waitForFunction(() => window.trace.shares === 1)
  const share = await trace()
  assert.equal(share.boards, 1)
  assert.deepEqual(share.template, { templateId: 'fixture', sceneParam: 'source=legion' })
  assert.equal(share.beforeShare, 60)
  assert.equal((await snap()).shards, 90)
  assert(Object.keys((await saved()).meta.receipts).some((k) => /^growth\/share\/\d+\/1$/.test(k)))

  await p.waitForFunction(() => window.trace.options.length === 1)
  assert.deepEqual((await trace()).events, [])
  await click('supply')
  await waitForCount(1)
  const first = await trace()
  assert.equal(first.hasUnitId, false)
  assert.deepEqual(first.options, [{ orientation: 'landscape' }])
  assert.deepEqual(first.events, ['show', 'load', 'show'])
  assert.equal((await snap()).shards, 120)
  const earned = (await saved()).meta
  assert.equal(earned.shards, 120)
  await p.evaluate(() => {
    window.skip = true
  })
  await click('supply')
  await p.waitForFunction(() => window.trace.closes.length === 2)
  assert.deepEqual((await trace()).closes, [true, false])
  assert.deepEqual((await saved()).meta, earned)
  assert.equal((await snap()).shards, 120)
  await click('close')
  await click('play')
  assert.equal((await snap()).nudges, 2)
  assert.match(await button('spin').innerText(), /征召/)
  await click('drawer')
  assert.match(await p.locator('.dock').innerText(), /符阵/)
  await click('drawer')
  const sizes = [[1376, 1032], [1280, 720], [960, 540], [932, 430], [844, 390]]
  for (const [width, height] of sizes) {
    await p.setViewportSize({ width, height })
    assert.equal(await p.locator('.handle').count(), 0)
    const board = p.locator('.machine.rune-board .cabinet')
    assert(await board.isVisible())
    assert.equal(await board.locator('.column > .tile').count(), 9)
    const layout = await board.evaluate((el) => {
      const panel = el.parentElement.getBoundingClientRect()
      const box = el.getBoundingClientRect()
      const grid = el.querySelector('.reels').getBoundingClientRect()
      return {
        shaft: getComputedStyle(el).getPropertyValue('--shaft').trim(),
        overflow: Math.max(
          el.scrollWidth - el.clientWidth,
          el.scrollHeight - el.clientHeight,
          panel.left - box.left,
          box.right - panel.right,
          panel.top - box.top,
          box.bottom - panel.bottom,
        ),
        gridRatio: grid.width / grid.height,
        offset: Math.abs(grid.left - box.left - (box.right - grid.right)),
      }
    })
    const detail = width + 'x' + height + ' ' + JSON.stringify(layout)
    assert.equal(layout.shaft, '0px', detail)
    assert.equal(layout.overflow, 0, detail)
    assert(Math.abs(layout.gridRatio - 1) < 0.001 && layout.offset < 1, detail)
  }
  console.log('Rune board:', sizes.map((s) => s.join('x')).join(', '), '0 handles, 0px overflow')
  // Spend the actual starting resources. No run fixture or direct state mutations.
  for (let i = 0; i < 10 && (await button('spin').isEnabled()); i++) {
    await click('spin')
    assert.equal(await p.locator('.drum').count(), 0)
    await advance(4000)
  }
  assert(await button('spin').isDisabled())
  for (let i = 0; i < 6 && (await snap()).nudges; i++) {
    if (!(await p.locator('.arrows.show').count())) await click('toggle')
    await click(i % 2 ? 'nudge:0:-1' : 'nudge:0:1')
    await advance(2500)
  }
  const empty = await snap()
  assert.equal(empty.nudges, 0)
  assert.match(await button('gold').innerText(), /\+12G/)
  assert.match(await button('refill').innerText(), /\+2/)
  await clearCapsule('header button')
  await p.waitForFunction(() => !document.querySelector('.summon,.flyingCoin'))
  await shot('03-hud')
  await click('gold')
  await waitForCount(2)
  const topped = await snap()
  assert.equal(topped.gold, empty.gold + 12)
  assert.equal(topped.shards, 160)
  assert.equal(topped.theme, 'sunforge')
  assert(await button('spin').isEnabled())
  await click('refill')
  await waitForCount(3)
  assert.equal((await snap()).nudges, 2)
  assert(await button('toggle').isEnabled())

  for (let i = 0; i < 5; i++) {
    if ((await snap()).mode === 'shrine') await click('shrine:2')
    await click('battle')
    await advance(80000)
    if ((await snap()).mode === 'defeat') break
  }
  const lost = await snap()
  assert.equal(lost.mode, 'defeat')
  assert.equal(lost.hearts, 0)
  await p.waitForSelector('.result [data-act=share]:enabled')
  await p.waitForSelector('body > output', { state: 'hidden' })
  await shot('04-revive')
  await click('revive')
  await waitForCount(4)
  const revived = await snap()
  assert.equal(revived.wave, lost.wave)
  assert.equal(revived.mode, 'prepare')
  assert.equal(revived.hearts, 1)
  assert.equal(revived.gold, lost.gold + 8)
  assert.equal((await trace()).options.length, 1)
  const before = await saved()
  assert(before.revived)
  assert.equal(
    await p.evaluate((k) => localStorage.getItem(k) === sessionStorage.getItem(k), key),
    true,
  )
  await p.evaluate(() => localStorage.clear())
  await p.reload()
  await p.waitForSelector('.home')
  assert.deepEqual((await trace()).reads, [key])
  assert.equal((await snap()).shards, before.meta.shards)
  assert.equal((await snap()).theme, before.meta.activeTheme)
  await click('continue')
  assert.equal((await snap()).wave, lost.wave)
  assert.equal((await snap()).hearts, 1)
  // Force a new save from the restored in-memory state without changing the final theme.
  await click('benefits')
  assert(await button('shortcut').isDisabled())
  await click('theme:classic')
  await click('theme:sunforge')
  const after = await saved()
  for (const field of ['shards', 'themes', 'activeTheme', 'receipts', 'adCount', 'shortcutBonus'])
    assert.deepEqual(after.meta[field], before.meta[field], field)
  assert(after.revived)
  console.log(
    'zh-Hans; capsule min clearance',
    Math.min(...gaps),
    'px; shards 0 → 60 → 90 → 120 → 120',
  )
  console.log(
    'Gold',
    empty.gold,
    '→',
    topped.gold,
    'nudges 0 → 2; revive wave',
    lost.wave,
    'gold',
    lost.gold,
    '→',
    revived.gold,
  )
  console.log(
    'Restored',
    after.meta.shards,
    'shards,',
    Object.keys(after.meta.receipts).length,
    'receipts,',
    after.meta.themes,
    'ads',
    after.meta.adCount,
  )
  for (let count = 5; count <= 12; count++) {
    await click('supply')
    await waitForCount(count)
  }
  assert(await button('supply').isDisabled())
  assert.equal((await saved()).meta.adCount, 12)
  assert.deepEqual(errors, [])
  console.log('ZIP UI passed:', browser.version(), '844x390, 4 screenshots, 12/12 cap, 0 errors')
} finally {
  if (errors.length) console.error(errors)
  await browser?.close()
  server?.httpServer.close()
  rmSync(temp, { recursive: true, force: true })
}
