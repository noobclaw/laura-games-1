import { chromium } from 'playwright-core'
import fs from 'node:fs'
import assert from 'node:assert/strict'
const dir = 'dist/xhs-smoke/'
fs.mkdirSync(dir, { recursive: true })
const url = process.argv[2],
  build = JSON.parse(fs.readFileSync('dist/xhs-build.json', 'utf8'))
const browser = await chromium.launch({ channel: 'chrome', headless: true })
const report = {
  build,
  chrome: browser.version(),
  host: 'window.xhs mock',
  consoleErrors: [],
  pageErrors: [],
  failedRequests: [],
  passed: [],
  screens: [],
}
const check = (ok, name) => {
  assert.ok(ok, name)
  report.passed.push(name)
}
const landscape = { width: 844, height: 390 },
  portrait = { width: 390, height: 844 }
const disk = {}
const guideKey = 'xhs_follow_guide_seen_v1'
const followKey = 'xhs_follow_gift_claimed_v1'
const slot = (profile, key) => (key === 'legion.v1' ? profile : profile + '/' + key)
let p
function mock(config) {
  const original = Date.now
  if (config.fixedDate) window.offset = new Date(config.fixedDate).getTime() - original()
  Date.now = () => original() + (window.offset || 0)
  const play = HTMLMediaElement.prototype.play
  window.played = []
  window.calls = []
  window.choice = 'yes'
  window.ai = 'ok'
  HTMLMediaElement.prototype.play = function () {
    const name = this.getAttribute('src')
    if (window.blocked) return Promise.reject(Error('gesture'))
    const promise = play.call(this)
    promise.then(
      () => played.push([name, performance.now(), this.muted]),
      () => {},
    )
    return promise
  }
  if (config.none) return
  const opt = {
    miniToolEnv: { buildVersion: config.version ?? 9560001 },
    miniToolSnapshotInfo: config.snapshot,
  }
  const api = {
    getLaunchOptions: () => opt,
    getWindowInfo: () => {
      const box = config.capsule || {
        left: innerWidth - 106,
        top: 7,
        width: 100,
        height: 34,
        right: innerWidth - 6,
        bottom: 41,
      }
      window.buttons = config.split
        ? [{ left: 4, right: 44, top: 8, bottom: 43, width: 40, height: 35 }, box]
        : [box]
      return {
        safeArea: config.safeArea || {
          top: 3,
          left: 4,
          right: innerWidth - 4,
          bottom: innerHeight - 5,
        },
        menuButtons: config.split ? { back: buttons[0], me: box } : { capsule: box },
      }
    },
    getStorage: async ({ key }) => {
      if (config.readFail) throw { errCode: 2001 }
      return { data: await window.readDisk(key) }
    },
    setStorage: async ({ key, data }) => {
      if (window.writeFail) throw Error()
      await window.writeDisk(key, data)
      return { errMsg: 'setStorage:ok' }
    },
    queryCloudStorage: ({ collection }) => {
      if (window.cloudBusy) throw { errCode: 2009 }
      if (!config.cloud) throw { errCode: 1006 }
      if (window.holdReceipt && collection === 'xhs_follow_gift_claimed_v1')
        return new Promise((resolve) => (window.releaseReceipt = () => resolve({ items: [] })))
      if (collection === 'xhs_follow_gift_claimed_v1') return { items: config.receipts || [] }
      return { items: config.cloudRows || [] }
    },
    addCloudStorage: () => ({ data: [{ id: '123456789012345678901234', status: 'SUCCESS' }] }),
    updateCloudStorage: () => ({ data: [{ id: '123456789012345678901234', status: 'SUCCESS' }] }),
    vibrateShort: () => ({}),
    setKeepScreenOn: () => ({}),
    rewardAuthor: () => ({ errMsg: 'rewardAuthor:ok' }),
    setCloseRetentionEnabled: () => ({}),
    share: () => {
      switch (choice) {
        case 'cancel':
          return { errMsg: 'share:ok', cancelled: true }
        case 'ambiguous':
          return { errMsg: 'share:ok' }
        case 'reject':
          throw Error('fail')
        case 'pending':
          return new Promise((resolve) => (window.late = resolve))
        default:
          return { errMsg: 'share:ok', shared: true, cancelled: false }
      }
    },
    submitScore: ({ score }) => ({ score }),
    getRankList: ({ board }) => {
      if (window.rankError) {
        const e = window.rankError
        window.rankError = 0
        throw { errCode: e }
      }
      return { data: [{ rank: 1, score: board * 10, nickname: '铸炉团长' }] }
    },
    getMyRank: ({ period }) => ({
      rank: 2,
      status: { all: 'EXACT', month: 'OVER_LIMIT', week: 'NO_SCORE', day: 'NOT_PARTICIPATING' }[
        period
      ],
    }),
    writeTempFile: ({ data }) => {
      window.imageData = data
      return { filePath: 'xhsfile://tmp/report.png' }
    },
    postNote: () => ({ errMsg: 'postNote:ok', cancelled: choice === 'cancel' }),
    interactionOpenApi: () => ({ routed: choice !== 'reject', cancelled: choice === 'cancel' }),
    saveImageToPhotosAlbum: () => ({ errMsg: 'saveImageToPhotosAlbum:ok' }),
    saveMediaToPhotosAlbum: () => ({ results: [{ errCode: window.denied ? 1 : 0 }] }),
  }
  for (const name of config.missing || []) delete api[name]
  if (config.oldAlbum) delete api.saveMediaToPhotosAlbum
  window.xhs = {
    launchOptions: config.asyncVersion ? undefined : opt,
    miniTool: new Proxy(api, {
      get(t, k) {
        if (!(k in t)) return undefined
        return async (a) => {
          calls.push([k, k === 'setStorage' || k === 'writeTempFile' ? null : a, performance.now()])
          return t[k](a)
        }
      },
    }),
    AI: {
      createModel(model) {
        window.model = model
        return {
          generateText: async () => {
            if (ai === 'fail') throw Error('AI_NOT_ALLOWED')
            if (ai === 'timeout') return new Promise((r) => (window.aiLate = r))
            return { choices: [{ message: { content: '战鼓未停，军团再起！' } }] }
          },
        }
      },
    },
  }
}
async function load(config = {}, key = 'main', viewport = landscape) {
  if (p) {
    await p.waitForLoadState('networkidle')
    await p.close()
  }
  p = await browser.newPage({
    viewport,
    deviceScaleFactor: config.hd ? 2 : 1,
    hasTouch: true,
    isMobile: true,
  })
  p.setDefaultTimeout(4000)
  p.on('pageerror', (e) => {
    console.error(e)
    report.pageErrors.push(String(e))
  })
  p.on('console', (m) => {
    if (m.type() === 'error') report.consoleErrors.push(m.text())
  })
  p.on('requestfailed', (r) => {
    console.warn(key, 'failed', r.url(), r.failure())
    report.failedRequests.push([r.url(), r.failure()])
  })
  p.on('response', (r) => {
    if (r.status() >= 400) report.failedRequests.push([r.url(), r.status()])
  })
  p.on('request', (r) => {
    if (!r.url().startsWith(url) && !r.url().startsWith('data:'))
      report.failedRequests.push(r.url())
  })
  await p.exposeFunction('readDisk', (id) => disk[slot(key, id)] || null)
  await p.exposeFunction('writeDisk', (id, data) => {
    disk[slot(key, id)] = data
  })
  await p.addInitScript(mock, config)
  await p.goto(url)
  await p.waitForSelector('.home,.game')
  await wait(90)
}
const wait = (ms) => p.waitForTimeout(ms)
const state = () => p.evaluate(() => JSON.parse(window.render_game_to_text()))
const button = (id) => p.locator('[data-act="' + id + '"]:visible').last()
const click = async (id) => {
  await button(id).tap()
  await wait(55)
}
const step = (ms) => p.evaluate((ms) => window.advanceTime(ms), ms)
const calls = (k) => p.evaluate((k) => window.calls.filter((c) => c[0] === k), k)
const shot = async (name) => {
  await wait(120)
  await p.screenshot({ path: dir + name + '.png' })
  report.screens.push(name)
}
const text = () => p.locator('body').innerText()
async function clearCapsule(label) {
  const hits = await p.evaluate(() =>
    Array.from(document.querySelectorAll('button'))
      .filter((b) => {
        const r = b.getBoundingClientRect()
        return (
          r.width &&
          r.height &&
          buttons.some(
            (c) => r.bottom > c.top && r.top < c.bottom && r.right > c.left && r.left < c.right,
          )
        )
      })
      .map((b) => b.dataset.act),
  )
  check(!hits.length, label + ' capsule ' + hits)
}
async function settle() {
  for (let i = 0; i < 14; i++) {
    const s = await state()
    if (['defeat', 'cleared'].includes(s.mode)) return
    if (s.mode === 'shrine') await click('shrine:2')
    else if (s.mode === 'decree') await p.locator('dialog [data-act^="decree:"]').first().tap()
    else if (s.mode === 'prepare') await click('battle')
    else if (s.mode === 'combat') await step(90000)
    else throw Error(s.mode)
  }
  throw Error('result missing')
}
async function ladder() {
  await click('ladder')
  await shot('03-share-ladder')
  for (const option of ['cancel', 'reject', 'ambiguous']) {
    await p.evaluate((c) => (window.choice = c), option)
    await click('send')
    check((await state()).gifts.count === 0, option + ' grants nothing')
  }
  await p.evaluate(() => {
    window.choice = 'pending'
    const t = window.setTimeout
    window.setTimeout = (fn, ms, ...a) => t(fn, ms === 15000 ? 100 : ms, ...a)
  })
  await click('send')
  await wait(150)
  await p.evaluate(() => window.late({ shared: true }))
  await wait(80)
  check((await state()).gifts.count === 0, 'timeout and late resolve ignored')
  await p.evaluate(() => {
    window.choice = 'yes'
    window.writeFail = true
  })
  await click('send')
  check((await state()).gifts.count === 0, 'storage failure rolls back')
  await p.evaluate(() => (window.writeFail = false))
  await click('send')
  let g = (await state()).gifts
  check(g.count === 1 && g.gold === 80 && g.free === 2, 'first package banked')
  await click('send')
  g = (await state()).gifts
  check(g.count === 2 && g.shield === 1 && g.nudge === 3, 'second package banked')
  await click('send')
  g = (await state()).gifts
  check(g.count === 3 && g.manual === 1 && g.gold === 120 && g.nudge === 4, 'third package banked')
  check(!(await button('send').count()), 'daily limit')
  await p.waitForLoadState('networkidle')
  await p.reload()
  await p.waitForSelector('.home')
  check((await state()).gifts.count === 3, 'reload preserves gifts')
  await click('play')
  let s = await state()
  check(s.gold === 130 && s.free === 2 && s.nudges === 5, 'grant applied at start')
  check(s.cores.length === 18 && s.manuals.aegis_pawn === 1, '18 cores and starter manual')
  await click('shop')
  await shot('07-shop')
  check((await text()).includes('今日分享 3/3'), 'shop ladder')
  await click('close')
  for (let i = 0; i < 3; i++) {
    await click('spin')
    await step(4500)
  }
  check((await state()).free === 1, 'free reroll spent only on paid spin')
  await p.waitForLoadState('networkidle')
  await p.reload()
  await p.waitForSelector('.home')
  await click('continue')
  check((await state()).free === 1 && (await state()).cores.length === 18, 'run and trial restored')
  await p.evaluate(() => (window.offset = 86400000))
  await wait(1610)
  check(
    (await state()).gifts.count === 0 && (await state()).cores.length === 0,
    'local midnight expires trial and resets ladder',
  )
}
async function main() {
  await load()
  await shot('01-home-landscape')
  await clearCapsule('home')
  check(
    (await text()).includes('拉霸召唤军团') &&
      (await p.evaluate(() => document.documentElement.lang === 'zh-CN')),
    'Chinese home',
  )
  await click('play')
  check((await state()).mode === 'prepare', 'free start')
  check((await p.locator('.reels .tile').count()) === 9, '3 by 3 reels')
  await clearCapsule('prepare')
  await click('spin')
  check((await state()).spinning, 'real touch spin')
  await p.waitForFunction(() => !JSON.parse(render_game_to_text()).spinning)
  check((await state()).army.length > 1, 'summoned')
  await shot('02-battle-landscape')
  await click('battle')
  await wait(200)
  check((await state()).mode === 'combat' && (await state()).tick > 0, 'live battle advances')
  await shot('08-combat')
  await step(90000)
  check((await state()).wave === 2, 'wave 1 resolved')
  await settle()
  check((await state()).mode === 'defeat', 'campaign defeat via actual reducer')
  check(
    (await state()).dialog === 'follow' && disk[slot('main', guideKey)] === '1',
    'first defeat auto guide persisted',
  )
  await click('dismiss')
  check(await button('ladder').isVisible(), 'defeat ladder')
  await publications()
  check(
    (await text()).includes('作者主页还有更多免下载小游戏，点胶囊 ··· 可关注追更'),
    'soft reminder',
  )
  check(
    (await text()).includes('战鼓未停') &&
      (await p.evaluate(() => model)) === 'DeepSeek-V4.1-Flash-1017',
    'AI success',
  )
  await p.locator('.goldPop').first().waitFor({ state: 'hidden' })
  await shot('04-result-ai')
  await clearCapsule('result')
  const result = await state()
  check(
    (await calls('submitScore')).map((c) => c[1].score).join() ===
      [result.summary.passed, result.summary.power].join() && result.summary.power > 0,
    'both scores',
  )
  check((await calls('setCloseRetentionEnabled'))[0][1].enabled, 'retention')
  check(
    (await calls('setKeepScreenOn')).map((c) => c[1].keepScreenOn).join() === 'true,false',
    'keep awake only during play',
  )
  const buzz = await calls('vibrateShort')
  check(
    buzz.length > 1 && buzz.every((c, i) => !i || c[2] - buzz[i - 1][2] >= 65),
    'haptic interval',
  )
  await click('tip')
  check(
    (await calls('rewardAuthor')).length === 1 &&
      JSON.stringify(result.gifts) === JSON.stringify((await state()).gifts),
    'tip grants nothing',
  )
  const savePoster = async (name, h) => {
    const data = await p.locator('main canvas').evaluate((c) => [c.width, c.height, c.toDataURL()])
    check(data[0] === 1080 && data[1] === h, 'poster ' + h)
    fs.writeFileSync(dir + name + '.png', Buffer.from(data[2].split(',')[1], 'base64'))
    report.screens.push(name)
  }
  await savePoster('05-poster', 1350)
  await click('format')
  await savePoster('09-poster-3x4', 1440)
  await click('album')
  check((await calls('saveMediaToPhotosAlbum'))[0][1].items[0].type === 'image', 'album')
  await p.evaluate(() => {
    window.denied = true
    window.choice = 'cancel'
  })
  await click('album')
  check((await text()).includes('未能保存到相册'), 'album denied')
  await click('note')
  await click('share')
  check((await state()).gifts.count === 0, 'cancel note and image')
  check(
    (await calls('postNote'))[0][1].mediaInfo.image_resources[0].url.startsWith('xhsfile:'),
    'publish local handle',
  )
  check((await calls('share'))[0][1].type === 'image', 'share poster')
  await click('rank')
  for (const [id, label] of [
    ['all', '第 2 名'],
    ['month', '500+'],
    ['week', '本期暂无成绩'],
    ['day', '未参与'],
  ]) {
    await click('period:' + id)
    check((await text()).includes(label), 'rank ' + id)
  }
  check((await calls('getRankList')).length === 4, 'rank cache')
  await p.evaluate(() => (window.rankError = 2002))
  await click('board:2')
  await wait(620)
  check(
    (await text()).includes('铸炉团长') && (await calls('getRankList')).length === 6,
    'second board and 2002 backoff',
  )
  await click('close')
  await click('pk')
  const snap = (await calls('interactionOpenApi'))[0][1].payload.miniToolSnapshotInfo
  check(Buffer.byteLength(snap) < 2048 && JSON.parse(snap).seed === result.seed, 'snapshot')
  await p.evaluate(() => (window.choice = 'yes'))
  await click('ladder')
  await click('send')
  await click('send')
  await click('close')
  await click('shield')
  check(
    (await state()).hearts === 1 &&
      (await state()).gifts.shield === 0 &&
      (await state()).mode === 'prepare',
    'shield used',
  )
  await load({ snapshot: snap, oldAlbum: true }, 'snapshot')
  check(
    (await state()).seed === result.seed && (await state()).mode === 'prepare',
    'return with seed',
  )
  await p.evaluate(() => (window.ai = 'fail'))
  await settle()
  check(
    !(await text()).includes('战鼓未停') && (await text()).includes('锻炉里'),
    'AI denied local',
  )
  await click('dismiss')
  await click('album')
  check((await calls('saveImageToPhotosAlbum')).length === 1, 'old album')
  await click('again')
  check((await state()).mode === 'prepare', 'restart')
  await load({ asyncVersion: true, split: true }, 'tier')
  await clearCapsule('split')
  await ladder()
}
async function coverage() {
  await load({ cloud: true }, 'rotate', portrait)
  await shot('10-home-portrait')
  await clearCapsule('portrait home')
  await click('play')
  await shot('06-portrait')
  await clearCapsule('portrait game')
  await click('spin')
  await step(3000)
  check((await state()).army.length > 1, 'portrait summon')
  await click('nudge:1:-1')
  check((await state()).tutorial !== 'nudge', 'portrait nudge')
  await click('shop')
  await shot('11-portrait-shop')
  const before = await state()
  await click('ladder')
  await click('note')
  check(
    (await state()).gold === before.gold + 80 && (await state()).free === 2,
    'shop postNote:ok direct grant',
  )
  await click('close')
  await click('close')
  check((await state()).mode === 'prepare', 'shop closed after ladder')
  await p.setViewportSize(landscape)
  await wait(100)
  await clearCapsule('rotated')
  await wait(900)
  check((await calls('addCloudStorage')).length === 1, 'cloud writes coalesced')
  const record = JSON.parse(disk.rotate)
  check(record.gifts.count === 1, 'local storage precedes cloud')
  await load(
    { cloud: true, cloudRows: [{ id: '123456789012345678901234', content: record }] },
    'fromCloud',
  )
  await click('continue')
  await wait(950)
  check((await state()).free === 2, 'restore from cloud')
  await click('sfx')
  await wait(990)
  check((await calls('updateCloudStorage')).length === 1, 'cloud updates existing row')
  await load({ version: 9532001, asyncVersion: true }, 'old')
  check(!(await button('tip').count()) && (await button('rank').count()) === 1, 'async below 9533')
  await p.evaluate(() => (window.rankError = 1005))
  await click('rank')
  check(!(await button('rank').count()), '1005 hides ranking')
  await load({ version: 9533001 }, 'new')
  check((await button('tip').count()) === 1, '9533 tip')
  await p.evaluate(() => (window.rankError = 2009))
  await click('rank')
  await click('period:week')
  check((await calls('getRankList')).length === 1, '2009 cool down')
  await load({ version: 9459001 }, 'legacy')
  await click('play')
  check(
    (await state()).mode === 'prepare' &&
      !(await calls('getStorage')).length &&
      !(await calls('setStorage')).length,
    'older client memory mode',
  )
  await load({ readFail: true }, 'bad')
  await click('play')
  check((await calls('setStorage')).length === 0, 'read failure never overwrites')
  await load({ snapshot: '{"level":1,"seed":-1,"asc":0,"bp":1}' }, 'badSnapshot')
  check((await state()).mode === 'home', 'invalid seed rejected')
  await load({ none: true }, 'offline')
  await click('play')
  await click('spin')
  await step(2000)
  await settle()
  check((await state()).mode === 'defeat' && !(await button('tip').count()), 'offline to result')
  await load({}, 'timeout')
  await p.evaluate(() => (window.ai = 'timeout'))
  await click('play')
  await settle()
  const quote = await p.locator('#comment').innerText()
  await wait(3650)
  await p.evaluate(() => window.aiLate({ choices: [{ message: { content: '迟到回复' } }] }))
  await wait(90)
  check(
    quote.length > 0 && quote === (await p.locator('#comment').innerText()),
    'AI 3500ms timeout ignores late reply',
  )
}
async function audioTests() {
  for (const event of ['touchstart', 'touchend', 'pointerdown', 'click', 'keydown']) {
    await load({}, 'audio-' + event)
    await p.evaluate((ev) => {
      window.blocked = true
      document.dispatchEvent(new Event(ev))
    }, event)
    await wait(60)
    check(
      await p.evaluate(() => document.querySelector('audio').paused && !played.length),
      event + ' rejected',
    )
    await p.evaluate((ev) => {
      window.blocked = false
      document.dispatchEvent(new Event(ev))
    }, event)
    await p.waitForFunction(
      () =>
        played.some(([n]) => n.endsWith('bgm.mp3')) &&
        played.some(([n, _, silent]) => n.endsWith('reel_tick.mp3') && !silent),
    )
    check(
      await p.evaluate(
        () => document.querySelector('audio').loop && !document.querySelector('audio').paused,
      ),
      event + ' retry music and sfx',
    )
  }
  await click('bgm')
  check(await p.evaluate(() => document.querySelector('audio').paused), 'music toggle off')
  await click('play')
  check(
    await p.evaluate(() => played.some(([n]) => n.endsWith('reel_tick.mp3'))),
    'sfx enabled without BGM',
  )
  await click('sfx')
  await click('bgm')
  const count = await p.evaluate(() => played.filter(([n]) => !n.endsWith('bgm.mp3')).length)
  await click('spin')
  await wait(500)
  check(
    await p.evaluate(
      (c) =>
        played.filter(([n]) => !n.endsWith('bgm.mp3')).length === c &&
        !document.querySelector('audio').paused,
      count,
    ),
    'sfx off music on',
  )
  await p.evaluate(() => window.dispatchEvent(new Event('pagehide')))
  check(await p.evaluate(() => document.querySelector('audio').paused), 'background pause')
  await p.evaluate(() => window.dispatchEvent(new Event('pageshow')))
  await p.waitForFunction(() => !document.querySelector('audio').paused)
  check(true, 'foreground resume')
  await p.waitForLoadState('networkidle')
  await p.reload()
  await p.waitForSelector('.home')
  check(
    (await text()).includes('音乐 开') && (await text()).includes('音效 关'),
    'independent switches persist',
  )
  await click('sfx')
  await click('continue')
  await click('spin')
  await wait(1700)
  check(
    await p.evaluate(() => played.some(([n]) => n.endsWith('reel_stop.mp3'))),
    'reel stop decoded and played',
  )
  await p.evaluate(() => {
    const bg = document.querySelector('audio')
    bg.currentTime = bg.duration - 0.24
  })
  await wait(680)
  check(
    await p.evaluate(() => {
      const bg = document.querySelector('audio')
      return !bg.paused && bg.currentTime < 1
    }),
    'MP3 wraps through loop',
  )
}
async function extra() {
  await load({}, 'concurrent')
  await click('settings')
  await click('theme:eclipse')
  check((await state()).theme === 'eclipse', 'free theme')
  await click('close')
  await click('modes')
  check(
    (await p.locator('dialog [data-act^="bp:"]:enabled').count()) === 6,
    'all six blueprints free',
  )
  await click('close')
  await click('ladder')
  await p.evaluate(() => {
    const send = document.querySelector('[data-act=send]')
    send.click()
    send.click()
    send.click()
  })
  await wait(180)
  check(
    (await calls('share')).length === 1 && (await state()).gifts.count === 1,
    'rapid taps single grant',
  )
  await click('close')
  await click('play')
  await click('shop')
  await click('more')
  const own = (await p.locator('dialog [data-act^="buy:"]').first().getAttribute('data-act')).slice(
    4,
  )
  await click('buy:' + own)
  check((await state()).cores.includes(own), 'independent core acquired')
  await click('ladder')
  await click('send')
  await click('send')
  check((await state()).cores.length === 18, 'core trial covers remaining cores')
  await p.evaluate(() => (window.offset = 86400000))
  await wait(1600)
  check((await state()).cores.join() === own, 'expiry keeps acquired core')
  await click('close')
  // Exercise victory and the score ceiling with an explicit final-wave fixture.
  const fixture = JSON.parse(disk.concurrent)
  Object.assign(fixture, {
    wave: 20,
    phase: 'prepare',
    tutorial: null,
    undo: [],
    history: [],
    manuals: {},
    offers: [],
    coreIds: [],
    trial: [],
  })
  fixture.army = Array.from({ length: 6 }, (_, i) => ({
    ...fixture.army[0],
    unitId: 'bolt_marksman',
    row: i % 3,
    col: Math.floor(i / 3) + 1,
    bonusHp: 5000000,
    bonusAtk: 100000,
  }))
  disk.victory = JSON.stringify(fixture)
  await load({}, 'victory')
  await click('continue')
  await click('battle')
  await step(90000)
  check(
    (await state()).mode === 'cleared' && (await state()).summary.passed === 20,
    'fixture victory wave 20',
  )
  check(
    (await calls('submitScore')).map((c) => c[1].score).join() === '20,1000000',
    'fixture board bounds',
  )
  check((await state()).dialog === 'follow', 'first victory guide')
  await click('dismiss')
  check(
    (await button('ladder').isVisible()) && (await button('endless').isVisible()),
    'victory options',
  )
  await click('endless')
  check((await state()).wave === 21 && (await state()).mode === 'prepare', 'fixture endless starts')
}
async function publications() {
  check(
    await p.evaluate(() => {
      const [a, b] = ['pk', 'note'].map((id) =>
        document.querySelector('.report [data-act=' + id + ']'),
      )
      const x = a.getBoundingClientRect(),
        y = b.getBoundingClientRect()
      return (
        a.textContent === '评论区晒军团' &&
        b.textContent === '分享笔记' &&
        (innerWidth < innerHeight
          ? x.left === y.left && x.bottom <= y.top && x.width >= 38 && y.width >= 38
          : x.top === y.top && x.right <= y.left) &&
        y.right <= innerWidth &&
        y.bottom <= innerHeight &&
        x.height >= 38 &&
        y.height >= 38
      )
    }),
    'both highlighted report actions side by side',
  )
}
async function toolbar(label) {
  await clearCapsule(label)
  check(
    await p.evaluate(() => {
      const games = document.querySelector('#controls [data-act=games]')
      const r = games.getBoundingClientRect()
      return (
        r.width &&
        r.top >= 0 &&
        r.right <= innerWidth &&
        document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2) === games &&
        Array.from(document.querySelectorAll('button')).every((el) => {
          const b = el.getBoundingClientRect()
          return (
            el === games ||
            !b.width ||
            b.right <= r.left ||
            b.left >= r.right ||
            b.top >= r.bottom ||
            b.bottom <= r.top
          )
        })
      )
    }),
    label + ' games button hittable and no overlapping controls',
  )
}
async function fits(view) {
  check(
    await p.evaluate((view) => {
      const layer = document.getElementById('community')
      const card = layer.querySelector('section')
      return (
        layer.open &&
        layer.dataset.view === view &&
        layer.scrollHeight <= layer.clientHeight &&
        layer.scrollWidth <= layer.clientWidth &&
        [
          card,
          ...layer.querySelectorAll('button,li,small,strong,input,.halo,svg,.perks div'),
        ].every((el) => {
          const r = el.getBoundingClientRect()
          return (
            r.width > 0 &&
            r.left >= 0 &&
            r.top >= 0 &&
            r.right <= innerWidth &&
            r.bottom <= innerHeight &&
            (el instanceof SVGElement || el.scrollWidth <= el.clientWidth + 1)
          )
        })
      )
    }, view),
    view + ' contents fit ' + JSON.stringify(p.viewportSize()),
  )
}
async function pointer(fallback = false) {
  await fits('follow')
  check(
    await p.evaluate((fallback) => {
      const box = fallback ? { left: innerWidth - 105, top: 8, width: 100, height: 34 } : buttons[0]
      const halo = document.querySelector('.halo').getBoundingClientRect()
      const arrow = document.querySelector('.beacon svg')
      const tip = new DOMPoint(190, 0).matrixTransform(arrow.getScreenCTM())
      const rect = document.querySelector('.communityCard').getBoundingClientRect()
      const direction = document.querySelector('.direction').getBoundingClientRect()
      return (
        Math.abs(halo.left + halo.width / 2 - box.left - box.width / 4) < 1 &&
        Math.abs(halo.top + halo.height / 2 - box.top - box.height / 2) < 1 &&
        Math.abs(tip.x - halo.left - halo.width / 2) < 1 &&
        Math.abs(tip.y - halo.bottom) < 1 &&
        [direction, arrow.getBoundingClientRect()].every(
          (r) =>
            rect.right <= r.left ||
            rect.left >= r.right ||
            rect.top >= r.bottom ||
            rect.bottom <= r.top,
        )
      )
    }, fallback),
    fallback ? 'safe preview arrow' : 'capsule left half, arrow tip on ring and clear of card',
  )
  check((await p.locator('.perks div').count()) === 3, 'three benefits')
}
async function libraryCheck(cols) {
  await fits('games')
  check(
    await p.evaluate((cols) => {
      const list = [...document.querySelectorAll('.catalog li')]
      return (
        list.length === 8 &&
        document.querySelectorAll('.playing em').length === 1 &&
        list[5].innerText.includes('当前在玩') &&
        list[5].innerText.includes('拉霸召唤军团') &&
        list[6].querySelector('strong').textContent === '超级变色龙躲猫猫' &&
        list[6].querySelector('small').textContent === '涂鸦鸦游戏 · 横屏3D单机捉迷藏' &&
        new Set(list.map((el) => el.offsetLeft)).size === cols &&
        new Set(list.map((el) => el.offsetTop)).size === 8 / cols
      )
    }, cols),
    'eight games, current badge, columns ' + cols,
  )
}
async function enterCode(code) {
  await p.getByPlaceholder('输入作者主页获取的兑换码').fill(code)
  await click('claimCode')
  return p.locator('.receipt').innerText()
}
async function followGift() {
  const label = '我已点胶囊关注 · 领见面礼'
  const claimed = '见面礼已领取'
  const openGuide = async () => {
    await click('games')
    await p.locator('#community [data-act=follow]').tap()
  }
  const isClaimed = async () => (await button('followGift').innerText()) === claimed
  await load({ hd: true, cloud: true }, 'welcome')
  await click('play')
  await openGuide()
  await pointer()
  const before = await state()
  check(
    (await p.locator('.perks div').last().textContent()) === '🎁关注就送军费+100+微调+2' &&
      (await button('followGift').innerText()) === label &&
      (await button('redeem').innerText()) === '输入主页兑换码' &&
      (await button('dismiss').innerText()) === '稍后关注',
    'follow gift card, confirmation and both shortcuts',
  )
  await p.evaluate(() => (window.cloudBusy = true))
  await click('followGift')
  check(
    (await text()).includes('暂时无法核对') &&
      (await state()).gold === before.gold &&
      !disk[slot('welcome', followKey)],
    'transient cloud read failure is not an empty receipt',
  )
  await p.evaluate(() => (window.cloudBusy = false))
  await p.evaluate(() => (window.writeFail = true))
  await click('followGift')
  check(
    (await text()).includes('写入失败') &&
      !(await isClaimed()) &&
      (await state()).gold === before.gold &&
      (await state()).nudges === before.nudges &&
      !disk[slot('welcome', followKey)] &&
      !JSON.parse(disk.welcome)[followKey],
    'failed save leaves no grant or receipt',
  )
  await p.evaluate(() => (window.writeFail = false))
  await p.getByRole('button', { name: label, exact: true }).tap()
  await p.getByRole('button', { name: claimed, exact: true }).waitFor()
  const after = await state()
  const saved = JSON.parse(disk.welcome)
  report.followGift = { before: [before.gold, before.nudges], after: [after.gold, after.nudges] }
  check(
    after.gold === before.gold + 100 &&
      after.nudges === before.nudges + 2 &&
      (await p.locator('header .wallet').textContent()).includes(after.gold + '金') &&
      (await button('toggle').textContent()).endsWith('微调 · ' + after.nudges) &&
      (await text()).includes('见面礼已到账') &&
      (await text()).includes('5 组隐藏福利码'),
    'ordinary campaign balances, HUD and follow receipt update immediately',
  )
  await pointer()
  await shot('follow-gift-claimed')
  check(
    saved.gold === after.gold &&
      saved.nudges === after.nudges &&
      saved[followKey] &&
      disk[slot('welcome', followKey)] === '1' &&
      !saved.gifts.claims &&
      !saved.gifts.count &&
      !(await calls('rewardAuthor')).length,
    'combined save and independent local receipt, no tips, codes or shares used',
  )
  await click('dismiss')
  await shot('follow-gift-hud')
  await openGuide()
  check(await isClaimed(), 'reopen shows claimed action')
  check(await button('followGift').isDisabled(), 'claimed gift stays disabled')
  await click('redeem')
  await fits('redeem')
  check(
    (await state()).gold === after.gold && (await state()).nudges === after.nudges,
    'separate shortcut opens code form without another grant',
  )
  const writes = [...(await calls('addCloudStorage')), ...(await calls('updateCloudStorage'))]
  const row = (collection) => writes.find(([, a]) => a.collection === collection)[1].items[0]
  const cloud = row('legion').content
  const receipt = row(followKey)
  check(
    cloud[followKey] &&
      cloud.gold === after.gold &&
      cloud.nudges === after.nudges &&
      receipt.content[followKey],
    'cloud snapshot and independent follow receipt',
  )
  check(
    (await enterCode('LAURA666')).includes('兑换成功') &&
      (await state()).gold === after.gold + 120 &&
      (await state()).nudges === after.nudges + 2,
    'homepage code stacks with the welcome gift',
  )
  await load({}, 'welcome')
  await click('follow')
  check(
    (await isClaimed()) &&
      (await state()).gold === after.gold + 120 &&
      (await state()).nudges === after.nudges + 2,
    'offline reload retains both gifts',
  )
  await click('dismiss')
  await p.evaluate(() => (window.offset = 86400000))
  await click('continue')
  await openGuide()
  check(
    (await isClaimed()) && (await state()).gold === after.gold + 120,
    'daily reset preserves the permanent follow receipt',
  )
  await load(
    { cloud: true, cloudRows: [{ id: '123456789012345678901234', content: cloud }] },
    'welcome-cloud',
  )
  await click('follow')
  check(
    (await isClaimed()) &&
      (await state()).gold === after.gold &&
      disk[slot('welcome-cloud', followKey)] === '1',
    'cloud snapshot restores receipt locally',
  )
  await load({ cloud: true, receipts: [receipt] }, 'welcome-marker')
  await click('follow')
  check(await isClaimed(), 'cloud receipt alone blocks replay')
  await load({}, 'welcome-marker')
  await click('follow')
  check(await isClaimed(), 'local receipt alone blocks replay')
  await load({}, 'welcome-lobby', portrait)
  await click('follow')
  await p.evaluate(() => {
    const el = document.querySelector('[data-act=followGift]')
    el.click()
    el.click()
  })
  await p.locator('.giftReceived').waitFor()
  await pointer()
  const bank = (await state()).gifts
  check(bank.gold === 100 && bank.nudge === 2, 'double tap banks one lobby gift')
  await click('dismiss')
  await click('modes')
  await click('daily')
  check(
    (await state()).gold === 10 && (await state()).gifts.gold === 100,
    'daily challenge keeps stock reserved',
  )
  await load({}, 'welcome-lobby')
  await click('play')
  await click('confirm')
  const delivered = await state()
  check(
    delivered.gold === 110 &&
      delivered.nudges === 3 &&
      !delivered.gifts.gold &&
      !delivered.gifts.nudge,
    'banked gift reaches ordinary campaign exactly once',
  )
  await load({ cloud: true }, 'welcome-close')
  await click('play')
  await openGuide()
  await p.evaluate(() => (window.holdReceipt = true))
  await click('followGift')
  await click('dismiss')
  check(!(await state()).dialog, 'later closes even during pending receipt lookup')
  await p.evaluate(() => window.releaseReceipt())
  await p.waitForFunction(() => document.querySelector('.wallet').textContent.includes('110金'))
  check(
    (await state()).nudges === 3 && !(await state()).dialog,
    'pending grant refreshes HUD without reopening guide',
  )
}
async function upgrade() {
  await load({ hd: true, cloud: true }, 'coupons')
  await toolbar('landscape home')
  await click('follow')
  await shot('07-follow-guide')
  await pointer()
  await click('dismiss')
  check(!(await state()).dialog, 'guide closed')
  await click('games')
  await shot('08-more-games-redeem')
  await libraryCheck(4)
  await p.locator('#community [data-act=follow]').tap()
  await click('redeem')
  await fits('redeem')
  check(!/LAURA666|LAURA888|XHS2026|VIP666|GIFT2026/i.test(await text()), 'no code hints')
  await click('dismiss')
  await click('play')
  await toolbar('landscape prepare')
  await click('games')
  await click('redeem')
  const before = await state()
  check((await enterCode('INVALID')).includes('兑换码无效'), 'invalid code message')
  await p.evaluate(() => (window.writeFail = true))
  check(
    (await enterCode('laura666')).includes('写入失败') &&
      (await state()).gold === before.gold &&
      !(await state()).gifts.claims,
    'receipt and assets unchanged on failure',
  )
  await p.evaluate(() => (window.writeFail = false))
  check((await enterCode('  laURa666 ')).includes('兑换成功'), 'case insensitive redemption')
  const after = await state()
  check(
    after.gold === before.gold + 120 && after.nudges === before.nudges + 2,
    'LAURA666 immediate real gold and nudge',
  )
  await shot('12-redeemed')
  check(
    (await enterCode('LAURA666')).includes('已领取') &&
      (await state()).gold === after.gold &&
      (await state()).nudges === after.nudges,
    'duplicate blocked',
  )
  await enterCode('Laura888')
  check(
    (await state()).shards === before.shards + 20 && (await state()).gifts.shield === 1,
    'shards and shield',
  )
  await enterCode('XHS2026')
  const trial = await state()
  check(
    trial.cores.length === 18 && trial.manuals.aegis_pawn === 1 && !trial.gifts.count,
    'all cores and manual independent of sharing',
  )
  await enterCode('VIP666')
  const vip = await state()
  check(
    vip.gold === after.gold + 200 && vip.nudges === after.nudges + 3 && vip.free === after.free + 3,
    'VIP pack',
  )
  await p.locator('#community input').fill('GIFT2026')
  await p.evaluate(() => {
    const el = document.querySelector('[data-act=claimCode]')
    el.click()
    el.click()
  })
  await wait(400)
  const saved = JSON.parse(disk.coupons)
  check(
    (await state()).shards === before.shards + 50 && saved.gifts.claims === 31,
    'fast taps grant once and all five claims saved',
  )
  const cloud = (
    await p.evaluate(() => calls.filter((c) => /^(add|update)CloudStorage$/.test(c[0])).pop())
  )[1].items[0].content
  check(cloud.gifts.claims === 31 && cloud.gold === vip.gold, 'cloud contains assets and receipts')
  await load({}, 'coupons', portrait)
  await toolbar('portrait home')
  await click('games')
  await shot('13-portrait-library')
  await libraryCheck(4)
  await p.locator('#community [data-act=follow]').tap()
  await shot('14-portrait-follow')
  await pointer()
  await click('redeem')
  await fits('redeem')
  check((await enterCode('LAURA666')).includes('已领取'), 'local reload duplicate blocked')
  await click('dismiss')
  await click('continue')
  await toolbar('portrait prepare')
  check(
    (await state()).gold === vip.gold && (await state()).cores.length === 18,
    'local run retained',
  )
  await p.evaluate(() => (window.offset = 86400000))
  await wait(1610)
  check(
    !(await state()).cores.length && (await state()).gifts.claims === 31,
    'trial expires without resetting claims',
  )
  await load(
    {
      cloud: true,
      cloudRows: [{ id: '123456789012345678901234', content: cloud }],
      capsule: { left: 698, top: 13, width: 112, height: 38, bottom: 51, right: 810 },
    },
    'coupons-cloud',
  )
  await click('follow')
  await pointer()
  await click('redeem')
  check(
    (await enterCode('LAURA666')).includes('已领取') && (await state()).gold === vip.gold,
    'cloud restore duplicate blocked',
  )
  await load({}, 'coupons-cloud')
  await click('follow')
  await click('redeem')
  check(
    (await enterCode('LAURA666')).includes('已领取'),
    'cloud receipts cached on device before offline launch',
  )
  await load({ none: true }, 'preview')
  await click('follow')
  await pointer(true)
  await click('dismiss')
  await load(
    {
      safeArea: { left: 47, top: 0, right: 797, bottom: 369 },
      capsule: { left: 685, top: 9, width: 104, height: 36, right: 789, bottom: 45 },
    },
    'notch',
  )
  await toolbar('notched landscape')
  await click('follow')
  await pointer()
  await click('dismiss')
  await click('games')
  await libraryCheck(4)
  await click('redeem')
  check((await p.locator('#community input').boundingBox()).height >= 44, 'touch input height')
  await enterCode('LAURA666')
  check(
    (await state()).gifts.gold === 120 && (await state()).gifts.nudge === 2,
    'lobby grant banked',
  )
  await click('dismiss')
  await click('play')
  check(
    (await state()).gold === 130 && (await state()).nudges === 3 && !(await state()).gifts.gold,
    'lobby grant delivered to campaign once',
  )
  await click('shop')
  await toolbar('shop')
  await click('games')
  await click('redeem')
  await enterCode('VIP666')
  await click('dismiss')
  check(
    (await state()).mode === 'shop' &&
      (await state()).gold === 330 &&
      (await button('next').isVisible()),
    'redeem inside shop preserves shop screen',
  )
  await click('close')
  await click('battle')
  await toolbar('combat')
  await click('games')
  const tick = (await state()).tick
  await step(3000)
  check((await state()).tick === tick, 'game library pauses battle')
  await click('dismiss')
  await step(90000)
  check((await state()).mode !== 'combat', 'battle resumes on dismiss')
  await load({}, 'repeat')
  await click('play')
  await settle()
  await click('dismiss')
  await load({}, 'repeat', portrait)
  await click('play')
  await settle()
  check(!(await state()).dialog, 'no auto guide after reload and second result')
  await publications()
}
// Send real Chromium touch input in physical viewport coordinates (no synthetic DOM events).
async function swipe(from, to, beforeDrop) {
  const cdp = await p.context().newCDPSession(p)
  const send = (type, ...touchPoints) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints })
  try {
    await send('touchStart', from)
    for (let i = 1; i <= 10; i++) {
      await send('touchMove', {
        x: from.x + ((to.x - from.x) * i) / 10,
        y: from.y + ((to.y - from.y) * i) / 10,
      })
    }
    if (beforeDrop) await beforeDrop()
    await send('touchEnd')
    await wait(70)
  } finally {
    await cdp.detach()
  }
}
async function center(locator) {
  const { x, y, width, height } = await locator.boundingBox()
  return { x: x + width / 2, y: y + height / 2 }
}
async function rot90() {
  const capsule = { left: 283, top: 51, width: 96, height: 34, right: 379, bottom: 85 }
  const safeArea = { left: 0, top: 47, right: 390, bottom: 810 }
  await load({ capsule, safeArea }, 'rot90', portrait)
  const stage = await p.evaluate(() => {
    const b = document.body
    const r = b.getBoundingClientRect()
    return {
      rotated: document.documentElement.classList.contains('xhs-rot90'),
      size: [b.clientWidth, b.clientHeight],
      rect: [r.x, r.y, r.width, r.height],
      matrix: getComputedStyle(b).transform,
    }
  })
  report.rot90 = { stage, capsule, safeArea, device: 'Chromium mobile emulation' }
  check(stage.rotated && stage.matrix === 'matrix(0, 1, -1, 0, 0, 0)', 'clockwise quarter turn')
  check(
    stage.size.join() === '844,390' && stage.rect.join() === '0,0,390,844',
    'full 844x390 stage',
  )
  await toolbar('rot90 home')
  await shot('rot90-home')
  const idle = async (label) => {
    const count = await p.evaluate(async () => {
      const ctx = document.querySelector('#field').getContext('2d')
      let paints = 0
      const transform = ctx.setTransform
      ctx.setTransform = function (...args) {
        paints++
        return transform.apply(this, args)
      }
      for (let i = 0; i < 18; i++) await new Promise(requestAnimationFrame)
      delete ctx.setTransform
      return paints
    })
    check(count === 0, label + ' idle canvas draws = ' + count)
  }
  await idle('home')
  await click('play')
  await idle('prepare')
  await click('shop')
  check(
    (await state()).mode === 'shop' &&
      (await p.evaluate(() => {
        const sheet = document.querySelector('.sheetPanel')
        const r = sheet.getBoundingClientRect()
        return (
          r.top >= 90 &&
          r.bottom <= 810 &&
          sheet.scrollWidth <= sheet.clientWidth &&
          [...sheet.querySelectorAll('button:enabled')].every((b) => {
            const t = b.getBoundingClientRect()
            return (
              !t.width ||
              b.contains(document.elementFromPoint(t.x + t.width / 2, t.y + t.height / 2))
            )
          })
        )
      })),
    'rotated shop fits safe area and all enabled buttons are hittable',
  )
  await click('close')
  await toolbar('rot90 prepare')
  check(
    await p.evaluate(() => {
      const box = (s) => document.querySelector(s).getBoundingClientRect()
      const reel = box('.machine'),
        field = box('.arena')
      return (
        reel.bottom <= field.top &&
        reel.top >= 90 &&
        field.bottom <= 810 &&
        reel.height >= 190 &&
        field.height > 440 &&
        document.querySelectorAll('.column .tile').length === 9
      )
    }),
    'left 3x3 reels and right battlefield clear physical capsule and safe area',
  )
  await click('games')
  await p.locator('#community [data-act=follow]').tap()
  await shot('rot90-follow')
  await pointer()
  const pos = await center(p.locator('.halo'))
  const error = Math.hypot(pos.x - 307, pos.y - 68)
  Object.assign(report.rot90, { halo: pos, error })
  check(
    error === 0 && (await p.locator('.direction').innerText()) === '点胶囊 ··· 就能关注',
    'physical dots at 0px and capsule wording',
  )
  const initial = await state()
  await click('followGift')
  await p.locator('.giftReceived').waitFor()
  const saved = await state()
  check(
    saved.gold === initial.gold + 100 && saved.nudges === initial.nudges + 2,
    'rotated welcome +100 gold +2 nudges',
  )
  await click('dismiss')
  await click('spin')
  check((await state()).spinning, 'rotated tap starts roll')
  await p.waitForFunction(() => !JSON.parse(render_game_to_text()).spinning)
  const rolled = await state()
  check(rolled.tutorial === 'nudge' && rolled.army.length > 1, 'rotated spin summons')
  await click('nudge:1:-1')
  const nudged = await state()
  check(
    nudged.tutorial === 'absorb' &&
      nudged.bench.length >= 2 &&
      nudged.grid.every((v, i) =>
        i % 3 === 1 ? v.index !== rolled.grid[i].index : v.index === rolled.grid[i].index,
      ),
    'middle up arrow only changes middle column and recruits reserves',
  )
  await wait(1700)
  await shot('rot90-battle')
  const cell = (u) => 'cell:' + (u.row * 3 + u.col)
  const fused = (before, after, k) =>
    after.bench.length === before.bench.length - 1 &&
    after.summary.fused === before.summary.fused + 1 &&
    after.army.every((u, i) => (i === k ? u.xp > before.army[i].xp : u.xp === before.army[i].xp))
  await click('bench:0')
  await click(cell(nudged.army[0]))
  const tapped = await state()
  check(fused(nudged, tapped, 0), 'tap reserve then intended ally absorbs it')
  const target = button(cell(tapped.army[1]))
  const to = await center(target)
  await swipe(await center(button('bench:0')), to, async () => {
    // The last coalesced touchMove can arrive on the next animation frame.
    await p.waitForFunction(({ x, y }) => {
      const r = document.querySelector('#drag').getBoundingClientRect()
      return Math.abs(r.x + r.width / 2 - x - 40) < 3 && Math.abs(r.y + r.height / 2 - y) < 3
    }, to)
    const ghost = await center(p.locator('#drag'))
    check(
      Math.abs(ghost.x - to.x - 40) < 3 &&
        Math.abs(ghost.y - to.y) < 3 &&
        (await target.evaluate((el) => el.classList.contains('hover'))),
      'drag ghost above finger and correct cell highlighted',
    )
    await shot('rot90-drag')
  })
  check(fused(tapped, await state(), 1), 'touch drag fuses second reserve into exact ally')
  await click('battle')
  await wait(200)
  check(
    (await state()).mode === 'combat' && (await state()).tick > 0,
    'rotated battle advances unaided',
  )
  await shot('rot90-combat')
  await click('games')
  await idle('paused battle')
  const frozen = (await state()).tick
  await click('dismiss')
  await wait(130)
  check((await state()).tick > frozen, 'dismiss wakes combat without test clock')
  await load({ hd: true }, 'swipe', portrait)
  await click('play')
  const col = p.locator('[data-col="1"]').first()
  const start = await center(col)
  await swipe(start, { x: start.x - 50, y: start.y })
  check((await state()).spinning, 'physical left swipe pulls down logical reels')
  await step(3000)
  const up = await center(col)
  await swipe(up, { x: up.x + 50, y: up.y })
  check((await state()).tutorial === 'absorb', 'physical right swipe nudges up')
  await click('battle')
  const metrics = await p.evaluate(async () => {
    const field = document.querySelector('#field')
    const ctx = field.getContext('2d')
    const transform = ctx.setTransform
    let draws = 0
    ctx.setTransform = function (...args) {
      draws++
      return transform.apply(this, args)
    }
    const times = [await new Promise(requestAnimationFrame)]
    draws = 0
    let paintedFrames = 0
    for (let i = 0; i < 60; i++) {
      const before = draws
      times.push(await new Promise(requestAnimationFrame))
      if (draws > before) paintedFrames++
    }
    delete ctx.setTransform
    const sorted = times
      .slice(1)
      .map((t, i) => t - times[i])
      .sort((a, b) => a - b)
    return {
      dpr: devicePixelRatio,
      backing: [field.width, field.height],
      css: [field.clientWidth, field.clientHeight],
      paintedFrames,
      avgMs: (times[60] - times[0]) / 60,
      p95Ms: sorted[56],
    }
  })
  report.rot90.combat = metrics
  check(metrics.paintedFrames === 60, 'actual battle canvas repainted on every sampled frame')
  check(metrics.avgMs <= 17.5 && metrics.p95Ms <= 18, 'combat refresh near 60 fps over 60 frames')
  check(
    metrics.dpr === 2 && metrics.backing.every((n, i) => n > 0 && n <= metrics.css[i] * 1.25),
    'combat DPR capped at 1.25',
  )
  await p.setViewportSize(landscape)
  await wait(130)
  check(
    await p.evaluate(
      () =>
        !document.documentElement.classList.contains('xhs-rot90') &&
        getComputedStyle(document.body).transform === 'none',
    ),
    'native landscape clears turn',
  )
  await p.setViewportSize({ width: 600, height: 600 })
  await wait(80)
  check(
    await p.evaluate(() => !document.documentElement.classList.contains('xhs-rot90')),
    'equal axes stay unrotated',
  )
  await p.setViewportSize(portrait)
  await wait(130)
  check(
    await p.evaluate(
      () =>
        document.documentElement.classList.contains('xhs-rot90') &&
        document.body.clientWidth === 844,
    ),
    'resize back restores rotation',
  )
}
async function social103() {
  const config = { cloud: true, capsule: report.rot90.capsule, safeArea: report.rot90.safeArea }
  const stock = async () => (await state()).gifts
  const balances = async () => {
    const s = await state()
    return [s.gold, s.nudges, s.free, s.gifts, s.manuals, s.cores]
  }
  const verifyPair = async (label) => {
    check(
      await p.evaluate(() => {
        const pair = [...document.querySelectorAll('main .socialPair button')]
        return (
          pair.length === 2 &&
          pair.every((b, i) => {
            const r = b.getBoundingClientRect()
            return (
              b.innerText === ['评论区晒军团', '分享笔记'][i] &&
              !b.disabled &&
              r.left >= 0 &&
              r.right <= innerWidth &&
              r.top >= 0 &&
              r.bottom <= innerHeight &&
              r.width >= 39 &&
              r.height >= 100 &&
              b.scrollWidth <= b.clientWidth &&
              b === document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2) &&
              b.offsetTop === pair[0].offsetTop
            )
          }) &&
          pair[0].getBoundingClientRect().bottom <= pair[1].getBoundingClientRect().top
        )
      }),
      label + ' primary actions side by side, visible and hittable',
    )
  }
  await load(config, 'auto103', portrait)
  await verifyPair('home')
  await shot('v103-home')
  await click('follow')
  await pointer()
  const initial = await balances()
  const blur = () => p.evaluate(() => window.dispatchEvent(new Event('blur')))
  const focus = () => p.evaluate(() => window.dispatchEvent(new Event('focus')))
  await blur()
  await wait(230)
  await focus()
  await wait(100)
  assert.deepEqual(await balances(), initial)
  check(await button('followGift').isEnabled(), 'short blur does not grant')
  await blur()
  await wait(1240)
  await focus()
  await p.locator('.giftReceived').waitFor()
  const paid = await balances()
  check(
    paid[3].gold === 100 &&
      paid[3].nudge === 2 &&
      JSON.parse(disk.auto103).followGiftClaimed &&
      (await button('followGift').isDisabled()) &&
      (await button('followGift').innerText()) === '见面礼已领取' &&
      (await p.locator('#community output').isVisible()),
    'auto welcome after 1.24s blur, receipt, toast and disabled button',
  )
  await shot('v103-follow')
  await blur()
  await wait(1230)
  await focus()
  await p.evaluate(() => {
    const b = document.querySelector('[data-act=followGift]')
    for (let i = 0; i < 6; i++) b.click()
  })
  await wait(100)
  assert.deepEqual(await balances(), paid)
  check(
    (await calls('addCloudStorage')).filter(([, r]) => r.collection === followKey).length === 1,
    'second return and repeated taps add zero',
  )
  const cloud = (await calls('addCloudStorage')).find(([, r]) => r.collection === 'legion')[1]
    .items[0].content
  await load({}, 'auto103', portrait)
  await click('follow')
  assert.deepEqual(await balances(), paid)
  check(await button('followGift').isDisabled(), 'restart keeps auto gift locked')
  await load(
    { ...config, cloudRows: [{ id: 'welcome', content: cloud }] },
    'autoCloud103',
    portrait,
  )
  await click('follow')
  assert.deepEqual(await balances(), paid)
  check(await button('followGift').isDisabled(), 'cloud restore keeps auto gift locked')
  await load({}, 'visible103', portrait)
  await click('play')
  await click('games')
  await p.locator('#community [data-act=follow]').tap()
  await p.evaluate(() => {
    Object.defineProperty(document, 'hidden', { configurable: true, value: true })
    document.dispatchEvent(new Event('visibilitychange'))
  })
  await wait(1210)
  await p.evaluate(() => {
    delete document.hidden
    document.dispatchEvent(new Event('visibilitychange'))
    window.dispatchEvent(new Event('focus'))
    document.querySelector('[data-act=followGift]').click()
  })
  await p.locator('.giftReceived').waitFor()
  check(
    (await state()).gold === 110 && (await state()).nudges === 3,
    'visibility return + focus + click awards once in campaign',
  )
  await load({}, 'threshold103', portrait)
  const exactReturn = (ms) =>
    p.evaluate((duration) => {
      const clock = Date.now
      const t = clock()
      Date.now = () => t
      window.dispatchEvent(new Event('blur'))
      Date.now = () => t + duration
      window.dispatchEvent(new Event('focus'))
      Date.now = clock
    }, ms)
  await exactReturn(1300)
  await click('follow')
  await exactReturn(1199)
  await wait(130)
  check(
    !(await stock()).gold && (await button('followGift').isEnabled()),
    'closed guide and 1199ms grant nothing',
  )
  await exactReturn(1200)
  await p.locator('.giftReceived').waitFor()
  check((await stock()).gold === 100 && (await stock()).nudge === 2, '1200ms boundary grants once')
  await load(config, 'social103', portrait)
  for (const choice of ['cancel', 'reject']) {
    await p.evaluate((x) => (window.choice = x), choice)
    await click('pk')
    check((await stock()).count === 0, 'comment ' + choice + ' gives zero')
  }
  await p.evaluate(() => (window.choice = 'yes'))
  await click('pk')
  await p.waitForFunction(() => JSON.parse(render_game_to_text()).gifts.count === 1)
  const request = (await calls('interactionOpenApi')).at(-1)[1]
  const media = request.payload.media_bean[0]
  check(
    request.saveToAlbum === false &&
      request.payload.action === 'post_comment' &&
      request.payload.content &&
      JSON.parse(request.payload.miniToolSnapshotInfo).seed === (await state()).seed &&
      media.media_type === 'image' &&
      media.cover_image_url.startsWith('xhsfile:') &&
      (await stock()).gold === 80 &&
      (await stock()).free === 2,
    'home comment request and tier one',
  )
  await click('note')
  await p.waitForFunction(() => JSON.parse(render_game_to_text()).gifts.count === 2)
  const note = (await calls('postNote'))[0][1]
  check(
    note.title &&
      note.content &&
      note.pageType === 'photo_publish' &&
      note.mediaInfo.image_resources[0].url.startsWith('xhsfile:') &&
      (await stock()).nudge === 3 &&
      (await stock()).shield === 1,
    'home note request and tier two',
  )
  await click('play')
  await settle()
  await click('dismiss')
  await p.locator('.goldPop').first().waitFor({ state: 'hidden' })
  await publications()
  await verifyPair('result')
  await p.locator('body > output').waitFor({ state: 'hidden' })
  await shot('v103-result')
  await click('note')
  await p.waitForFunction(() => JSON.parse(render_game_to_text()).gifts.count === 3)
  const capped = await balances()
  await click('pk')
  await wait(250)
  assert.deepEqual(await balances(), capped)
  check(
    capped[3].gold === 40 &&
      capped[3].nudge === 1 &&
      capped[3].manual === 1 &&
      (await calls('interactionOpenApi')).length === 4 &&
      (await text()).includes('今日补给已领完'),
    'result note tier three, fourth success still routes with zero increase',
  )
  const record = JSON.parse(disk.social103)
  const writes = await p.evaluate(() =>
    calls.filter((c) => /^(add|update)CloudStorage$/.test(c[0]) && c[1].collection === 'legion'),
  )
  const saved = writes.at(-1)[1].items[0].content
  check(
    /^\d{4}-\d\d-\d\d$/.test(record.gifts.day) &&
      saved.gifts.day === record.gifts.day &&
      saved.gifts.count === 3 &&
      record.gifts.count === 3,
    'dated cap written locally and to cloud',
  )
  await load({}, 'social103', portrait)
  await click('note')
  assert.deepEqual(await balances(), capped)
  check((await stock()).count === 3, 'restart fourth+ increase zero')
  const stale = structuredClone(record)
  stale.updated += 10000
  stale.gifts.count = 0
  await load({ ...config, cloudRows: [{ id: 'stale', content: stale }] }, 'social103', portrait)
  await click('pk')
  check((await stock()).count === 3, 'newer cloud snapshot cannot lower daily count')
  disk.conflict103 = JSON.stringify(stale)
  await load({ ...config, cloudRows: [{ id: 'full', content: saved }] }, 'conflict103', portrait)
  check((await stock()).count === 3, 'older cloud receipt blocks local replay')
  const legacyRecord = structuredClone(record)
  legacyRecord.gifts.day = '2026-3-7'
  delete legacyRecord.followGiftClaimed
  legacyRecord[followKey] = true
  disk.date103 = JSON.stringify(legacyRecord)
  await load({ fixedDate: '2026-03-07T12:00:00' }, 'date103', portrait)
  await click('note')
  check(
    (await stock()).day === '2026-03-07' && (await stock()).count === 3,
    'V1.0.2 unpadded date migration retains daily cap',
  )
  await click('follow')
  check(await button('followGift').isDisabled(), 'V1.0.2 follow marker migrates without a grant')
  await click('dismiss')
  await p.evaluate(() => (window.offset += 86400000))
  await wait(1600)
  await click('pk')
  check(
    (await stock()).day === '2026-03-08' && (await stock()).count === 1,
    'new day resets only daily cap',
  )
  await load(
    { ...config, version: 9489000, missing: ['postNote'], oldAlbum: true },
    'legacy103',
    portrait,
  )
  await verifyPair('9.48 home')
  await click('pk')
  check(
    !(await calls('interactionOpenApi')).length &&
      (await text()).includes('去评论区贴图') &&
      (await p.evaluate(async () => {
        const i = new Image()
        i.src = imageData
        await i.decode()
        return i.naturalWidth === 1080 && i.naturalHeight === 1350
      })),
    '9.48 comment saves 1080x1350 and prompts to attach',
  )
  await click('note')
  check(
    (await calls('saveImageToPhotosAlbum')).length === 2 && !(await stock()).count,
    'missing postNote saves without counting',
  )
  await click('play')
  await settle()
  await click('dismiss')
  await verifyPair('9.48 result')
  await click('pk')
  await click('note')
  check(
    (await calls('saveImageToPhotosAlbum')).length === 4 && !(await stock()).count,
    '9.48 result fallbacks still clickable',
  )
  await load({ missing: ['writeTempFile'] }, 'noFile103', portrait)
  await verifyPair('no temp file API')
  await click('pk')
  const albumImage = (await calls('saveMediaToPhotosAlbum'))[0][1].items[0]
  check(albumImage.filePath.startsWith('data:image/png;base64,') &&
    !(await calls('interactionOpenApi')).length && !(await stock()).count,
    'missing writeTempFile uses album data and grants nothing')
  await load({ none: true }, 'preview103', portrait)
  await verifyPair('no host')
  for (const action of ['pk', 'note']) {
    await click(action)
    await p.locator('img.socialPreview').waitFor()
    check(
      (await p
        .locator('img.socialPreview')
        .evaluate((el) => el.naturalWidth === 1080 && el.naturalHeight === 1350)) &&
        !(await stock()).count,
      'preview fallback ' + action,
    )
    await click('close')
  }
}
try {
  await rot90()
  await social103()
  await followGift()
  await upgrade()
  await main()
  await coverage()
  await audioTests()
  await extra()
} catch (e) {
  console.error(e)
  console.error(await text())
  console.error(
    await p.evaluate(() =>
      [
        ...document.querySelectorAll(
          '#community[open],#community section,#community button,#community strong,#community svg,#community .halo,#community small,#community li',
        ),
      ].map((el) => {
        const { x, y, width, height } = el.getBoundingClientRect()
        return [
          el.tagName,
          el.className,
          x,
          y,
          width,
          height,
          el.clientWidth,
          el.scrollWidth,
          el.clientHeight,
          el.scrollHeight,
        ]
      }),
    ),
  )
  await shot('failure')
  report.error = String(e)
  process.exitCode = 1
} finally {
  await browser.close()
  if (!report.error && fs.existsSync(dir + 'failure.png')) fs.unlinkSync(dir + 'failure.png')
  report.assertions = report.passed.length
  fs.writeFileSync(dir + 'report.json', JSON.stringify(report, null, 2))
  console.log(
    'passed',
    report.assertions,
    report.consoleErrors,
    report.pageErrors,
    report.failedRequests.slice(0, 4),
  )
  if (report.consoleErrors.length + report.pageErrors.length + report.failedRequests.length)
    process.exitCode = 1
}
