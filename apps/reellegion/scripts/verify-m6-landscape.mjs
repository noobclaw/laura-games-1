// Run after npm run build. All storage belongs to isolated Playwright contexts.
import assert from 'node:assert/strict'
import { mkdirSync } from 'node:fs'
import { chromium } from 'playwright-core'
import { preview } from 'vite'
import { createState, fighter, serializeSave, waveArmy } from '../dist/core/reellegion.js'

const dir = 'qa/m6-landscape-shots'
mkdirSync(dir, { recursive: true })
const server = await preview({ preview: { host: '127.0.0.1', port: 0 } })
const errors = [], shots = [], measurements = [], treasuries = []
let browser
async function exercise(lang, width = 844, height = 390, inset = 0) {
  const phone = height < 540
  const full = width === 844 || lang === 'de'
  const gestures = lang === 'en' && width === 844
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
  async function measure() {
    const m = await p.evaluate(() => {
      const box = s => document.querySelector(s).getBoundingClientRect()
      const machine = box('.machine'), arena = box('.arena'), reels = box('.reels')
      const cells = [...document.querySelectorAll('.arena .cell')].map(e => e.getBoundingClientRect())
      return {
        panel: machine.width, arena: arena.width, cells: cells.length,
        topClearance: Math.min(...cells.map(r => r.top - arena.top)),
        bottomClearance: Math.min(...cells.map(r => arena.bottom - r.bottom)),
        cellW: Math.min(...cells.map(r => r.width)), cellH: Math.min(...cells.map(r => r.height)),
        handleGap: machine.right - box('.handle').right,
        cellGap: Math.min(...cells.map(r => r.left)) - machine.right,
        bottomGap: box('.roster').top - Math.max(...cells.map(r => r.bottom)),
        ratio: reels.width / reels.height,
      }
    })
    const usable = width - 2 * inset
    assert.equal(m.cells, 18)
    assert(m.topClearance >= 2 && m.bottomClearance >= 2, id + JSON.stringify(m))
    assert(m.panel <= usable * .31 && m.panel >= usable * .26, id)
    assert(Math.abs(m.arena + m.panel - usable) < .1, id)
    assert(m.handleGap >= 0 && m.cellGap >= 6 && m.bottomGap >= 0, JSON.stringify(m))
    assert(m.cellW >= (inset ? 70 : 82) && m.cellH >= 68, id + JSON.stringify(m))
    assert(m.ratio > .88 && m.ratio < 1.12, id)
    measurements.push({lang,width,height,inset,percent:m.panel/usable*100,...m})
  }
  async function drag(from, to, kind) {
    const center = async cmd => {
      const r = await p.locator('[data-act="' + cmd + '"]').boundingBox()
      return {x:r.x+r.width/2, y:r.y+r.height/2}
    }
    const start = await center(from), end = await center(to)
    const cdp = await p.context().newCDPSession(p)
    const send = (type, point) => cdp.send('Input.dispatchTouchEvent', {type, touchPoints:point ? [point] : []})
    await send('touchStart',start)
    await send('touchMove',{x:start.x+5,y:start.y})
    assert(await p.locator('#drag').isHidden())
    await send('touchMove',{x:start.x,y:start.y-24})
    if (kind === 'ABSORB_UNIT' || kind === 'FUSE_ALLY') {
      await send('touchMove',await center('cell:4'))
      await p.waitForSelector('.dropTarget.hover')
      assert.doesNotMatch(await p.innerText('.gain'), /✦/)
    }
    await send('touchMove',end)
    await p.waitForSelector('#drag:visible')
    const cell = p.locator('[data-act="' + to + '"]')
    if (kind === 'locked') {
      assert.equal(await p.locator('.fuseTarget').count(),0)
    } else {
      await p.waitForSelector('[data-act="' + to + '"].hover')
      if (kind === 'MOVE_UNIT') assert.match(await cell.getAttribute('class'),/dropTarget/)
      else {
        assert.match(await cell.getAttribute('class'),/fuseTarget/)
        assert.match(await p.innerText('.gain'),/HP.*ATK.*✦ Pierce I/)
      }
    }
    await send('touchEnd')
    await cdp.detach()
    assert(await p.locator('#drag').isHidden())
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
      for (const e of root.querySelectorAll('button,select,.fuseBadge,.gain:not(.burstStats),.badge,.enemyStats,.badge span,.enemyStats span,.charge,.hint,.detail em,.detail strong,h1,h2,.levelGain,.privacy-toggle,.bar,.roster,.bench,.synergy,.hero,.hero .mini,.hero .owl,#poster')) {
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
        const machine = box('.machine'), arena = box('.arena'), usable = innerWidth - 2*inset
        if (root.matches('.prepare')) {
          const roster = root.querySelector('.roster')
          const fast = roster.querySelector('.fastFuse')
          if (!fast || !visible(fast) || !Number(getComputedStyle(fast).opacity)) bad.push('missing fast fuse')
          else {
            const r = rect(fast)
            if (r.height < 44 || r.width < 44 || r.top < rect(roster).top || r.bottom > rect(roster).bottom ||
                r.left < box('.synergy').right || r.right > box('.bench').left)
              bad.push(['fast fuse size or overlap', r.width, r.height])
          }
          // Check glyph bounds too. Hidden overflow can mask truncated labels.
          const walker = document.createTreeWalker(roster, NodeFilter.SHOW_TEXT)
          const range = document.createRange()
          while (walker.nextNode()) {
            const node = walker.currentNode
            if (!node.textContent.trim()) continue
            const r = rect(node.parentElement.closest('button,.slot') || node.parentElement)
            range.selectNodeContents(node)
            for (const text of range.getClientRects()) {
              if (text.left < r.left || text.right > r.right || text.top < r.top || text.bottom > r.bottom)
                bad.push(['roster text clipped', node.textContent])
            }
          }
          for (const el of [roster, ...roster.querySelectorAll('.reserves,.synergy,.bench,button')]) {
            if (el.scrollWidth > el.clientWidth || el.scrollHeight > el.clientHeight)
              bad.push(['roster overflow',el.dataset.act || el.className])
          }
          const cells = root.querySelectorAll('.arena .cell')
          if (cells.length !== 18) bad.push('incomplete grid')
          for (const cell of cells) {
            if (rect(cell).top < arena.top + 2 || rect(cell).bottom > arena.bottom - 2)
              bad.push(['grid clipped',cell.dataset.act])
          }
        }
        if (root.matches('.combat')) {
          if (machine.width || arena.width !== usable || box('#field').width !== usable) bad.push('combat width')
        } else {
          if (getComputedStyle(root.querySelector('.machine')).overflow !== 'hidden') bad.push('machine overflow')
          if (machine.right > box('.right').left || machine.right > arena.left) bad.push('machine overlap')
          if (root.matches('.collapsed')) {
            if (machine.width !== 56 || arena.width <= usable * .9 || !visible(root.querySelector('.quickBattle')))
              bad.push('dock')
          } else {
            if (machine.width > usable*.31 || box('.handle').right > machine.right) bad.push('machine')
            if (box('.drawer').width < 41 || box('.drawer').height < 41) bad.push('drawer')
            for (const cell of root.querySelectorAll('.cell')) {
              if (rect(cell).left < machine.right + 4 || rect(cell).bottom > box('.roster').top)
                bad.push(['cell overlap',cell.dataset.act])
            }
          }
          const buttons = [...root.querySelectorAll('.machine button')].filter(visible)
          for (const [index,button] of buttons.entries()) {
            const r = rect(button)
            if (r.left < machine.left || r.right > machine.right || r.top < machine.top || r.bottom > machine.bottom)
              bad.push(['button outside',button.dataset.act])
            for (const other of buttons.slice(index+1)) {
              const o = rect(other)
              if (r.left < o.right && r.right > o.left && r.top < o.bottom && r.bottom > o.top)
                bad.push(['buttons overlap',button.dataset.act,other.dataset.act])
            }
            if (button.matches('.actions button,.rim button,.arrows button')) {
              if (button.scrollWidth > button.clientWidth || button.scrollHeight > button.clientHeight)
                bad.push(['button overflow',button.dataset.act])
              const range = document.createRange()
              range.selectNodeContents(button)
              for (const text of range.getClientRects()) {
                if (text.left < r.left || text.right > r.right || text.top < r.top || text.bottom > r.bottom)
                  bad.push(['clipped',button.dataset.act])
              }
              if (getComputedStyle(button).whiteSpace !== 'nowrap') bad.push('button wraps')
            }
          }
        }
        if (root.querySelectorAll('.progress i').length !== 20 || root.querySelectorAll('.slot').length < 5) bad.push('roster or wave count')
      }
      return bad
    },{inset,canScroll})
    if (issues.length) { console.log(id,screen,issues);errors.push([id,screen,issues]) }
  }
  await p.goto(server.resolvedUrls.local[0])
  await p.waitForSelector('.home')
  await safeArea()
  assert.equal(await p.locator('html').getAttribute('lang'),lang)
  // Sample the idle mascot at its neutral frame, independent of page load speed.
  await p.locator('.hero').evaluate(el => {
    for (const a of el.getAnimations({subtree:true})) {
      a.pause()
      a.currentTime = 0
    }
  })
  await check('home')
  await shot('01-home')
  await act('treasury')
  const treasury = p.locator('dialog[open][data-panel=treasury]')
  assert.equal(await treasury.locator('.offers article [data-act^="purchase:"]').count(), 6, id)
  assert(await treasury.locator('[data-act=restore]').isVisible(), id)
  await check('treasury')
  const overflow = await treasury.evaluate(dialog => {
    const cards = [...dialog.querySelectorAll('.offers, article, article > div, .bottom')]
    return Math.max(...[dialog, ...cards].flatMap(el =>
      [el.scrollWidth - el.clientWidth, el.scrollHeight - el.clientHeight]))
  })
  assert.equal(overflow, 0, id + ' treasury overflow')
  treasuries.push(overflow)
  await shot('16-treasury')
  await act('close')
  for (const cmd of full ? ['help','tree','modes','codex','settings'] : []) {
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
  const fast = p.locator('.roster .fastFuse')
  await check('single ally')
  assert(await fast.isDisabled(), id)
  const initialButton = await fast.boundingBox()
  await act('lever')
  assert(await fast.isVisible() && await fast.isDisabled(), id)
  await advance(4000)
  await p.waitForSelector('.arrows.show')
  await check('nudge')
  await measure()
  if (gestures) await p.waitForFunction(() => !document.querySelector('.summon,.flyingCoin'))
  await shot('02-hud-prep')
  const board = await snap()
  assert.equal(board.bench.length, 0)
  assert(board.army.length >= 3 && await fast.isEnabled(), id)
  assert.deepEqual(await fast.boundingBox(), initialButton, id)
  await act('fastFuse')
  assert.equal(await p.locator('.donorTarget').count(), board.army.length)
  const prompt = await p.innerText('.gain')
  assert(prompt.trim(), id)
  if (gestures) assert.equal(prompt, 'Tap an ally to feed')
  await check('pick donor')
  await act('cell:0')
  assert.equal(await p.locator('dialog[open],.donorTarget').count(), 0)
  assert.equal(await p.locator('.fuseTarget .fuseBadge').count(), board.army.length - 1)
  assert.match(await p.innerText('.gain'), /✦/)
  await check('board fuse preview')
  await act('cell:5')
  const fused = await snap()
  assert.equal(fused.army.length, board.army.length - 1)
  assert(!fused.army.some(u => u.col === 0 && u.row === 0))
  const recipient = state => state.army.find(u => u.col === 2 && u.row === 1)
  for (const key of ['xp','bonusHp','bonusAtk'])
    assert(recipient(fused)[key] > recipient(board)[key], id + ' ' + key)
  assert(fused.fastFuse)
  assert.equal(await p.locator('.donorTarget').count(), fused.army.length)
  assert.equal(await p.innerText('.gain:not(.burstStats)'), prompt)
  await act('fastFuse')
  assert.equal((await snap()).fastFuse, false)
  assert.equal(await p.locator('.donorTarget,.fuseTarget,.cell.picked,dialog[open]').count(), 0)
  await act('undo')
  assert.deepEqual((await snap()).army, board.army)
  await act('toggle')
  await act('nudge:1:-1')
  await advance(2500)
  if (gestures) {
    await p.waitForSelector('.goldPop')
    assert.equal(await p.innerText('.goldPop'), '+3G')
    assert.equal(await p.innerText('.wallet'), '16G')
    assert.equal(await p.locator('.flyingCoin').count(), 3)
  }
  await check('fusion')
  assert.deepEqual(await fast.boundingBox(), initialButton, id)
  if (gestures) {
    const before = await snap()
    await act('cell:3')
    await p.locator('.feedTargets summary').tap()
    assert.match(await p.innerText('.feedTargets'), /Cross-Imprint · 50%/)
    await act('close')
    await drag('cell:3','cell:4','MOVE_UNIT')
    assert.equal((await snap()).army[5].col,1)
    await act('undo')
    await drag('cell:3','cell:5','FUSE_ALLY')
    assert.equal((await snap()).army.length,5)
    assert.equal((await snap()).army[0].traits.pierce,1)
    await act('undo')
    await act('cell:3')
    await act('move:5')
    assert.equal(await p.locator('.fuseTarget').count(),5)
    await act('cell:5')
    assert.equal((await snap()).army[0].traits.pierce,1)
    await act('undo')
    await act('cell:3')
    await act('move:5')
    await act('cell:4')
    assert.equal((await snap()).army[5].col,1)
    await act('undo')
    await act('cell:3')
    await act('lock:5')
    await act('close')
    await drag('cell:3','cell:5','locked')
    assert.equal((await snap()).army.length,6)
    assert(await p.locator('body > output').isVisible())
    await act('undo')
    assert.deepEqual((await snap()).army,before.army)
    await drag('bench:0','cell:5','ABSORB_UNIT')
    assert.equal((await snap()).bench.length,1)
    assert.equal((await snap()).army[0].traits.pierce,1)
    await act('undo')
    await p.waitForSelector('body > output',{state:'hidden'})
    console.log(id, 'touch MOVE_UNIT, FUSE_ALLY, locked rejection, ABSORB_UNIT and undo passed')
  }
  await act('fastFuse')
  assert.equal((await snap()).fastFuse,true)
  assert.equal(await p.locator('.fuseTarget').count(),6)
  await check('fast fuse')
  await shot('02c-fast-fuse')
  await act('fastFuse')
  assert.equal((await snap()).fastFuse,false)
  await act('bench:0')
  assert.equal(await p.locator('.game.collapsed').count(),0)
  assert.equal(await p.locator('.fuseTarget .fuseBadge').count(),6)
  assert.equal(await p.locator('.dropTarget').count(),3)
  assert.match(await p.innerText('.gain'), /✦/)
  await check('selected')
  await shot('02b-hud-fuse')
  await act('drawer')
  await check('dock')
  await act('drawer')
  await p.locator('[data-act="cell:5"]')[phone ? 'tap' : 'click']({position:{x:8,y:8}})
  assert.equal((await snap()).bench.length,1)
  assert.equal((await snap()).army[0].xp,1)
  await act('bench:0')
  await act('cell:5')
  await p.waitForSelector('.champion')
  await check('awakening')
  await shot('05-awakening')
  await act('promote:bastion_golem')
  await act('drawer')
  await act('battle')
  await p.waitForFunction(() => JSON.parse(window.render_game_to_text()).tick >= 34)
  await check('battle')
  await shot('03-hud-battle')
  await advance(20000)
  assert.equal((await snap()).wave,2)
  await p.waitForSelector('.game.prepare .rim:visible')
  await check('restored')
  await act('shop')
  await act('tile:4')
  assert.equal(await p.locator('.strip button').count(),8)
  await check('shop')
  await shot('04-shop')
  await shot('08-shop-de')
  await act('more')
  await check('cores')
  const manual = p.locator('.cards .manual .detail')
  const base = (await manual.getAttribute('data-act')).split(':')[1]
  await shot('13-manual')
  await act('manual:' + base)
  await check('manual details',true)
  await act('close')
  const gold = (await snap()).gold
  assert(gold >= 7)
  await act('buy:' + base)
  assert.equal((await snap()).manuals[base],1)
  assert.equal((await snap()).gold,gold-7)
  await check('manual bought')
  await p.locator('dialog [data-act=undo]').click()
  assert.deepEqual((await snap()).manuals,{})
  assert.equal((await snap()).gold,gold)
  assert(await manual.isVisible())
  if (!full) {
    await p.close()
    console.log(id, 'manual and layout passed')
    return
  }
  await act('next')
  await act('cell:5')
  await check('inspect',true)
  await act('close')
  await act('pause')
  await check('pause',true)
  await act('home')
  await check('continue')

  async function loadRun(run) {
    run.meta.runs = 1
    await p.evaluate(save => localStorage.setItem('reellegion.v1', save), serializeSave(run))
    await p.reload()
    await safeArea()
    await act('continue')
  }
  if (gestures) {
    for (const wave of [4,6,8,12,17]) {
      const run = createState(614)
      run.wave = wave
      run.army = [{...fighter('aegis_pawn'), level:6,xp:9,promotionId:'bastion_golem'},
        {...fighter('bolt_marksman'),col:0,level:10,xp:17,promotionId:'gale_volley'}]
      await loadRun(run)
      assert(await p.locator('.hint.counter').isVisible())
      await check('counter ' + wave)
      if (wave === 12) {
        await act('cell:3')
        assert.match(await p.innerText('.mastery'), /Mythic Overdrive/)
        await check('mythic',true)
        await act('close')
        await act('cell:5')
        assert.match(await p.innerText('.mastery'), /Apex Mastery/)
        await check('apex',true)
        await act('close')
      }
      if (wave === 12) await shot('14-storm')
      if (wave === 6) {
        await act('battle')
        await advance(1350)
        await shot('15-status')
      }
    }
    // Observe actual creations, including elements removed between two assertion frames.
    for (const [seed, gain, summons] of [[1,0,2],[5,12,2],[2,1,0]]) {
      const run = createState(seed)
      run.wave = 2
      run.spins = 1 // Paid spin, cost 2G.
      await loadRun(run)
      await p.evaluate(() => {
        window.vfx = { coins:0, summons:0, pops:[] }
        new MutationObserver(records => {
          for (const record of records) for (const node of record.addedNodes) {
            if (node.matches?.('.flyingCoin')) window.vfx.coins++
            if (node.matches?.('.summon')) window.vfx.summons++
            if (node.matches?.('.goldPop')) window.vfx.pops.push(node.textContent)
          }
        }).observe(document.querySelector('main'), {childList:true,subtree:true})
      })
      await act('spin')
      await advance(1450)
      await p.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))))
      const fx = await p.evaluate(() => window.vfx)
      assert.equal(fx.summons, summons)
      assert.equal(fx.coins, gain)
      assert.deepEqual(fx.pops, gain ? ['+' + gain + 'G'] : [])
      assert.equal((await snap()).gold, run.gold - 2 + gain)
      assert.equal(await p.innerText('.wallet'), (run.gold - 2 + gain) + 'G')
      if (gain === 12) {
        assert((await snap()).gold > run.gold)
        await p.waitForSelector('.flyingCoin')
        await p.waitForSelector('.goldPop')
        await shot('09-gold')
      }
      console.log(id, 'spin', seed, fx, await p.innerText('.wallet'))
    }
    const chain = createState(77)
    Object.assign(chain.army[0], {level:5,xp:7,promotionId:'bastion_golem'})
    chain.bench = Array.from({length:5}, () => fighter('aegis_pawn'))
    await loadRun(chain)
    await check('five recruits')
    await act('fastFuse')
    assert.match(await p.innerText('.gain'), /Same-Class · 2× XP/)
    const target = await p.locator('[data-act="cell:5"]').boundingBox()
    const start = Date.now()
    for (let i=1;i<=5;i++) {
      await p.touchscreen.tap(target.x+target.width/2,target.y+target.height/2)
      const now = await snap()
      assert.equal(now.bench.length, 5-i)
      assert.equal(now.army[0].level, 5+i)
      assert.equal(now.fastFuse, i < 5)
      if (i === 1) assert.equal(await p.locator('.badge.heroic').count(), 1)
    }
    console.log(id,'5 rapid taps, ms',Date.now()-start)
    const rapid = await snap()
    assert.equal(rapid.army[0].traits.bulwark,5)
    assert.equal(await p.locator('.badge.legend').count(), 1)
    await loadRun(chain)
    await act('cell:5')
    const feed = p.locator('[data-act="feedAll:0"]')
    assert.match(await feed.innerText(),/Feed All Bench \(5\)/)
    assert((await feed.boundingBox()).height >= 44)
    await shot('10-feed-all')
    await act('feedAll:0')
    assert.deepEqual((await snap()).army,rapid.army)
    assert.equal((await snap()).bench.length,0)
    await act('cell:5')
    assert.match(await p.innerText('.traits'),/Bulwark V/)
    await act('close')
    await act('undo')
    assert.deepEqual((await snap()).army,chain.army)
    assert.deepEqual((await snap()).bench,chain.bench)
    // Promotion interrupts input without discarding the next quick-feed selection.
    chain.army = [fighter('aegis_pawn')]
    await loadRun(chain)
    await act('fastFuse')
    await act('cell:5')
    await act('cell:5')
    await act('promote:bastion_golem')
    assert.equal((await snap()).fastFuse,true)
    await act('cell:5')
    assert.equal((await snap()).army[0].level,4)
    assert.equal((await snap()).bench.length,2)

    // A locked carry can receive both donors, including after an index shift and promotion.
    const pair = createState(78)
    pair.army = [
      {...fighter('aegis_pawn'), col:0},
      {...fighter('aegis_pawn'), locked:true, level:2, xp:1},
      {...fighter('bolt_marksman'), col:1},
    ]
    await loadRun(pair)
    await act('fastFuse')
    assert.equal(await p.locator('.donorTarget').count(), 2)
    await act('cell:5')
    assert(await p.locator('body > output').isVisible())
    assert.equal(await p.locator('dialog[open],.cell.picked').count(), 0)
    await act('cell:3')
    assert.match(await p.innerText('.gain'), /Same-Class · 2× XP/)
    await act('cell:5')
    await act('promote:bastion_golem')
    assert((await snap()).fastFuse)
    assert.equal(await p.locator('.donorTarget').count(), 1)
    await act('cell:4')
    assert.match(await p.innerText('.gain'), /Cross-Imprint · 50%/)
    await act('cell:5')
    const carry = await snap()
    assert.equal(carry.army.length, 1)
    assert.equal(carry.army[0].xp, 4)
    assert.equal(carry.fastFuse, false)
    assert(await fast.isVisible() && await fast.isDisabled())
    pair.army.forEach(u => { u.locked = true })
    await loadRun(pair)
    assert(await fast.isVisible() && await fast.isDisabled())
    console.log(id, 'board fusion, locked donor rejection, promotion and auto-exit passed')
  }

  // Independent last-wave fixture. Combat, rewards, and the poster use the production client.
  const run = createState(614)
  run.meta.runs = 1
  run.wave = 20
  run.coreIds = ['consolation']
  run.pity = 2
  run.army = [{...fighter('bolt_marksman',2), level:10,xp:17, promotionId:'gale_volley',
    bonusHp:waveArmy(20).budget[0], bonusAtk:waveArmy(20).budget[0],locked:true,traits:{swift:2,lethal:1}}]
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
  const locales = 'en de zh-Hans zh-Hant ja ko fr es pt-BR it'.split(' ')
  const sizes = [[844,390],[932,430],[1280,800],[1366,1024]]
  for (const lang of locales) {
    for (const group of [sizes.slice(0,2),sizes.slice(2)]) {
      await Promise.all(group.flatMap(([w,h]) => [exercise(lang,w,h),exercise(lang,w,h,59)]))
    }
  }
  assert.equal(measurements.length,80)
  console.table(measurements.filter(m => m.lang === 'en'))
  assert.equal(shots.length,16)
  assert.equal(treasuries.length,80)
  console.log("Treasury layouts", treasuries.length, "max overflow px", Math.max(...treasuries))
  assert.deepEqual(errors,[])
  console.log('M9 passed', measurements.length, 'layouts and board fusions', shots.sort())
} finally {
  if (errors.length) console.error(JSON.stringify(errors))
  await browser?.close()
  server.httpServer.close()
}
