// Run from apps/hexvial with node tools/soak_crazygames.mjs.
// One page, ordinary random deals and real time. Only the portal SDK is mocked.
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {createHash} from 'node:crypto'
import {readFileSync, writeFileSync, renameSync} from 'node:fs'
import {setTimeout as delay} from 'node:timers/promises'
import {withBrowser, openGame} from './crazygames_browser.mjs'

const output = 'qa/crazygames-soak.json'
const digest = file => createHash('sha256').update(readFileSync(file)).digest('hex')
const head = () => execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim()
const build = JSON.parse(readFileSync('dist/crazygames-build-report.json'))
const bundle = 'dist/crazygames-qa/game.js'
const limits = {heapGrowthBytes:8*1024*1024, nodesGrowth:500, listenerGrowth:2,
  meanFrameMs:40, frameDriftMs:10, maxInputGapSeconds:30}
const report = {
  status:'running', head:head(), node:process.version, qaSha256:digest(bundle),
  zipSha256:digest(build.zip), sdk:'local v3 mock, native clock and RNG',
  viewport:[1280,720], limits, checkpoints:[], errors:[],
  cycles:0, restarts:0, ends:0, victories:0, items:0, vials:0, drink:0, force:0,
  maxInputGapSeconds:0
}
function save() {
  writeFileSync(output+'.tmp',JSON.stringify(report,null,2)+'\n')
  renameSync(output+'.tmp',output)
}
const seconds = ms => Math.round(ms)/1000

async function memory(cdp) {
  const {metrics} = await cdp.send('Performance.getMetrics')
  const {JSHeapUsedSize, Nodes, JSEventListeners} = Object.fromEntries(metrics.map(m=>[m.name,m.value]))
  for (const n of [JSHeapUsedSize,Nodes,JSEventListeners]) assert(Number.isSafeInteger(n) && n>0)
  return {JSHeapUsedSize, Nodes, JSEventListeners}
}

async function checkpoint(page,cdp,start,minute) {
  const sample = {minute,elapsedSeconds:seconds(performance.now()-start),
    cycles:report.cycles,restarts:report.restarts,items:report.items,vials:report.vials,
    phase:await page.locator('main').getAttribute('data-phase')}
  sample.raw = await memory(cdp)
  await cdp.send('HeapProfiler.collectGarbage')
  Object.assign(sample,await memory(cdp))
  // Use actual rAF timestamps, with no changes to the game's render loop.
  sample.frameMs = await page.evaluate(()=>new Promise(resolve=>{
    let start, count=0
    function frame(t) {
      start ??= t
      if (count++===90) resolve(Number(((t-start)/90).toFixed(3)))
      else requestAnimationFrame(frame)
    }
    requestAnimationFrame(frame)
  }))
  sample.errors = [...report.errors]
  report.checkpoints.push(sample)
  console.log(sample)
  save()
}

// Read only the stage, visible choices and turn counters from the SDK's last save.
// Wait for impact animations to release input even if the next phase is rendered.
async function observe(page) {
  return page.evaluate(()=>{
    const main=document.querySelector('main')
    const run=window.qa.profile?.run
    const enabled=k=>main.querySelector('[data-do="'+k+'"]:enabled')
    const spot=main.querySelector('.spot')?.dataset.do
    const item=Array.from(main.querySelectorAll('.tray button:enabled')).find(b=>
      ['#item0','#item2','#item3','#item8'].includes(b.querySelector('use')?.getAttribute('href')))
    return {phase:main.dataset.phase, result:main.matches('.victory'),
      ready:!!(enabled('drink') || enabled('force') || spot),
      impact:!!main.querySelector('.flight,.stamp'), spot, item:item?.dataset.do,
      use:!!enabled('use'), elixir:!!main.querySelector('.bottle.next.elixir'),
      turns:run?.turns, act:run?.act, round:run?.round, target:run?.target}
  })
}

async function play(browser,url) {
  report.browser=browser.version()
  const {page,errors,button}=await openGame(browser,url+'/crazygames-qa/',...report.viewport)
  report.errors=errors
  page.on('crash',()=>errors.push('crash'))
  page.on('framenavigated',f=>{if(f===page.mainFrame()) errors.push('unexpected reload')})
  const cdp=await page.context().newCDPSession(page)
  await cdp.send('Performance.enable')
  let lastInput=performance.now(), itemTried=false
  async function click(key) {
    // The game ignores clicks within 95 ms of the previous one.
    await delay(Math.max(0,120-(performance.now()-lastInput)))
    const target=key==='vial'?page.locator('.rack .vials .bottle').first():button(key)
    await target.click({timeout:4000})
    const now=performance.now()
    report.maxInputGapSeconds=Math.max(report.maxInputGapSeconds,seconds(now-lastInput))
    lastInput=now
  }
  await click('play')
  await click('sealPact')
  await page.locator('main.game[data-step="1"]').waitFor()
  report.started=new Date().toISOString()
  const start=performance.now()
  let heartbeat=60000
  for (const minute of [0,10,20,30]) {
    while (performance.now()-start < minute*60000) {
      assert.deepEqual(errors,[])
      const s=await observe(page)
      assert(performance.now()-lastInput<limits.maxInputGapSeconds*1000,'No progress: '+JSON.stringify(s))
      if (performance.now()-start>=heartbeat) {
        console.log('elapsed',seconds(performance.now()-start),'cycles',report.cycles,'restarts',report.restarts,'items',report.items)
        heartbeat+=60000
        save()
      }
      if (s.result && s.phase==='END') {
        await click('home')
        await page.locator('main.title').waitFor()
        report.ends++
        await page.keyboard.press('Escape')
        await page.locator('.panel').waitFor()
        await page.keyboard.press('Escape')
        await page.locator('.panel').waitFor({state:'hidden'})
        await click('play')
        const next=await observe(page)
        assert.deepEqual([next.phase,next.act,next.round,next.turns],['REVEAL_RACK',1,1,0])
        report.restarts++
      } else if (s.result && s.phase==='RELIC_PICK') {
        await click('pick'+report.victories%3)
        await click('claim')
        assert.equal((await observe(page)).act,s.act+1)
        report.victories++
      } else if (s.phase==='REVEAL_RACK' && !s.impact) {
        await click(s.spot || 'vial')
        assert.equal((await observe(page)).phase,'SHUFFLING')
        if (!s.spot) report.vials++
      } else if (s.phase==='PLAYER_TURN' && s.ready) {
        if (!itemTried && (s.spot==='item0' || (!s.spot && s.item))) {
          await click(s.spot || s.item)
          itemTried=true
          if ((await observe(page)).use) {
            await click('use')
            assert.equal(await button('use').count(),0)
            report.items++
          }
          continue
        }
        const key=s.spot || (s.elixir || report.cycles%5===2 ? 'drink':'force')
        assert(['drink','force'].includes(key))
        await click(key)
        const action=await observe(page)
        assert.deepEqual([action.phase,action.target],['RESOLVING',Number(key==='force')])
        await page.locator('main[data-phase="RESOLVING"]').waitFor({state:'hidden'})
        assert.equal((await observe(page)).turns,s.turns+1)
        report[key]++
        report.cycles++ // one confirmed player action through impact
        itemTried=false
      } else {
        await delay(90)
      }
    }
    await checkpoint(page,cdp,start,minute)
  }
  assert.deepEqual(await page.evaluate(()=>qa.ads),[])
  await page.close()
  assert.deepEqual(errors,[])
}

function verify() {
  const [first,...later]=report.checkpoints
  assert.deepEqual(report.checkpoints.map(s=>s.minute),[0,10,20,30])
  for (const [i,s] of report.checkpoints.entries()) {
    assert(s.elapsedSeconds>=s.minute*60 && s.elapsedSeconds<s.minute*60+5)
    assert(s.frameMs>0 && s.frameMs<limits.meanFrameMs && s.frameMs<=first.frameMs+limits.frameDriftMs)
    assert(s.Nodes<=first.Nodes+limits.nodesGrowth)
    assert(s.JSEventListeners<=first.JSEventListeners+limits.listenerGrowth)
    assert(s.JSHeapUsedSize<first.JSHeapUsedSize+limits.heapGrowthBytes)
    if (i) {
      const prev=report.checkpoints[i-1]
      for (const k of ['cycles','restarts','items','vials']) assert(s[k]>prev[k],k+' stalled')
    }
  }
  assert.equal(later.length,3)
  assert(report.maxInputGapSeconds<limits.maxInputGapSeconds)
  assert(report.restarts>=10 && report.drink>0 && report.force>0)
  assert.equal(report.ends,report.restarts)
  assert.equal(report.cycles,report.drink+report.force)
  assert.equal(head(),report.head)
  assert.equal(digest(bundle),report.qaSha256)
  assert.equal(digest(build.zip),report.zipSha256)
}

try {
  assert.equal(report.zipSha256,build.sha256)
  await withBrowser(play)
  verify()
  report.status='passed'
} catch (error) {
  report.status='failed'
  report.failure=String(error)
  throw error
} finally {
  report.finished=new Date().toISOString()
  save()
}
