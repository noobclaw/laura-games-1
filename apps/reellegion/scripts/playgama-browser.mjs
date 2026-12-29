import assert from 'node:assert/strict'
import { createServer } from 'node:http'
import { execFileSync } from 'node:child_process'
import { mkdtempSync, readFileSync, rmSync, readdirSync } from 'node:fs'
import { extname, resolve } from 'node:path'
import { chromium } from 'playwright-core'
import { sha256, readJson, validateConfig, sdkUrl, zip, configName } from './playgama-common.mjs'

export const shots = 'qa/playgama-shots'

export const sdkPath = process.env.PLAYGAMA_BRIDGE_JS

export async function withGame(run) {
  const tmp = mkdtempSync(resolve('dist/.pg-'))
  const dir = resolve(tmp, 'game')
  assert.equal(sha256(zip), readJson('dist/playgama-build-report.json').sha256)
  let browser, server
  try {
    execFileSync('unzip', ['-q', zip, '-d', dir])
    const files = readdirSync(dir, { recursive: true })
    assert(files.includes('index.html') && files.includes(configName))
    const art = files.filter((name) => name.endsWith('.webp'))
    validateConfig(readJson(resolve(dir, configName)))
    const types = {
      '.wav': 'audio/wav',
      '.png': 'image/png',
      '.html': 'text/html',
      '.js': 'text/javascript',
      '.css': 'text/css',
      '.json': 'application/json',
      '.webp': 'image/webp',
    }
    server = createServer((req, res) => {
      const name = new URL(req.url, 'http://localhost').pathname.slice(1) || 'index.html'
      if (!files.includes(name) || !types[extname(name)]) return res.writeHead(404).end()
      res.setHeader('Content-Type', types[extname(name)])
      res.end(readFileSync(resolve(dir, name)))
    })
    await new Promise((ok, fail) => server.once('error', fail).listen(0, '127.0.0.1', ok))
    browser = await chromium.launch({
      executablePath: process.env.CHROME,
      headless: true,
    })
    await run({ browser, art, url: 'http://127.0.0.1:' + server.address().port })
  } finally {
    await browser?.close()
    server?.close()
    rmSync(tmp, { recursive: true, force: true })
  }
}

// Only the mock replaces the host and supplies a repeatable run. Storage lives
// in the test process across navigations, independent of browser storage APIs.
function mockBridge({ language, seed, rewarded, audio, paused, initial }) {
  const listeners = {},
    log = [],
    buses = []
  const on = (key, fn) => {
    ;(listeners[key] ||= []).push(fn)
  }
  const qa = (window.qa = {
    log,
    buses,
    initial,
    emit: (key, value) => {
      for (const fn of listeners[key + '_state_changed'] || []) fn(value)
    },
  })
  const sdk = (window.bridge = {
    version: '2.5.3',
    initialize: async () => log.push(['initialize', sdk.engine, sdk.gameVersion]),
    setGameLoadingProgress: (n) => log.push(['progress', n, !!document.querySelector('.home')]),
    storage: {
      async get(keys, parse) {
        log.push(['get', keys, parse])
        return keys.map((k) => initial[k] ?? null)
      },
      async set(...args) {
        if (args.length !== 2 || typeof args[0] !== 'string') throw Error('storage.set signature')
        const [key, value] = args
        initial[key] = value
        log.push(['set', key])
        await window.persist(key, value)
      },
      flush: async () => log.push(['flush']),
    },
    platform: {
      language,
      isAudioEnabled: audio,
      isPaused: paused,
      on,
      sendMessage: async (...args) => log.push(args),
    },
    advertisement: {
      isRewardedSupported: rewarded,
      isInterstitialSupported: true,
      on,
      showInterstitial: (id) => log.push(['showInterstitial', id]),
      showRewarded: (id) => log.push(['showRewarded', id]),
    },
  })
  const random = crypto.getRandomValues.bind(crypto)
  crypto.getRandomValues = (a) =>
    a instanceof Uint32Array && a.length === 1 ? a.fill(seed) : random(a)
  window.AudioContext = class extends AudioContext {
    constructor(...args) {
      super(...args)
      qa.audio = this
    }
    createGain() {
      const g = super.createGain()
      if (buses.length < 2) buses.push(g)
      return g
    }
  }
}

export async function openGame({ browser, url, art }, width, height, options = {}) {
  const {
    real = false,
    touch = false,
    language = 'en',
    seed = 1,
    rewarded = true,
    audio = true,
    paused = false,
  } = options
  if (real) assert(sdkPath, 'Set PLAYGAMA_BRIDGE_JS to the Bridge JS file')
  const page = await browser.newPage({
    viewport: { width, height },
    isMobile: touch,
    hasTouch: touch,
    locale: 'en-US',
    deviceScaleFactor: 1,
    serviceWorkers: 'block',
  })
  page.setDefaultTimeout(13000)
  const errors = [],
    config = [],
    storage = options.storage || {},
    requests = [],
    steps = []
  page.on('pageerror', (e) => errors.push('pageerror ' + e.stack))
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push('console.error ' + m.text())
  })
  page.on('requestfailed', (r) => errors.push('failed ' + r.url() + ' ' + r.failure()?.errorText))
  page.on('response', (r) => {
    if (r.status() >= 400) errors.push(r.status() + ' ' + r.url())
    if (r.url() === url + '/' + configName) config.push(r.status())
  })
  if (!real)
    await page.exposeFunction('persist', (key, value) => {
      storage[key] = value
    })
  else
    await page.addInitScript(() => {
      window.overlayEvents = []
      new MutationObserver((records) => {
        for (const r of records)
          for (const n of r.addedNodes)
            if (n.id === 'loading-overlay') window.overlayEvents.push('shown')
        if (window.overlayEvents.at(-1) === 'shown' && !document.getElementById('loading-overlay'))
          window.overlayEvents.push('removed')
      }).observe(document, { childList: true, subtree: true })
    })
  await page.route('**/*', (route) => {
    const address = route.request().url()
    if (address === sdkUrl) {
      requests.push(address)
      return route.fulfill({
        contentType: 'text/javascript',
        ...(real
          ? { path: sdkPath }
          : {
              body:
                '(' +
                mockBridge.toString() +
                ')(' +
                JSON.stringify({ language, seed, rewarded, audio, paused, initial: storage }) +
                ')',
            }),
      })
    }
    if (new URL(address).origin !== url) return route.abort()
    return route.continue()
  })
  const wait = (selector) => page.waitForSelector(selector)
  const button = (k) =>
    page.locator(
      'dialog[open] [data-act="' +
        k +
        '"], body:not(:has(dialog[open])) main [data-act="' +
        k +
        '"]',
    )
  async function click(k) {
    await page.waitForTimeout(45)
    if (touch) await button(k).tap()
    else await button(k).click()
  }
  async function boot(reload = false) {
    if (reload) {
      await page.waitForLoadState('networkidle')
      await page.evaluate(() => Promise.all([...document.images].map((im) => im.decode())))
      await page.reload()
    } else await page.goto(url)
    await wait('main .home')
    if (real) await page.waitForFunction(() => window.overlayEvents.includes('removed'))
    else await page.waitForFunction(() => qa.log.some(([k]) => k === 'game_ready'))
    await page.locator('#loading-overlay').waitFor({ state: 'hidden' })
    await page.evaluate(() => document.fonts.ready)
    await page.evaluate(
      (files) => Promise.all(files.map((src) => Object.assign(new Image(), { src }).decode())),
      art,
    )
    assert.deepEqual(errors, [])
  }
  try {
    await boot()
  } catch (e) {
    console.error(
      errors,
      await page.evaluate(() => [
        window.bridge?.version,
        document.body?.innerText,
        window.overlayEvents,
      ]),
    )
    throw e
  }
  return {
    page,
    wait,
    click,
    button,
    errors,
    config,
    requests,
    steps,
    storage,
    real,
    rewarded,
    boot,
    size: width + 'x' + height,
    touch,
    profile: () => JSON.parse(storage['reellegion.v1']),
    log: () => page.evaluate(() => qa.log),
    emit: (key, value) => page.evaluate(([key, value]) => qa.emit(key, value), [key, value]),
  }
}

// Measure controls, real text fragments and their clipping ancestors on the active surface.
export async function check(g, screen, capture = false) {
  const { page } = g
  await page.evaluate(async () => {
    await document.fonts.ready
    await Promise.all([...document.images].map((im) => im.decode()))
  })
  const result = await page.evaluate(() => {
    const root = document.querySelector('dialog[open]') || document.querySelector('main')
    const issues = [],
      controls = []
    const viewport = document.documentElement
    if (
      viewport.scrollWidth > innerWidth ||
      viewport.scrollHeight > innerHeight ||
      scrollX ||
      scrollY
    )
      issues.push('page overflow')
    if (
      document.querySelector(
        'a[href],input,textarea,[data-act=share],[data-act=privacy],[data-act=rate],[data-act=feedback]',
      )
    )
      issues.push('forbidden control')
    if ([...document.images].some((i) => !i.complete || !i.naturalWidth))
      issues.push('broken image')
    const visible = (el) => el.checkVisibility({ visibilityProperty: true, opacityProperty: true })
    function bounds(box, parent, label) {
      if (!box.width || !box.height) return
      let left = 0,
        right = innerWidth,
        top = 0,
        bottom = innerHeight
      for (let p = parent; p; p = p.parentElement) {
        const style = getComputedStyle(p),
          r = p.getBoundingClientRect()
        if (style.overflowX === 'hidden' || style.overflowX === 'clip') {
          left = Math.max(left, r.left)
          right = Math.min(right, r.right)
        }
        if (style.overflowY === 'hidden' || style.overflowY === 'clip') {
          top = Math.max(top, r.top)
          bottom = Math.min(bottom, r.bottom)
        }
      }
      if (
        box.left < left - 1 ||
        box.right > right + 1 ||
        box.top < top - 1 ||
        box.bottom > bottom + 1
      )
        issues.push([
          'clipped',
          label,
          [box.x, box.y, box.right, box.bottom].map(Math.round),
          [left, top, right, bottom].map(Math.round),
        ])
    }
    for (const el of root.querySelectorAll('*')) {
      if (!(el instanceof HTMLElement) || !visible(el) || el.matches('option')) continue
      if (el.matches('button,select,canvas')) {
        const box = el.getBoundingClientRect(),
          name = el.dataset.act || el.dataset.setting || el.id || el.tagName
        bounds(box, el, name)
        if (!el.matches('canvas')) {
          if (el.scrollWidth > el.clientWidth + 1 || el.scrollHeight > el.clientHeight + 1)
            issues.push([
              'overflow',
              name,
              el.scrollWidth - el.clientWidth,
              el.scrollHeight - el.clientHeight,
            ])
          const hit = document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2)
          if (!el.disabled && !el.contains(hit)) issues.push(['occluded', name, hit?.className])
          for (const [other, r] of controls)
            if (
              Math.min(box.right, r.right) - Math.max(box.left, r.left) > 1 &&
              Math.min(box.bottom, r.bottom) - Math.max(box.top, r.top) > 1
            )
              issues.push(['overlap', name, other])
          controls.push([name, box])
        }
      }
      for (const child of el.childNodes) {
        if (child.nodeType !== 3 || !child.textContent.trim()) continue
        const range = new Range()
        range.selectNodeContents(child)
        for (const rect of range.getClientRects()) bounds(rect, el, child.textContent)
      }
    }
    return { size: innerWidth + 'x' + innerHeight, controls: controls.length, issues }
  })
  const step = { screen, ...result }
  g.steps.push(step)
  if (capture || result.issues.length) {
    step.shot = shots + '/' + screen + '-' + g.size + '.png'
    await page.screenshot({ path: step.shot })
  }
  assert.equal(result.size, g.size)
  assert.deepEqual(g.errors, [])
  assert.deepEqual(result.issues, [], g.size + ' ' + screen + ' ' + JSON.stringify(result.issues))
}
