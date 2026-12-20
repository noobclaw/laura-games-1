// Run after npm run build. All storage belongs to isolated Playwright contexts.
import assert from 'node:assert/strict'
import { mkdirSync } from 'node:fs'
import { chromium } from 'playwright-core'
import { preview } from 'vite'
import { createState, fighter, serializeSave } from '../dist/core/reellegion.js'

const dir = 'qa/m6-landscape-shots'
mkdirSync(dir, { recursive: true })
const server = await preview({ preview: { host: '127.0.0.1', port: 0 } })
const errors = [], shots = []
let browser
async function exercise(lang, width = 844, height = 390, inset = 0) {
  const phone = height < 540
  const p = await browser.newPage({
    viewport: { width, height }, deviceScaleFactor: phone ? 2 : 1, locale: 'en-US',
    hasTouch: phone || width === 1366, isMobile: phone,
  })
  const id = [lang, width, height, inset].join('/')
  p.setDefaultTimeout(6000)
  p.on('pageerror', e => errors.push([id, e.message]))
  p.on('console', m => { if (m.type() === 'error') errors.push([id, m.text()]) })
  p.on('response', r => { if (r.status() >= 400) errors.push([id, r.url()]) })
  await p.addInitScript((lang) => {
    localStorage.setItem('rl.lang', lang)
    const random = crypto.getRandomValues.bind(crypto)
    crypto.getRandomValues = a => a instanceof Uint32Array && a.length === 1 ? a.fill(1) : random(a)
  }, lang)
  const act = cmd => p.locator('[data-act="' + cmd + '"]:visible').first()[phone ? 'tap' : 'click']()
  const advance = ms => p.evaluate(ms => window.advanceTime(ms), ms)
  const snap = () => p.evaluate(() => JSON.parse(window.render_game_to_text()))
  async function safeArea() {
    if (inset) await p.addStyleTag({content: `:root{--left:${inset}px;--right:${inset}px;--bot:21px}`})
  }
  async function shot(name) {
    if (!name || width !== 844 || inset || (name.startsWith('08') ? lang !== 'de' : lang !== 'en')) return
    await p.evaluate(() => Promise.all([...document.images].map(i => i.decode())))
    const png = await p.screenshot({path: dir + '/' + name + '-844x390.png'})
    assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20)], [1688, 780])
    shots.push(name)
  }
  async function check(screen, canScroll = false) {
    const issues = await p.evaluate(({inset,canScroll}) => {
      const root = document.querySelector('dialog[open]') || document.querySelector('main > div')
      const bad = []
      const rect = e => e.getBoundingClientRect()
      const visible = e => e.clientWidth && getComputedStyle(e).visibility !== 'hidden'
      const bottom = innerHeight - (inset ? 21 : 0)
      const outside = r => r.left < inset - 1 || r.right > innerWidth - inset + 1 ||
        r.top < -1 || r.bottom > bottom + 1
      if (root.scrollWidth > root.clientWidth + 1 || (!canScroll && root.scrollHeight > root.clientHeight + 1))
        bad.push(['overflow',root.scrollWidth-root.clientWidth, root.scrollHeight-root.clientHeight])
      if (root.matches('dialog') && outside(rect(root))) bad.push('dialog outside safe area')
      for (const e of root.querySelectorAll('button,select,.badge,.enemyStats,.badge span,.enemyStats span,.charge,.hint,.detail em,.detail strong,h1,h2,.levelGain,.privacy-toggle,.bar,.roster,.bench,.synergy,.hero,.hero .mini,.hero .owl,#poster')) {
        if (!visible(e)) continue
        const key = e.dataset.act || e.className || e.tagName
        if (e.scrollWidth > e.clientWidth + 1 || e.scrollHeight > e.clientHeight + 1)
          bad.push([key,'content overflow', e.scrollWidth-e.clientWidth,e.scrollHeight-e.clientHeight])
        if ((!canScroll || e.matches('.bar,.x,#language,[data-act=privacy]')) && outside(rect(e))) bad.push([key,'outside'])
      }
      if (root.matches('.home')) {
        const count = [...root.querySelectorAll('button,input,select,a,[role=button]')].filter(visible).length
        if (!count || count > 10) bad.push(['home',count])
        if (rect(root.querySelector('.hero')).right > rect(root.querySelector('nav')).left) bad.push('home columns')
      }
      if (root.matches('.game')) {
        const count = [...root.querySelectorAll('header > *')].filter(e => visible(e) && e.textContent.trim()).length
        if (!count || count > 5) bad.push(['hud',count])
        const box = s => rect(root.querySelector(s))
        if (box('.bench').left < box('.synergy').right || box('.arena').height < (bottom * .70)) bad.push('roster or arena')
        if (box('.machine').right > box('.right').left || box('.reels').height < bottom * .53) bad.push('machine')
        if (root.querySelectorAll('.progress i').length !== 20 || root.querySelectorAll('.slot').length < 5) bad.push('roster or wave count')
      }
      return bad
    },{inset,canScroll})
    if (issues.length) { console.log(screen,issues);errors.push([id,screen,issues]) }
  }
  await p.goto(server.resolvedUrls.local[0])
  await p.waitForSelector('.home')
  await safeArea()
  assert.equal(await p.locator('html').getAttribute('lang'),lang)
  await check('home')
  await shot('01-home')
  for (const cmd of ['help','tree','modes','codex','settings']) {
    await act(cmd)
    await check(cmd, true)
    if (cmd === 'settings') await shot('07-settings')
    if (cmd === 'codex') {
      await act('card')
      await p.waitForSelector('dialog [data-act=share]:enabled')
      await check('share card')
    } else {
      await p.locator('dialog').evaluate(d => d.scrollTop = d.scrollHeight)
      await check(cmd+' scrolled',true)
    }
    await act('close')
  }
  await act('play')
  await act('lever')
  await advance(4000)
  await p.waitForSelector('.arrows.show')
  await check('nudge')
  await p.waitForFunction(() => !document.querySelector('.summon,.flyingCoin'))
  await shot('02-hud-prep')
  await act('nudge:1:-1')
  await advance(2500)
  await check('fusion')
  await act('fuse:0')
  await act('fuse:0')
  await p.waitForSelector('.champion')
  await check('awakening')
  await shot('05-awakening')
  await act('promote:bastion_golem')
  await act('battle')
  await p.waitForFunction(() => JSON.parse(window.render_game_to_text()).tick >= 34)
  await check('battle')
  await shot('03-hud-battle')
  await advance(20000)
  assert.equal((await snap()).wave,2)
  await act('shop')
  await act('tile:4')
  assert.equal(await p.locator('.strip button').count(),8)
  await check('shop')
  await shot('04-shop')
  await shot('08-shop-de')
  await act('more')
  await check('cores')
  await act('next')
  await act('cell:5')
  await check('inspect',true)
  await act('close')
  await act('pause')
  await check('pause',true)
  await act('home')
  await check('continue')

  // Independent last-wave fixture. Combat, rewards, and the poster use the production client.
  const run = createState(614)
  run.meta.runs = 1
  run.wave = 20
  run.coreIds = ['consolation']
  run.pity = 2
  run.army = [{...fighter('bolt_marksman',2), level:3, promotionId:'gale_volley',
    bonusHp:900000, bonusAtk:800000,locked:true,traits:{swift:2,lethal:1}}]
  run.relicIds = ['plates','thorn','sabre']
  await p.evaluate(save => localStorage.setItem('reellegion.v1',save), JSON.stringify({
    ...JSON.parse(serializeSave(run)),report:{peak:6,fused:43},
  }))
  await p.reload()
  await safeArea()
  await act('continue')
  await p.waitForSelector('.charge')
  await check('boss')
  await act('battle')
  await advance(80000)
  assert.equal((await snap()).mode,'cleared')
  await p.waitForSelector('.result [data-act=share]:enabled')
  await check('result')
  await shot('06-result')
  await p.close()
  console.log(id,errors.length)
}
try {
  browser = await chromium.launch().catch(() => chromium.launch({channel:'chrome'}))
  for (const lang of 'en de zh-Hans zh-Hant ja ko fr es pt-BR it'.split(' ')) {
    await exercise(lang)
    await exercise(lang,844,390,59)
  }
  for (const [w,h,inset] of [[932,430,59],[1280,800,0],[1366,1024,0]]) await exercise('de',w,h,inset)
  assert.equal(shots.length,8)
  assert.deepEqual(errors,[])
  console.log('M6 passed',shots.sort())
} finally {
  if (errors.length) console.error(JSON.stringify(errors))
  await browser?.close()
  server.httpServer.close()
}
