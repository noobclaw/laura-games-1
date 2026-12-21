import assert from 'node:assert/strict'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { chromium } from 'playwright-core'
import { preview } from 'vite'
const dir = 'qa/m3-shots'
mkdirSync(dir, { recursive: true })
const server = await preview({ preview: { host: '127.0.0.1', port: 0 } })
const languages = ['en', 'zh-Hant', 'zh-Hans', 'ja', 'ko', 'de', 'fr', 'es', 'pt-BR', 'it']
const errors = [],
  overflow = [],
  checks = []
let browser
try {
  browser = await chromium.launch().catch(() => chromium.launch({ channel: 'chrome' }))
  for (const lang of languages) {
    const p = await browser.newPage({
      viewport: { width: 844, height: 390 },
      deviceScaleFactor: 2,
      locale: lang === 'en' ? 'it-IT' : 'en-US',
      isMobile: true,
      hasTouch: true,
    })
    p.setDefaultTimeout(15000)
    p.on('pageerror', (e) => errors.push([lang, 'page', e.message]))
    p.on('console', (m) => {
      if (m.type() === 'error') errors.push([lang, 'console', m.text()])
    })
    p.on('response', (r) => {
      if (r.status() >= 400) errors.push([lang, r.status(), r.url()])
    })
    await p.addInitScript(() => {
      window.open = (url) => {
        window.opened = url
      }
      const draw = CanvasRenderingContext2D.prototype.fillText
      CanvasRenderingContext2D.prototype.fillText = function (...args) {
        if (this.canvas.id === 'poster') (this.canvas.labels ??= []).push(args[0])
        return draw.apply(this, args)
      }
      const random = crypto.getRandomValues.bind(crypto)
      crypto.getRandomValues = (a) =>
        a instanceof Uint32Array && a.length === 1 ? a.fill(1) : random(a)
    })
    const dict = JSON.parse(readFileSync('src/i18n/' + lang + '.json'))
    const click = (k) =>
      p
        .locator('[data-act="' + k + '"]')
        .first()
        .tap()
    const snap = () => p.evaluate(() => JSON.parse(window.render_game_to_text()))
    const advance = (ms) => p.evaluate((t) => window.advanceTime(t), ms)
    const shot = (name) => p.screenshot({ path: dir + '/' + name + '.png' })
    const audit = async (screen, root) => {
      const issues = await p.locator(root).evaluate((base) => {
        const bad = []
        const nodes = [base, ...base.querySelectorAll('*')]
        for (const el of nodes) {
          if (
            !(el instanceof HTMLElement) ||
            !el.clientWidth ||
            getComputedStyle(el).visibility === 'hidden' ||
            el.matches('option')
          )
            continue
          const rect = el.getBoundingClientRect()
          const scroller = el.matches('.bench')
          const style = getComputedStyle(el)
          // Decorative shadows and positioned ornaments may extend into visible padding.
          if (
            (!scroller && el.scrollWidth > el.clientWidth + 1 && style.overflowX !== 'visible') ||
            (el.scrollHeight > el.clientHeight + 1 &&
              !scroller &&
              !el.matches('dialog') &&
              style.overflowY !== 'visible')
          )
            bad.push([
              el.className || el.tagName,
              el.scrollWidth - el.clientWidth,
              el.scrollHeight - el.clientHeight,
            ])
          for (const n of el.childNodes) {
            if (n.nodeType !== 3 || !n.textContent.trim()) continue
            const range = document.createRange()
            range.selectNodeContents(n)
            for (const r of range.getClientRects()) {
              const card = el.closest('.cards article')
              const box = card?.getBoundingClientRect() || rect
              if (
                r.left < box.left - 2 ||
                r.right > box.right + 2 ||
                r.top < box.top - 3 ||
                r.bottom > box.bottom + 3 ||
                (!card && (r.left < 0 || r.right > innerWidth)) ||
                (!base.matches('dialog') && (r.top < 0 || r.bottom > innerHeight))
              )
                bad.push([
                  n.textContent.slice(0, 42),
                  Math.round(r.left),
                  Math.round(r.right),
                  Math.round(r.top),
                  Math.round(r.bottom),
                ])
            }
          }
        }
        return bad
      })
      if (issues.length) overflow.push({ lang, screen, issues })
      checks.push(lang + '/' + screen)
    }
    await p.goto(server.resolvedUrls.local[0], { waitUntil: 'load' })
    await p.waitForSelector('.home')
    assert((await p.locator('.home button').count()) <= 10)
    const switchTo = async (id) => {
      await p.selectOption('dialog #language', id)
      assert.equal(await p.locator('html').getAttribute('lang'), id)
      assert(await p.locator('dialog[open]').isVisible())
    }
    await click('settings')
    assert.deepEqual(await p.locator('dialog > :nth-child(2) select option').allTextContents(), [
      'English',
      '繁體中文',
      '简体中文',
      '日本語',
      '한국어',
      'Deutsch',
      'Français',
      'Español',
      'Português (Brasil)',
      'Italiano',
    ])
    assert.equal(await p.locator('dialog > :nth-child(3)').getAttribute('data-act'), 'privacy')
    await switchTo(lang)
    assert.equal(await p.locator('dialog h2').textContent(), dict.settings)
    assert.equal(await p.locator('dialog').evaluate((d) => d.scrollTop), 0)
    assert(
      await p
        .locator('[data-act=privacy]')
        .evaluate((e) => e.getBoundingClientRect().bottom < innerHeight),
    )
    await audit('settings', 'dialog')
    await shot('settings-' + lang)
    await click('privacy')
    assert.equal(await p.evaluate(() => window.opened), 'https://256btc.com/privacy/?lang=' + lang)
    await click('close')
    await audit('home', '.home')
    await shot('home-' + lang)
    await click('codex')
    await click('card')
    await p.waitForSelector('dialog [data-act=share]:enabled')
    await p.check('#hideSeed')
    await p.waitForSelector('dialog [data-act=share]:enabled')
    const hidden = await p.locator('#poster').evaluate((c) => c.toDataURL())
    assert(
      !(await p
        .locator('#poster')
        .evaluate((c, seed) => c.labels.includes(seed), dict.seed.replace('{n}', '1'))),
    )
    await p.uncheck('#hideSeed')
    await p.waitForSelector('dialog [data-act=share]:enabled')
    assert(await p.locator('#poster').evaluate((c, url) => c.toDataURL() !== url, hidden))
    assert(
      await p
        .locator('#poster')
        .evaluate((c, seed) => c.labels.includes(seed), dict.seed.replace('{n}', '1')),
    )
    await click('close')
    await click('play')
    await click('spin')
    await advance(3200) // Finish the win overlay before measuring the stationary reel bounds.
    assert.equal((await snap()).tutorial, 'nudge')
    const arrows = await p.locator('.arrows.show button').evaluateAll((nodes) =>
      nodes.map((el, i) => {
        const r = el.getBoundingClientRect(),
          box = document
            .querySelectorAll('.column')
            [i % 3].children[i < 3 ? 0 : 2].getBoundingClientRect()
        return (
          r.width >= 44 &&
          r.height >= 41 &&
          Math.abs(r.x + r.width / 2 - (box.x + box.width / 2)) < 3 &&
          (i < 3 ? r.bottom < box.y + box.height / 2 : r.top > box.y + box.height / 2)
        )
      }),
    )
    assert.equal(arrows.filter(Boolean).length, 6)
    assert((await p.locator('.arrows.show .on').count()) > 0)
    const hud = await p.locator('header > *:visible').allTextContents()
    assert(hud.length && hud.filter((text) => text.trim()).length <= 5)
    await audit('hud', '.game')
    await shot('hud-' + lang)
    if (lang === 'en') await shot('hud-nudge-fixed')
    await click('nudge:1:-1')
    await click('bench:0')
    await click('cell:5')
    await click('battle')
    await advance(80000)
    assert.equal((await snap()).wave, 2)
    await click('bench:0')
    await click('cell:0')
    const before = await snap()
    assert(before.army.length > 1)
    await click('pause')
    await switchTo(lang === 'en' ? 'ja' : 'en')
    await switchTo(lang)
    await click('resume')
    assert.deepEqual(await snap(), before)
    await click('shop')
    await audit('shop', 'dialog')
    await shot('shop-' + lang)
    await click('more')
    await audit('shop-more', 'dialog')
    assert.equal(await p.locator('.cards article').count(), 2)
    await click('more')
    if (lang === 'en') await click('buy:plates')
    await click('next')
    if (lang === 'en') {
      for (let i = 0; i < 20 && (await snap()).mode !== 'defeat'; i++) {
        if ((await snap()).mode === 'shrine') await click('shrine:2')
        if ((await snap()).mode === 'decree')
          await p.locator('[data-act^="decree:"]').first().click()
        if (!(await snap()).army[1].promotionId) {
          await click('spin')
          await advance(3200)
          const best = await p
            .locator('.arrows button.on')
            .evaluateAll(
              (nodes) =>
                nodes.sort(
                  (a, b) => parseInt(b.textContent.slice(2)) - parseInt(a.textContent.slice(2)),
                )[0]?.dataset.act,
            )
          if (best) {
            await click('toggle')
            await click(best)
          }
          while ((await snap()).bench.length) {
            await click('bench:0')
            await click('cell:0')
            if (await p.locator('dialog[open] [data-act="promote:gale_volley"]').count())
              await click('promote:gale_volley')
          }
        }
        await click('battle')
        await advance(80000)
      }
      assert.equal((await snap()).mode, 'defeat')
      assert.equal((await snap()).army[1].promotionId, 'gale_volley')
      const [download] = await Promise.all([p.waitForEvent('download'), click('share')])
      const path = dir + '/share-card-1080x1350.png'
      await download.saveAs(path)
      const png = readFileSync(path)
      assert.equal(png.subarray(1, 4).toString(), 'PNG')
      assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20)], [1080, 1350])
      assert(png.length > 50000)
      assert(
        await p
          .locator('#poster')
          .evaluate(
            (c) =>
              new Set(
                new Uint32Array(c.getContext('2d').getImageData(0, 0, 1080, 1350).data.buffer),
              ).size > 1000,
          ),
      )
    }
    await p.reload()
    await p.waitForSelector('.home')
    assert.equal(await p.locator('html').getAttribute('lang'), lang)
    await p.close()
    console.log(lang, checks.length, overflow.length, errors.length)
  }
  // Native bridge contract, with clock and first boss save controlled only in this test page.
  const native = await browser.newPage({
    locale: 'zh-TW',
    reducedMotion: 'reduce',
    viewport: { width: 844, height: 390 },
      deviceScaleFactor: 2,
  })
  native.on('pageerror', (e) => errors.push(['native-mock', 'page', e.message]))
  native.on('console', (m) => {
    if (m.type() === 'error') errors.push(['native-mock', 'console', m.text()])
  })
  await native.addInitScript(() => {
    window.sent = []
    window.webkit = {
      messageHandlers: {
        reellegion: {
          postMessage: ({ action, value }) => window.sent.push([action, value?.slice(0, 80)]),
        },
      },
    }
    localStorage.setItem(
      'reellegion.v1',
      JSON.stringify({
        wave: 5,
        meta: { runs: 1, installedAt: Date.now() - 4 * 86400000 },
        army: [{ unitId: 'aegis_pawn', bonusAtk: 5000, bonusHp: 20000 }],
      }),
    )
  })
  await native.goto(server.resolvedUrls.local[0])
  await native.waitForFunction(() => window.sent.some(([a]) => a === 'ready'))
  assert.equal(await native.locator('html').getAttribute('lang'), 'zh-Hant')
  const press = (key) =>
    native
      .locator('[data-act=' + key + ']')
      .first()
      .click()
  await press('settings')
  assert(await native.locator('[data-pref=reducedMotion]').isChecked())
  assert(await native.locator('[data-pref=reducedFlash]').isChecked())
  await press('privacy')
  await press('close')
  await press('codex')
  await press('card')
  await press('share')
  await press('close')
  await press('continue')
  await press('battle')
  await native.evaluate(() => {
    const now = performance.now.bind(performance)
    performance.now = () => now() + 360000
    window.dispatchEvent(new CustomEvent('reellegion-phase', { detail: 'background' }))
    window.advanceTime(80000)
  })
  assert.equal(await native.evaluate(() => JSON.parse(window.render_game_to_text()).mode), 'combat')
  await native.evaluate(() => {
    window.dispatchEvent(new CustomEvent('reellegion-phase', { detail: 'active' }))
    window.advanceTime(80000)
  })
  const sent = await native.evaluate(() => window.sent)
  assert(
    sent.some(([k, v]) => k === 'openPrivacy' && v === 'https://256btc.com/privacy/?lang=zh-Hant'),
  )
  assert(sent.some(([k, v]) => k === 'shareImage' && v.startsWith('data:image/png;base64,')))
  assert(sent.some(([k]) => k === 'haptic'))
  assert.equal(sent.filter(([k]) => k === 'requestReview').length, 1)
  assert(
    await native.evaluate(
      () => JSON.parse(localStorage.getItem('reellegion.v1')).meta.lastReviewPrompt > 0,
    ),
  )
  await native.close()
  const report = {
    nativeBridgeMock: [...new Set(sent.map(([k]) => k))],
    browser: browser.version(),
    viewport: [844, 390],
    checks,
    errors,
    overflow,
  }
  writeFileSync('qa/m3-report.json', JSON.stringify(report, null, 2) + '\n')
  assert.deepEqual(errors, [])
  assert.deepEqual(overflow, [])
} finally {
  await browser?.close()
  server.httpServer.close()
}
