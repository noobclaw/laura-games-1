import { build } from 'vite'
import assert from 'node:assert/strict'
import { execFileSync, spawnSync } from 'node:child_process'
import { randomUUID, createHash } from 'node:crypto'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { parseEnv } from 'node:util'
import { launch, serve, controls, out, cdns } from './browser_233.mjs'

const mode = process.argv[2] || 'all'
const report = {
  head: execFileSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8' }).trim(),
  date: new Date(),
  zip: createHash('sha256').update(readFileSync('dist/g16-reellegion-233.zip')).digest('hex'),
  scenarios: [],
}
if (mode === 'all') {
  const red = spawnSync(process.execPath, [process.argv[1], '--red'], { encoding: 'utf8' })
  assert.equal(red.status, 1)
  assert.match(red.stderr, /233_RED_GUARD/)
  report.red = red.status
  writeFileSync(out + '/red.log', red.stderr)
  console.log('negative guard exit', red.status)
}
const server = await serve(),
  browser = await launch()
report.chromium = browser.version()
let bound
const envFile = '../../.233-agent/publish.env'
const configuredRank = process.env.GAME_233_RANK_ID ||
  (existsSync(envFile) && parseEnv(readFileSync(envFile, 'utf8')).GAME_233_RANK_ID)
const rankId = configuredRank || randomUUID()
report.productionFixture = Boolean(configuredRank)
async function fixture() {
  // With a bound build, mock only the two SDK responses, never rebuild the game.
  if (configuredRank) return server
  if (bound) return bound
  // Compile normal platform code with ephemeral, non-production identifiers.
  const dir = 'dist-p233-qa'
  Object.assign(process.env, {
    VITE_CHANNEL: 'p233_h5',
    GAME_233_ID: String(Date.now()),
    GAME_233_APP_KEY: randomUUID(),
    GAME_233_CP_ID: String(Date.now()),
    GAME_233_PKG: 'local.qa.reellegion',
    GAME_233_RANK_ID: rankId,
  })
  await build({ build: { outDir: dir }, logLevel: 'error' })
  return (bound = await serve(dir))
}
function ds(platform, options) {
  const trace = (window.trace = {
    login: 0,
    events: [],
    scores: [],
    share: [],
    boards: [],
    updates: [],
    checks: [],
    calls: 0,
    activity: 0,
    creator: 0,
  })
  let listener,
    play = { allowed: true }
  window.emitStatus = (value) => {
    play = value
    listener(value)
  }
  const user = { uid: 'tester', userName: '铸炉小队', userIcon: 'http://avatar.invalid/hero.png' }
  if (options.quota) {
    const write = Storage.prototype.setItem
    Storage.prototype.setItem = function (key, value) {
      if (key === 'reellegion.v1' && JSON.parse(value).meta.adCount)
        throw new DOMException('Storage full', 'QuotaExceededError')
      return write.call(this, key, value)
    }
  }
  const sdk = (window['233DS'] = {
    onPlayStatusChange(cb) {
      trace.events.push('listen')
      listener = cb
    },
    async init(config) {
      trace.events.push('init')
      trace.config = Object.keys(config).sort()
      trace.valid =
        Number.isSafeInteger(config.gameId) && config.gameId > 0 && Object.values(config).every(Boolean)
      return { platform, canAutoLogin: platform === 'inside' }
    },
    getPlayStatus() {
      trace.calls++
      return play
    },
    getUserInfo() {
      trace.calls++
      return options.restore ? user : null
    },
    async login() {
      trace.login++
      return { status: 'success', userInfo: user }
    },
    async fetchUserInfo() {
      trace.calls++
      return { status: 'success', userInfo: { userName: null, userIcon: null } }
    },
    async openLeaderboard(id) {
      trace.boards.push(id)
    },
    async getLeaderboardData(query) {
      trace.boards.push(query.leaderboardId)
      return { items: [{ nickname: '前锋', rank: 1, score: 505 }] }
    },
    async submitScore(data) {
      trace.scores.push({ ...data, local: JSON.parse(localStorage.getItem('reellegion.v1')).phase })
    },
    async openCreatorInfo() {
      trace.creator++
    },
    async openSharePopup(opts) {
      trace.share.push(opts)
      if (platform === 'outside') return { shareText: '邀请战友', copied: false }
    },
    async getParticipableInfo() {
      trace.calls++
      return { jumpType: 1, jumpUrl: 'app://local' }
    },
    async openActivity() {
      trace.activity++
    },
    async getPendingRewards() {
      trace.calls++
      if (options.delay)
        return new Promise((resolve) => {
          window.deliver = () =>
            resolve([{ propsId: 'late', propsCode: '50', quantity: 1, status: 'PENDING' }])
        })
      return options.rewards
        ? [
            { propsId: 'pack', propsCode: 'shard_pack', quantity: 5, status: 'PENDING' },
            { propsId: 'pack', propsCode: 'shard_pack', quantity: 5, status: 'PENDING' },
            { propsId: 'resume', propsCode: '4', quantity: 2, status: 'CLAIMING' },
            { propsId: 'invalid', propsCode: 'unknown', quantity: 10, status: 'PENDING' },
          ]
        : []
    },
    async checkPropsClaiming(id) {
      trace.checks.push(id)
      return true
    },
    async updatePropsStatus(id, status) {
      trace.updates.push([id, status])
      return true
    },
  })
  if (options.fallback) delete sdk.openLeaderboard
}
function ad() {
  const log = (window.adLog = { probes: [], shows: [] })
  window.MetaH5Ad = {
    isAdSupport(type, cb) {
      log.probes.push(type)
      window.support = cb
    },
    showAd(type, cb) {
      log.shows.push(type)
      window.finishAd = cb
    },
  }
}
async function verifyLayout(p, stage) {
  const invalid = await p.evaluate(() => {
    const issues = []
    if (
      document.documentElement.scrollWidth > innerWidth + 1 ||
      document.documentElement.scrollHeight > innerHeight + 1
    )
      issues.push('page')
    if (document.querySelector('input,textarea,[contenteditable]')) issues.push('input')
    if (!document.querySelector('#errorCard').hidden) issues.push('diagnostic')
    const dialog = document.querySelector('dialog[open]')
    const parent = dialog || document.querySelector('main')
    const nodes = parent.querySelectorAll(
      'button, .emblem, .rune-board, .arena, .hero, nav, .reels, .bar, .shopTop',
    )
    for (const el of nodes) {
      const b = el.getBoundingClientRect()
      if (
        !b.width ||
        !b.height ||
        getComputedStyle(el).visibility === 'hidden' ||
        el.closest('.bench.scrollable')
      )
        continue
      const key = el.dataset.act || el.className
      if (
        b.left < -1 ||
        b.right > innerWidth + 1 ||
        (!dialog && (b.top < -1 || b.bottom > innerHeight + 1))
      )
        issues.push([
          key,
          Math.round(b.left),
          Math.round(b.top),
          Math.round(b.right),
          Math.round(b.bottom),
        ])
      if (el.matches('button:not(.cell):not(.identity)') && el.scrollWidth > el.clientWidth + 2)
        issues.push([key, 'text', el.scrollWidth, el.clientWidth])
    }
    const track = document.querySelector('header .progress div')
    if (track && track.clientWidth && track.scrollWidth > track.clientWidth + 1)
      issues.push('wave progress clipped')
    if (parent.scrollWidth > parent.clientWidth + 1) issues.push('horizontal scroll')
    return issues
  })
  assert.deepEqual(invalid, [], stage + ' ' + JSON.stringify(invalid))
}
async function scenario(name, width, height, touch, kind, fn, options = {}) {
  const p = await browser.newPage({
    viewport: { width, height },
    isMobile: touch,
    hasTouch: touch,
    locale: 'en-US',
    ...(touch
      ? {
          userAgent:
            'Mozilla/5.0 (iPhone; CPU iPhone OS 15_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148 paradise/17500',
        }
      : {}),
  })
  const errors = [],
    loads = [],
    blocked = [],
    emptyAcks = new WeakSet()
  let cancelledAfterAck = 0
  p.setDefaultTimeout(8000)
  p.on('pageerror', (e) => errors.push('page: ' + e.message))
  p.on('console', (m) => {
    if (m.type() !== 'error') return
    if (
      kind === 'blocked' &&
      cdns.includes(m.location().url) &&
      m.text().includes('ERR_BLOCKED_BY_CLIENT')
    )
      return
    errors.push(m.text().slice(0, 140))
  })
  p.on('response', (r) => {
    if (cdns.includes(r.url())) loads.push([r.url(), r.status()])
    // Chromium may cancel the empty response stream after the SDK's fetch resolves.
    const url = new URL(r.url())
    if (url.origin === 'https://push.233leyuan.com' && url.pathname === '/wl' &&
        r.request().method() === 'POST' && r.request().resourceType() === 'fetch' &&
        r.status() === 200 && r.headers()['content-length'] === '0')
      emptyAcks.add(r.request())
    if (r.status() >= 400) errors.push([r.status(), new URL(r.url()).pathname])
  })
  p.on('requestfailed', (r) => {
    if (emptyAcks.has(r) && r.failure()?.errorText === 'net::ERR_ABORTED') {
      cancelledAfterAck++
      return
    }
    if (kind === 'blocked' && cdns.includes(r.url())) blocked.push(r.url())
    else errors.push([new URL(r.url()).pathname, r.failure()?.errorText])
  })
  const { btn, hit, save, wait, begin, summon } = controls(p, touch)
  const shot = async (label) => {
    const size = p.viewportSize()
    const path = out + '/qa-' + label + '-' + size.width + 'x' + size.height + '.png'
    await p.screenshot({ path })
    assert(readFileSync(path).length > 15000)
    await verifyLayout(p, label)
  }
  const sdk = ['outside', 'inside'].includes(kind)
  try {
    if (kind !== 'live' && kind !== 'local') {
      for (const [i, url] of cdns.entries())
        await p.route(url, (r) =>
          kind === 'blocked'
            ? r.abort('blockedbyclient')
            : r.fulfill({
                contentType: 'application/javascript',
                body: sdk
                  ? i
                    ? '(' + ad + ')()'
                    : '(' + ds + ')("' + kind + '",' + JSON.stringify(options) + ')'
                  : '',
              }),
        )
      if (sdk)
        await p.route('https://avatar.invalid/hero.png', (r) =>
          r.fulfill({ path: 'public/assets/taptap-icon-512.png' }),
        )
    }
    if (options.legacy) {
      // Remove platform features before bootstrap, leaving application state untouched.
      await p.addInitScript(() => {
        window.nativeLogin = function preserved() {}
        delete window.globalThis
        delete window.WeakRef
        delete window.FinalizationRegistry
        delete CanvasRenderingContext2D.prototype.roundRect
        delete Crypto.prototype.randomUUID
        delete HTMLDialogElement.prototype.showModal
        delete HTMLDialogElement.prototype.close
      })
    }
    const url = sdk ? (await fixture()).url : server.url
    await p.goto(url, { timeout: 35000 })
    await p.waitForFunction(() => window.ready === true)
    assert.equal(await p.locator('h1').innerText(), '齿轮铸炉军团')
    assert.equal(await p.locator('html').getAttribute('lang'), 'zh-Hans')
    assert.deepEqual(await p.evaluate(() => [innerWidth, innerHeight]), [width, height])
    await verifyLayout(p, 'home')
    if (mode === '--red') assert.fail('233_RED_GUARD')
    if (kind === 'live') {
      assert.deepEqual(loads.sort(), cdns.map((url) => [url, 200]).sort())
      assert.deepEqual(
        await p.evaluate(() => [typeof window['233DS']?.init, typeof window.MetaH5Ad?.isAdSupport]),
        ['function', 'function'],
      )
    }
    if (kind === 'blocked') assert.deepEqual(blocked.sort(), [...cdns].sort())
    await fn({ p, btn, hit, save, wait, begin, summon, shot })
    await verifyLayout(p, 'finish')
    assert.deepEqual(errors, [])
    report.scenarios.push({ name, width, height, kind, loads, blocked, cancelledAfterAck, errors, status: 'passed' })
    console.log(name, 'passed')
  } catch (e) {
    await p.screenshot({ path: out + '/failure-' + name + '.png' })
    if (errors.length) console.error(errors)
    throw e
  } finally {
    await p.close()
  }
}
async function play({ p, btn, hit, save, wait, begin, summon, shot }) {
  assert.equal(
    await p
      .locator('[data-act=shortcut],[data-act=friends],[data-act=rate],[data-act=treasury]')
      .count(),
    0,
  )
  await shot('home')
  await hit('settings')
  await verifyLayout(p, 'settings')
  await hit('pref:mute')
  await hit('close')
  await hit('benefits')
  assert.equal(await btn('supply').count(), 0)
  await hit('close')
  await hit('codex')
  await wait('[data-panel=codex][open]')
  await verifyLayout(p, 'codex')
  await hit('close')
  await begin()
  await shot('prepare')
  const undo = await btn('undo').boundingBox()
  assert(await btn('undo').isDisabled())
  const x = undo.x + undo.width / 2,
    y = undo.y + undo.height / 2
  const initial = await save()
  if (await p.evaluate(() => navigator.maxTouchPoints)) await p.touchscreen.tap(x, y)
  else await p.mouse.click(x, y)
  assert.deepEqual(await save(), initial)
  await summon()
  await hit('battle')
  await wait('.combat')
  const frame = () => p.locator('#field').evaluate((el) => el.toDataURL())
  const first = await frame()
  await p.waitForFunction((prev) => document.querySelector('#field').toDataURL() !== prev, first)
  await shot('battle')
  await p.waitForSelector('.prepare', { timeout: 45000 })
  assert.equal((await save()).wave, 2)
  await hit('shop')
  await wait('dialog.shop[open]')
  await verifyLayout(p, 'shop')
  await hit('close')
  await hit('benefits')
  await wait('dialog[open][data-panel=benefits]')
  await hit('close')
  const before = await save()
  await p.evaluate(() => Promise.all(Array.from(document.images, (img) => img.decode())))
  await p.waitForLoadState('networkidle')
  await p.reload()
  await wait('[data-act=continue]')
  await hit('continue')
  await wait('.prepare')
  assert.deepEqual(await save(), before)
  await hit('spin')
  await wait('.prepare [data-act=battle]:enabled')
  assert.equal((await save()).spins, before.spins + 1)
}
async function live({ p, hit, wait, shot, begin, save }) {
  await shot('live-cdn')
  await begin()
  await hit('spin')
  await wait('.arrows.show')
  assert.equal((await save()).tutorial, 'nudge')
  assert(await p.locator('#errorCard').isHidden())
}
try {
  if (mode === '--red') await scenario('red', 390, 844, true, 'blocked', play)
  if (['all', 'views'].includes(mode)) {
    for (const [w, h, t] of [
      [390, 844, true],
      [440, 956, true],
      [1280, 720, false],
      [1024, 600, false],
      [844, 390, true],
    ])
      await scenario('play-' + w, w, h, t, 'local', play)
  }
  if (['all', 'live'].includes(mode)) await scenario('cdn', 440, 956, true, 'live', live)
  if (['all', 'matrix'].includes(mode)) {
    await scenario(
      'blocked',
      390,
      844,
      true,
      'blocked',
      async ({ p, begin, summon, btn, hit, save }) => {
        await hit('benefits')
        assert.equal(await btn('supply').count(), 0)
        await hit('close')
        await begin()
        await summon()
        await hit('battle')
        await p.waitForSelector('.prepare', { timeout: 45000 })
        assert.equal((await save()).wave, 2)
      },
    )
    await scenario('outside', 440, 956, true, 'outside', outside, { fallback: true })
    await scenario('inside', 440, 956, true, 'inside', inside, { rewards: true })
    await scenario('guest-finish', 390, 844, true, 'outside', async ({ p, begin, hit, save, wait }) => {
      await begin()
      await hit('speed')
      await hit('speed')
      for (let i = 0; i < 8; i++) {
        if ((await save()).phase === 'shrine') await hit('shrine:2')
        await hit('battle')
        await wait('.combat')
        await p.waitForSelector('.combat', { state: 'detached', timeout: 45000 })
        if ((await save()).phase === 'defeat') break
      }
      await wait('.result')
      assert.equal((await save()).phase, 'defeat')
      assert.equal(await p.evaluate(() => trace.login), 0)
      assert.deepEqual(await p.evaluate(() => trace.scores), [])
      await hit('again')
      await wait('.prepare')
      assert.equal((await save()).wave, 1)
    })
    await scenario(
      'restored',
      390,
      844,
      true,
      'inside',
      async ({ p, wait, btn }) => {
        await wait('[data-act=activity]')
        assert.equal(await p.evaluate(() => trace.login), 0)
        assert.equal(await btn('identity').innerText(), '铸炉小队')
      },
      { restore: true },
    )
  }
  if (['all', 'races'].includes(mode)) {
    await fixture()
    const cases = ['undo', 'during-ad'].map(async (name) =>
      scenario(
        name,
        390,
        844,
        true,
        'inside',
        async ({ p, begin, hit, btn, wait, save, summon }) => {
          await wait('[data-act=activity]')
          await p.waitForFunction(() => typeof window.deliver === 'function')
          if (name === 'undo') {
            await begin()
            await summon()
            await hit('battle')
            await p.waitForSelector('.prepare', { timeout: 45000 })
            await hit('shop')
            assert((await save()).undo.length > 0)
          } else {
            await p.evaluate(() => support({ code: 0, data: 1 }))
            await hit('benefits')
            await hit('supply')
          }
          const before = await save()
          await p.evaluate(() => window.deliver())
          await p.waitForFunction(() => window.trace.updates.length === 2)
          assert.equal((await save()).meta.shards, before.meta.shards + 50)
          if (name === 'undo') {
            if (await btn('undo').isEnabled()) await hit('undo')
            assert.equal((await save()).meta.shards, before.meta.shards + 50)
          } else {
            await p.evaluate(() => finishAd({ code: 0, adType: 1, data: { status: 4 } }))
            assert.equal((await save()).meta.shards, before.meta.shards + 80)
          }
          assert.equal((await save()).meta.receipts['p233/props/late'], true)
        },
        { delay: true },
      ),
    )
    const settled = await Promise.allSettled(cases)
    for (const row of settled) if (row.status === 'rejected') console.error(row.reason)
    assert(settled.every((r) => r.status === 'fulfilled'))
  }
  if (['all', 'edge'].includes(mode)) {
    await scenario(
      'legacy',
      440,
      956,
      true,
      'outside',
      async ({ p, begin, summon, hit }) => {
        assert.deepEqual(
          await p.evaluate(() => [
            globalThis === window,
            nativeLogin.name,
            typeof WeakRef,
            typeof FinalizationRegistry,
            typeof CanvasRenderingContext2D.prototype.roundRect,
            crypto.randomUUID().length,
            document.documentElement.classList.contains('legacy-dialog'),
            [
              'goBackResult',
              'updateProductList',
              'payResult',
              'invocation',
              'backToWeb',
              'refreshUI',
              'handlePageStatus',
            ].every((k) => window[k].__jsb_null_fun === true),
          ]),
          [true, 'preserved', 'function', 'function', 'function', 36, true, true],
        )
        await begin()
        await summon()
        await hit('pause')
        await p.evaluate(() => window.emitStatus({ allowed: false, reason: 'REAL_NAME_REQUIRED' }))
        assert(await p.locator('#playLimit').isVisible())
        assert(await p.locator('dialog').isHidden())
        await p.evaluate(() => window.emitStatus({ allowed: true }))
        assert(await p.locator('dialog[open][data-panel=pause]').isVisible())
        await hit('resume')
      },
      { legacy: true },
    )
    await scenario(
      'storage',
      390,
      844,
      true,
      'inside',
      async ({ p, hit, save, wait }) => {
        await wait('[data-act=activity]')
        const old = await save()
        await p.evaluate(() => support({ code: 0, data: 1 }))
        await hit('benefits')
        await hit('supply')
        await p.evaluate(() => finishAd({ code: 0, adType: 1, data: { status: 4 } }))
        assert.deepEqual(await save(), old)
        assert.match(await p.locator('dialog[open] .bottom').innerText(), /◆ 0/)
        await hit('supply')
        assert.equal(await p.evaluate(() => adLog.shows.length), 2)
        await p.evaluate(() => emitStatus({ allowed: false, reason: 'PLAY_TIME_LIMIT' }))
        await p.evaluate(() => finishAd({ code: 0, adType: 1, data: { status: 4 } }))
        assert.deepEqual(await save(), old)
        await p.evaluate(() => emitStatus({ allowed: true }))
        await hit('close')
      },
      { quota: true },
    )
    await scenario('timeout', 390, 844, true, 'inside', async ({ p, hit, save, wait }) => {
      await wait('[data-act=activity]')
      await p.evaluate(() => support({ code: 0, data: 1 }))
      await hit('benefits')
      await hit('supply')
      const old = await save()
      await p.waitForFunction(
        () => document.querySelector('dialog output')?.textContent.includes('未获得奖励'),
        null,
        { timeout: 95000 },
      )
      await p.evaluate(() => finishAd({ code: 0, adType: 1, data: { status: 4 } }))
      assert.deepEqual(await save(), old)
      await hit('supply')
      assert.deepEqual(await p.evaluate(() => adLog.shows), [1, 1])
      await p.evaluate(() => finishAd({ code: 0, adType: 1, data: { status: 4 } }))
      assert.equal((await save()).meta.shards, 30)
    })
  }
  if (mode === 'all') assert.equal(report.scenarios.length, 16)
  assert(report.scenarios.length > 0)
  writeFileSync(
    out + '/' + (mode === 'all' ? 'report' : mode) + '.json',
    JSON.stringify(report, null, 2),
  )
} finally {
  await browser.close()
  server.close()
  bound?.close()
}

async function outside({ p, btn, hit, save, begin, summon, wait }) {
  await p.waitForFunction(() => window.trace?.events.length === 2)
  assert.equal(await p.evaluate(() => trace.login), 0)
  await p.evaluate(() => support({ code: 0, data: 0 }))
  await hit('benefits')
  assert.equal(await btn('supply').count(), 0)
  await hit('close')
  const old = await save()
  await hit('share')
  await wait('.summary233')
  assert.match(await p.locator('.summary233').innerText(), /第 1 波.*\n邀请战友/)
  assert.deepEqual(await save(), old)
  await hit('close')
  assert.equal(await p.evaluate(() => trace.login), 0)
  await hit('rank')
  await wait('.summary233')
  assert.match(await p.locator('.summary233').innerText(), /前锋.*505/)
  assert.equal(await p.evaluate(() => trace.login), 1)
  assert.deepEqual(await p.evaluate(() => trace.boards), [rankId])
  await hit('close')
  await begin()
  await summon()
}
async function inside({ p, btn, hit, save, wait, begin, summon, shot }) {
  const trace = () => p.evaluate(() => window.trace)
  await wait('[data-act=activity]')
  await p.waitForFunction(() => window.trace.updates.length === 3)
  const start = await trace()
  assert.deepEqual(start.events, ['listen', 'init'])
  assert.deepEqual(start.config, ['appKey', 'cpId', 'gameId', 'gamePackageName'])
  assert.equal(start.valid, true)
  assert.equal(start.login, 1)
  assert.deepEqual(start.checks, ['resume'])
  assert.deepEqual(start.updates, [
    ['pack', 'CLAIMING'],
    ['pack', 'GRANTED'],
    ['resume', 'GRANTED'],
  ])
  assert.equal((await save()).meta.shards, 13)
  assert.equal(await btn('identity').innerText(), '铸炉小队')
  assert.equal(await p.locator('.identity img').getAttribute('src'), 'https://avatar.invalid/hero.png')
  await shot('inside')
  await hit('identity')
  await wait('[data-panel=identity][open]')
  await hit('close')
  await hit('creator')
  await hit('activity')
  await hit('rank')
  await p.waitForFunction(() => window.trace.boards.length)
  assert.equal((await trace()).creator, 1)
  assert.equal((await trace()).activity, 1)
  assert.deepEqual((await trace()).boards, [rankId])
  const old = await save()
  await hit('share')
  await p.waitForFunction(() => window.trace.share.length)
  assert.deepEqual((await trace()).share, [{ copyToClipboard: true }])
  assert.deepEqual(await save(), old)
  await hit('benefits')
  assert.equal(await btn('supply').count(), 0)
  assert.deepEqual(await p.evaluate(() => adLog.probes), [1])
  const support = () => p.evaluate(() => window.support({ code: 0, data: 1 }))
  await support()
  await wait('[data-act=supply]:enabled')
  await shot('benefits')
  const finish = (status, code = 0, adType = 1, requestId) =>
    p.evaluate((opts) => window.finishAd(opts), { code, adType, data: { status }, requestId })
  const shows = () => p.evaluate(() => adLog.shows)
  await hit('supply')
  for (const status of [0, 3]) {
    await finish(status)
    await hit('supply')
    assert.deepEqual(await shows(), [1])
    assert.deepEqual((await save()).meta, old.meta)
  }
  for (const [index, args] of [[1], [2], [-1], [4, 1], [4, 0, 2]].entries()) {
    if (index) await hit('supply')
    assert.equal((await shows()).length, index + 1)
    await finish(...args)
    assert.deepEqual((await save()).meta, old.meta)
  }
  await hit('supply')
  assert.equal((await shows()).length, 6)
  await finish(4, 0, 1, 'one')
  await finish(4, 0, 1, 'one')
  const earned = (await save()).meta
  assert.equal(earned.shards, 43)
  assert.equal(earned.adCount, 1)
  assert.equal(earned.receipts['p233/request/one'], true)
  assert.equal(Object.keys(earned.receipts).filter((k) => k.startsWith('video/')).length, 1)
  await p.evaluate(() => Promise.all(Array.from(document.images, (img) => img.decode())))
  await p.waitForLoadState('networkidle')
  await p.reload()
  await wait('[data-act=activity]')
  await p.waitForFunction(() => window.trace.updates.length === 2)
  assert.deepEqual((await save()).meta, earned)
  await support()
  await hit('benefits')
  await hit('supply')
  await finish(4, 0, 1, 'one')
  assert.deepEqual((await save()).meta, earned)
  await hit('supply')
  await finish(4)
  assert.equal((await save()).meta.shards, 113)
  assert.equal((await save()).meta.activeTheme, 'sunforge')
  await hit('theme:classic')
  await hit('theme:sunforge')
  assert.equal((await save()).meta.activeTheme, 'sunforge')
  await hit('close')
  await begin()
  await summon()
  await hit('battle')
  await wait('.combat')
  const emit = (value) => p.evaluate((v) => window.emitStatus(v), value)
  const canvas = () => p.locator('#field').evaluate((el) => el.toDataURL())
  for (const reason of [
    'REAL_NAME_REQUIRED',
    'PLAY_TIME_LIMIT',
    'PLAY_TIME_CHECK_PENDING',
    'PLAY_TIME_CHECK_FAILED',
  ]) {
    await emit({ allowed: false, reason })
    await wait('#playLimit')
    const frozen = await canvas(),
      before = await trace()
    await p.touchscreen.tap(414, 26)
    await p.keyboard.press('Escape')
    await p.evaluate(
      () =>
        new Promise((resolve) => {
          let n = 10
          function frame() {
            if (--n) requestAnimationFrame(frame)
            else resolve()
          }
          frame()
        }),
    )
    assert((await canvas()) === frozen, 'combat moved while restricted')
    assert.deepEqual(await trace(), before)
    assert.equal(await p.locator('dialog[open]').count(), 0)
    assert.equal((await save()).phase, 'combat')
    await emit({ allowed: false, reason: 'OTHER' })
    assert(await p.locator('#playLimit').isVisible())
    await emit({ allowed: true })
    assert(await p.locator('#playLimit').isHidden())
  }
  await p.evaluate(() => {
    try {
      window.closeLoadingGame()
    } catch (error) {
      window.dispatchEvent(
        new ErrorEvent('error', { filename: location.href, lineno: 1, message: error.message, error }),
      )
    }
  })
  assert.match(await p.evaluate(() => window.__runtimeErr.message), /closeLoadingGame/)
  assert(await p.locator('#errorCard').isHidden())
  await p.waitForSelector('.prepare', { timeout: 45000 })
  assert.equal((await save()).wave, 2)
  await exerciseRun({ p, hit, btn, save, shot, finish, trace, wait })
}
async function exerciseRun({ p, hit, btn, save, shot, finish, trace, wait }) {
  for (let i = 0; i < 16 && (await btn('spin').isEnabled()); i++) {
    await hit('spin')
    await wait('.prepare [data-act=battle]:enabled')
  }
  assert(await btn('spin').isDisabled())
  for (let i = 0; i < 8 && (await save()).nudges; i++) {
    if (!(await p.locator('.arrows.show').count())) await hit('toggle')
    await hit(i % 2 ? 'nudge:0:-1' : 'nudge:0:1')
  }
  const empty = await save()
  assert.equal(empty.nudges, 0)
  await shot('offers')
  await p.setViewportSize({ width: 390, height: 844 })
  await shot('offers')
  await p.setViewportSize({ width: 440, height: 956 })
  await hit('gold')
  await finish(4)
  assert.equal((await save()).gold, empty.gold + 12)
  await hit('refill')
  await finish(4)
  assert.equal((await save()).nudges, 2)
  await hit('speed')
  await hit('speed')
  for (let i = 0; i < 8; i++) {
    if ((await save()).phase === 'shrine') await hit('shrine:2')
    await hit('battle')
    await wait('.combat')
    await p.waitForSelector('.combat', { state: 'detached', timeout: 45000 })
    if ((await save()).phase === 'defeat') break
  }
  const lost = await save()
  assert.equal(lost.phase, 'defeat')
  await wait('.result [data-act=share]:enabled')
  await shot('result')
  const submitted = await trace()
  assert.equal(submitted.login, 1)
  assert.deepEqual(submitted.scores, [
    { leaderboardId: rankId, score: lost.wave * 100 + Math.min(99, lost.report.wins), local: 'defeat' },
  ])
  await hit('share')
  await hit('rank')
  assert.equal((await trace()).share.length, 1)
  assert.deepEqual((await trace()).boards, [rankId])
  assert.deepEqual(await save(), lost)
  await hit('bonus')
  await finish(4)
  assert.equal((await save()).meta.shards, lost.meta.shards + lost.report.shards + 80)
  assert.equal(await btn('bonus').count(), 0)
  await hit('revive')
  await finish(4)
  const revived = await save()
  assert.equal(revived.wave, lost.wave)
  assert.equal(revived.hearts, 1)
  assert.equal(revived.phase, 'prepare')
  assert.equal(revived.gold, lost.gold + 8)
  await hit('benefits')
  for (let n = 7; n <= 12; n++) {
    await hit('supply')
    await finish(4)
    assert.equal((await save()).meta.adCount, n)
  }
  assert.equal((await save()).meta.allBlueprints, true)
  assert.equal((await save()).meta.shards, revived.meta.shards + 6 * 30 + 150)
  assert(await btn('supply').isDisabled())
  assert((await p.evaluate(() => adLog.shows)).every((type) => type === 1))
}
