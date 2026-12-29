import { launch, serve, controls, out, cdns } from './browser_233.mjs'
import { writeFileSync } from 'node:fs'
import assert from 'node:assert/strict'
import { setTimeout as delay } from 'node:timers/promises'
const server = await serve(),
  browser = await launch()
const p = await browser.newPage({
  viewport: { width: 390, height: 844 },
  isMobile: true,
  hasTouch: true,
})
const { begin, hit, save, wait } = controls(p)
p.setDefaultTimeout(6000)
const errors = [],
  samples = []
p.on('pageerror', (e) => errors.push(e.message))
p.on('console', (m) => {
  if (m.type() === 'error') errors.push(m.text())
})
try {
  for (const url of cdns)
    await p.route(url, (r) => r.fulfill({ contentType: 'application/javascript', body: '' }))
  await p.goto(server.url)
  await p.waitForFunction(() => window.ready)
  if (process.argv.includes('--red')) assert.equal(await p.locator('h1').innerText(), '故意失败')
  await begin()
  const started = Date.now()
  let count = 0
  for (const minute of [0, 10, 20, 30]) {
    while (Date.now() - started < minute * 60000 || count < 10) {
      const before = await save()
      await hit('pause')
      await hit('home')
      await begin()
      assert.equal((await save()).meta.runs, before.meta.runs + 1)
      assert.equal((await save()).wave, 1)
      await hit('spin')
      await wait('.prepare [data-act=battle]:enabled')
      assert.equal((await save()).spins, 1)
      assert.deepEqual(errors, [])
      count++
      if (count >= 10) await delay(Math.max(0, Math.min(18000, minute * 60000 - Date.now() + started)))
    }
    const sample = await p.evaluate(async () => {
      const frames = []
      let last = await new Promise(requestAnimationFrame)
      for (let i = 0; i < 120; i++) {
        const now = await new Promise(requestAnimationFrame)
        frames.push(now - last)
        last = now
      }
      return {
        heap: performance.memory.usedJSHeapSize,
        nodes: document.querySelectorAll('*').length,
        p95: frames.sort((a, b) => a - b)[113],
      }
    })
    samples.push({ minute, elapsed: (Date.now() - started) / 1000, count, ...sample })
    console.log(samples.at(-1))
    writeFileSync(out + '/soak.json', JSON.stringify({ samples, errors }, null, 2))
  }
  assert.deepEqual(errors, [])
} catch (e) {
  await p.screenshot({ path: out + '/soak-failure.png' })
  throw e
} finally {
  await browser.close()
  server.close()
}
