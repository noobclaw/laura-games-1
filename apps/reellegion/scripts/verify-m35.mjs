// Isolated combat/slot fixtures. Campaign progression is covered separately by verify-m2.
import assert from 'node:assert/strict'
import { mkdirSync, writeFileSync } from 'node:fs'
import { chromium } from 'playwright-core'
import { preview } from 'vite'
import {
  createState,
  fighter,
  bases,
  branches,
  serializeSave,
  applyAction,
  bosses,
  waveArmy,
} from '../dist/core/reellegion.js'

const dir = 'qa/m35-shots'
mkdirSync(dir, { recursive: true })
const server = await preview({ preview: { host: '127.0.0.1', port: 0 } })
const errors = [],
  checks = []
let browser
try {
  browser = await chromium.launch().catch(() => chromium.launch({ channel: 'chrome' }))
  async function open(state, reduce = false) {
    const p = await browser.newPage({
      viewport: { width: 390, height: 844 },
      deviceScaleFactor: 2,
      locale: 'zh-CN',
      reducedMotion: reduce ? 'reduce' : 'no-preference',
    })
    p.setDefaultTimeout(10000)
    p.on('pageerror', (e) => errors.push(e.message))
    p.on('console', (m) => {
      if (m.type() === 'error') errors.push(m.text())
    })
    state.meta.runs = 1
    await p.addInitScript((save) => {
      localStorage.setItem('reellegion.v1', save)
      localStorage.setItem('rl.preferences', JSON.stringify({ bgm: 0 }))
      const decoded = new Set()
      const decode = HTMLImageElement.prototype.decode
      HTMLImageElement.prototype.decode = async function () {
        await decode.call(this)
        if (this.src.includes('/sprites/')) decoded.add(this.src)
      }
      window.webkit = {
        messageHandlers: {
          reellegion: {
            postMessage({ action }) {
              if (action === 'ready') window.loaded = decoded.size
            },
          },
        },
      }
      const connect = AudioNode.prototype.connect
      AudioNode.prototype.connect = function (...args) {
        if (this instanceof DynamicsCompressorNode) {
          window.meter = this.context.createAnalyser()
          connect.call(this, window.meter)
        }
        return connect.apply(this, args)
      }
    }, serializeSave(state))
    await p.goto(server.resolvedUrls.local[0])
    await p.waitForFunction(() => window.loaded !== undefined)
    assert.equal(await p.evaluate(() => window.loaded), 36)
    await p.click('[data-act=continue]')
    await p.waitForSelector('.reels')
    assert.equal(await p.locator('.column img.illustration').count(), 9)
    return p
  }
  async function shot(p, name) {
    const state = await p.evaluate(() => JSON.parse(window.render_game_to_text()))
    assert(state.particles <= 300)
    checks.push({ name, tick: state.tick, particles: state.particles })
    await p.screenshot({ path: dir + '/' + name + '.png' })
  }
  for (const [index, boss] of bosses.entries()) {
    const s = createState(212)
    s.wave = 5 * (index + 1)
    s.army = [0, 1, 2].map((i) => {
      const id = bases[[1, 0, 3][i]]
      return {
        ...fighter(id),
        level: 3,
        xp: 4,
        promotionId: branches[id][i === 0 ? 0 : 1],
        row: i,
        col: i === 1 ? 2 : 0,
        bonusHp: waveArmy(s.wave).budget[0] * 10,
      }
    })
    if (index === 3) s.relicIds = ['ruby', 'comet']
    const p = await open(s)
    await shot(p, boss.skill + '-formation')
    await p.click('[data-act=battle]')
    const seek = async (tick) =>
      p.evaluate((t) => {
        const snap = () => JSON.parse(window.render_game_to_text())
        for (let i = 0; i < 200 && snap().mode === 'combat' && snap().tick < t; i++)
          window.advanceTime(40)
        return snap().tick
      }, tick)
    assert((await seek(boss.period - 22)) >= boss.period - 22)
    if (index === 2) await shot(p, 'warning')
    assert((await seek(boss.period)) >= boss.period)
    await p.evaluate(() => window.advanceTime(125))
    await shot(p, boss.skill + '-impact')
    await p.close()
  }
  const s = createState(1)
  s.strips = s.strips.map(() => Array(8).fill('coin'))
  s.coreIds = ['golden_lever']
  for (let seed = 1; seed <= 100; seed++) {
    s.rng = createState(seed).rng
    if (applyAction(s, { type: 'SPIN' }).events.some((e) => e.type === 'free_spin')) break
  }
  for (const reduced of [false, true]) {
    const p = await open(s, reduced)
    await p.click('[data-act=spin]')
    if (!reduced) {
      await p.waitForSelector('.flyingCoin')
      assert.equal(await p.locator('.overdrive polyline').count(), 8)
      await p.waitForFunction(() => !JSON.parse(window.render_game_to_text()).spinning)
      await p.waitForSelector('.flyingCoin')
      await p.waitForTimeout(280)
      await shot(p, 'jackpot')
      const peak = await p.evaluate(() => {
        const buffer = new Float32Array(window.meter.fftSize)
        window.meter.getFloatTimeDomainData(buffer)
        return Math.max(...buffer.map(Math.abs))
      })
      assert(peak > 0)
      checks.push({ audioPeak: peak })
    }
    await p.waitForFunction(() => !JSON.parse(window.render_game_to_text()).spinning)
    assert.equal(await p.evaluate(() => JSON.parse(window.render_game_to_text()).gold), 160)
    if (reduced) assert.equal(await p.locator('.flyingCoin').count(), 0)
    await p.close()
  }
  assert.deepEqual(errors, [])
  const report = { browser: browser.version(), decodedAtReady: 36, checks, errors }
  writeFileSync('qa/m35-report.json', JSON.stringify(report, null, 2) + '\n')
  console.log(report)
} finally {
  await browser?.close()
  server.httpServer.close()
}
