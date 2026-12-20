// Run after npm run build. Capture the three milestones from one new tutorial run.
import assert from 'node:assert/strict'
import { mkdirSync } from 'node:fs'
import { chromium } from 'playwright-core'
import { preview } from 'vite'
import { createState, fighter, serializeSave } from '../dist/core/reellegion.js'

const dir = 'qa/m5-shots'
mkdirSync(dir, { recursive: true })
const server = await preview({ preview: { host: '127.0.0.1', port: 0 } })
const errors = []
let browser
try {
  browser = await chromium.launch().catch(() => chromium.launch({ channel: 'chrome' }))
  const page = await browser.newPage({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2,
    locale: 'zh-CN',
    hasTouch: true,
  })
  page.setDefaultTimeout(6000)
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text())
  })
  const button = (cmd) => page.locator('[data-act="' + cmd + '"]')
  const tap = (cmd) => button(cmd).tap()
  const snap = () => page.evaluate(() => JSON.parse(window.render_game_to_text()))
  const shot = (name) => page.screenshot({ path: dir + '/' + name + '.png' })
  await page.goto(server.resolvedUrls.local[0])
  await tap('play')
  await tap('spin')
  await page.waitForSelector('[data-act="nudge:1:-1"]:enabled')
  await tap('nudge:1:-1')
  await page.waitForSelector('[data-act="fuse:2"]')
  await page.waitForTimeout(1000)
  await button('fuse:2').hover()
  assert.match(await page.innerText('.gain'), /生命.*攻击.*穿透 I/)
  await tap('cell:2')
  await tap('lock:2')
  assert.equal((await snap()).army[2].locked, true)
  assert.equal(await page.locator('dialog .feed').count(), 0)
  await tap('close')
  await tap('bench:0')
  assert.match(await page.innerText('.gain'), /穿透 I/)
  await tap('cell:2')
  await page.waitForTimeout(360)
  assert.match(await page.innerText('.burstStats'), /铭刻.*穿透 I/)
  assert.equal(await page.locator('.gain:visible').count(), 1)
  await tap('fuse:2')
  await tap('promote:bastion_golem')
  await tap('cell:3')
  assert.match(await button('feed:5:2').innerText(), /锁定主力.*\n.*穿透 II/)
  await tap('feed:5:2')
  assert.equal((await snap()).army[2].traits.pierce, 2)
  await tap('undo')
  assert.equal((await snap()).army.length, 6)
  await tap('cell:3')
  await tap('feed:5:2')
  await page.waitForTimeout(360)
  assert.match(await page.innerText('.burstStats'), /铭刻.*穿透 II/)
  await shot('01-imprint-fuse')
  await tap('cell:2')
  assert.equal(await page.locator('.traits div').count(), 2)
  await shot('02-locked-carry-inspect')
  await tap('lock:2')
  assert.equal((await snap()).army[2].locked, false)
  await tap('close')
  await tap('undo')
  await page.reload()
  await tap('continue')
  assert.equal((await snap()).army[2].locked, true)
  assert.equal((await snap()).army[2].traits.pierce, 2)
  await tap('battle')
  await page.waitForFunction(() => JSON.parse(window.render_game_to_text()).tick >= 33)
  await shot('03-imprinted-battle')
  await page.evaluate(() => window.advanceTime(15000))
  assert.equal((await snap()).wave, 2)

  await tap('cell:2')
  await tap('lock:2')
  await tap('close')
  await tap('cell:0')
  await page.locator('.feedTargets summary').tap()
  await tap('feed:1:2')
  assert.equal((await snap()).army[1].traits.pierce, 3)
  await tap('undo')
  assert.equal((await snap()).army.length, 5)

  // Independent narrow-screen fixtures exercise long translations and five traits.
  const s = createState()
  s.meta.runs = 1
  s.army[0].traits = { bulwark: 1, swift: 2, chaos: 3, lethal: 1, midas: 2 }
  s.army.push({ ...fighter('bolt_marksman'), col: 0, locked: true })
  await page.setViewportSize({ width: 320, height: 568 })
  for (const id of 'zh-Hans zh-Hant en ja ko fr de es pt-BR it'.split(' ')) {
    await page.evaluate(
      ([lang, save]) => {
        localStorage.setItem('rl.lang', lang)
        localStorage.setItem('reellegion.v1', save)
      },
      [id, serializeSave(s)],
    )
    await page.reload()
    await tap('continue')
    await tap('cell:5')
    assert.equal(await page.locator('.traits div').count(), 5)
    assert.equal(
      await page.locator('dialog').evaluate((d) => d.scrollWidth <= d.clientWidth),
      true,
      id,
    )
    await tap('feed:0:1')
    assert.equal((await snap()).army.length, 1)
  }
  assert.deepEqual(errors, [])
  console.log('M5 tutorial, lock, fusion, undo, reload, battle and 10 narrow-screen locales passed')
} finally {
  await browser?.close()
  server.httpServer.close()
}
