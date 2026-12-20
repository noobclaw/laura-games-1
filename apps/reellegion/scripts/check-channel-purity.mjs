import { execFileSync } from 'node:child_process'
import { readFileSync, readdirSync } from 'node:fs'
import { preview } from 'vite'
import { chromium } from 'playwright-core'
import assert from 'node:assert/strict'
for (const [channel, dir, deny] of [
  [
    'buyout_ios',
    'dist-buyout',
    /createRewardedVideoAd|getOnlineBattleManager|adUnitId|window(?:\.tap|\[['"]tap['"]\])|taptap|stamina|\benergy\b|(?:购买|補充|消耗|恢复|购买更多)(?:体力|精力)|(?:体力|精力)(?:不足|耗尽|用完)|\$\s*\d+\.\d{2}/i,
  ],
  [
    'taptap_h5',
    'dist-taptap',
    /StoreKit|App Store|apps\.apple\.com|fonts\.googleapis\.com|\$\d+\.\d{2}|<textarea|<input\b[^>]*type\s*=\s*["']?text|contenteditable|Game Center|恢复购买/i,
  ],
]) {
  execFileSync(process.execPath, ['node_modules/vite/bin/vite.js', 'build', '--outDir', dir], {
    env: { ...process.env, VITE_CHANNEL: channel },
    stdio: 'inherit',
  })
  const files = readdirSync(dir, { recursive: true }).filter((f) =>
    /\.(html|js|mjs|css|json|svg|txt|map)$/i.test(f),
  )
  const content = files.map((f) => readFileSync(dir + '/' + f, 'utf8')).join('\n')
  const bad = content.match(deny)
  if (bad) throw Error(dir + ' ' + content.slice(bad.index - 32, bad.index + 60))
  if (channel === 'taptap_h5') {
    for (const required of ['createRewardedVideoAd', 'getOnlineBattleManager'])
      assert(content.includes(required))
    const server = await preview({
      build: { outDir: dir },
      preview: { host: '127.0.0.1', port: 0 },
    })
    let browser
    try {
      browser = await chromium.launch().catch(() => chromium.launch({ channel: 'chrome' }))
      const page = await browser.newPage({ locale: 'de-DE', viewport: { width: 390, height: 844 } })
      const errors = []
      page.on('pageerror', (e) => errors.push(e.message))
      page.on('console', (m) => {
        if (m.type() === 'error') errors.push(m.text())
      })
      await page.addInitScript(() => {
        let fail, close
        window.counts = { create: 0, load: 0, show: 0 }
        window.tap = {
          getStorageSync: (k) => sessionStorage.getItem(k),
          setStorageSync: (k, v) => sessionStorage.setItem(k, v),
          createRewardedVideoAd(opts) {
            window.options = opts
            window.counts.create++
            return {
              onLoad() {},
              onError(f) {
                fail = f
              },
              onClose(f) {
                close = f
              },
              async load() {
                window.counts.load++
              },
              async show() {
                const n = ++window.counts.show
                if (n === 1) {
                  const e = { errCode: '2004' }
                  fail(e)
                  throw e
                }
                close({ isEnded: n > 2 })
                if (n > 2) close({ isEnded: true })
              },
            }
          },
        }
        if (!sessionStorage.length)
          localStorage.setItem(
            'reellegion.v1',
            JSON.stringify({ wave: 20, meta: { runs: 1 }, phase: 'prepare' }),
          )
      })
      await page.goto(server.resolvedUrls.local[0])
      await page.waitForSelector('.home', { timeout: 5000 })
      assert.equal(await page.locator('html').getAttribute('lang'), 'zh-Hans')
      assert(
        await page
          .locator('[data-act=settings]')
          .evaluate((el) => el.getBoundingClientRect().top >= 52),
      )
      const click = (cmd) => page.locator('[data-act=' + cmd + ']').click({ timeout: 5000 })
      await click('continue')
      await click('battle')
      await page.evaluate(() => window.advanceTime(80000))
      const saved = () => page.evaluate(() => JSON.parse(localStorage.getItem('reellegion.v1')))
      const first = await saved()
      assert.equal(first.phase, 'defeat')
      await click('bonus')
      assert.equal((await saved()).meta.shards, first.meta.shards)
      await click('bonus')
      assert.equal((await saved()).meta.shards, first.meta.shards + first.report.shards)
      assert.deepEqual(await page.evaluate(() => window.options), { orientation: 'portrait' })
      assert.deepEqual(await page.evaluate(() => window.counts), { create: 1, show: 3, load: 1 })
      assert.equal(await page.locator('[data-act=bonus]').count(), 0)
      await page.evaluate(() => localStorage.clear())
      await page.reload()
      await page.waitForSelector('.home')
      assert.equal(await page.evaluate(() => JSON.parse(window.render_game_to_text()).wave), 20)
      assert.deepEqual(errors, [])
    } finally {
      await browser?.close()
      server.httpServer.close()
    }
  }
  console.log(channel, files.length, 'text assets clean')
}
