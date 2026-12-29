import { chromium } from 'playwright-core'
import { preview } from 'vite'
import { resolve } from 'node:path'
import assert from 'node:assert/strict'
import { mkdirSync } from 'node:fs'
export const out = 'qa/p233'
mkdirSync(out, { recursive: true })
export const cdns = [
  'https://wstatic-01-ali.233leyuan.com/common/skills/233-ds/sdk.js',
  'https://cdn.233xyx.com/h5ad/metah5ad_v1.min.js',
]
export async function serve(dir = 'dist-p233') {
  const server = await preview({
    configFile: false,
    base: './',
    build: { outDir: resolve(dir) },
    preview: { host: '127.0.0.1', port: 0 },
  })
  return { url: server.resolvedUrls.local[0] + 'index.html', close: () => server.httpServer.close() }
}
export async function launch() {
  return chromium.launch().catch(() => chromium.launch({ channel: 'chrome' }))
}
export function controls(p, touch = true) {
  const btn = (k) => p.locator('[data-act="' + k + '"]:visible').last()
  const hit = async (k) => {
    await p.waitForFunction(() =>
      Array.from(document.images).every((img) => img.complete && img.naturalWidth > 0),
    )
    const target = typeof k === 'string' ? btn(k) : k
    await target.waitFor({ state: 'visible' })
    if (touch) await target.tap()
    else await target.click()
  }
  const save = () => p.evaluate(() => JSON.parse(localStorage.getItem('reellegion.v1')))
  const wait = async (sel) => p.locator(sel).first().waitFor({ state: 'visible' })
  const begin = async () => {
    await hit('play')
    await wait('dialog[open][data-panel=modes]')
    await hit('bp:0')
    await hit('play')
    if (await btn('confirm').count()) await hit('confirm')
    await wait('.prepare .rune-board')
    assert.equal((await save()).phase, 'prepare')
  }
  const summon = async () => {
    const before = await save()
    await hit('spin')
    await wait('.prepare [data-act=spin]:enabled, .prepare [data-act=battle]:enabled')
    assert.equal((await save()).spins, before.spins + 1)
    if ((await save()).tutorial === 'nudge') {
      await hit('nudge:1:-1')
      assert.equal((await save()).tutorial, 'absorb')
      await hit('bench:0')
      const unit = (await save()).army[0]
      await hit('cell:' + (unit.row * 3 + unit.col))
      assert.equal((await save()).tutorial, 'battle')
    }
  }
  return { btn, hit, save, wait, begin, summon }
}
