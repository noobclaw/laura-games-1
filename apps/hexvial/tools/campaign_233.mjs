// Reproducible four-act UI replay of the Dec 27 challenge. The built-in AI
// reads public vial counts and known clues. Only Playwright taps advance play.
import fs from 'node:fs'
import assert from 'node:assert/strict'
import {choose} from '../src/core/ai.js'
import {launch,serve,qa,readSave,controls,nextTurn,fingerprint,selector} from './browser_233.mjs'
import {intercept} from './mock_233.mjs'
const server=await serve(),browser=await launch()
const page=await browser.newPage({viewport:{width:440,height:956},isMobile:true,hasTouch:true})
const report={...fingerprint(),passed:false,acts:[],picks:[],items:0,errors:[]}
page.on('pageerror',e=>report.errors.push(e.message))
page.on('console',m=>{if(m.type()==='error')report.errors.push(m.text())})
page.on('requestfailed',r=>report.errors.push(r.url()))
page.on('response',r=>{if(r.status()>=400)report.errors.push(r.status())})
page.setDefaultTimeout(15000)
const {tap,wait}=controls(page)
const record=()=>fs.writeFileSync(qa+'campaign.json',JSON.stringify(report,null,2))
try{
  await intercept(page,'outside')
  await page.clock.setFixedTime(new Date('2026-12-27T12:00:00+08:00'))
  await page.goto(server.url)
  await tap('daily')
  await tap('goDaily')
  for(let i=0;i<200;i++){
    await nextTurn(page)
    const {run}=await readSave(page)
    if(run.phase==='END') break
    if(run.phase==='RELIC_PICK'){
      assert.equal(run.wins,run.act)
      assert.equal(await page.locator(selector('reroll')).count(),0)
      report.picks.push(run.offers[0])
      await tap('claim')
      continue
    }
    assert.equal(run.phase,'PLAYER_TURN')
    if(!report.acts.includes(run.act)){
      report.acts.push(run.act)
      assert.equal(await page.locator('main').getAttribute('data-act'),String(run.act))
      await page.screenshot({path:qa+'act-'+run.act+'.png'})
      record()
    }
    const action=choose(run)
    if(action.type==='USE'){
      await tap('item'+action.slot)
      if(action.take!==undefined) await tap('take'+action.take)
      else await tap('use')
      report.items++
    }else await tap(action.type.toLowerCase())
  }
  const profile=await readSave(page)
  const {act,wins,turns,winner,phase}=profile.run
  report.result={act,wins,turns,winner,phase,gold:profile.gold}
  assert.deepEqual(report.result,{act:4,wins:4,turns:34,winner:0,phase:'END',gold:115})
  assert.deepEqual(report.acts,[1,2,3,4])
  assert.deepEqual(report.picks,['charm','coin','clock'])
  assert.equal(report.items,21)
  assert.equal(profile.unlocked,1)
  assert.equal(profile.streak,1)
  await wait('.ending')
  for(const [width,height] of [[440,956],[844,390]]){
    await page.setViewportSize({width,height})
    await page.waitForFunction(wide=>document.body.classList.contains('wide')===wide,width>height)
    await page.screenshot({path:qa+'ending-'+width+'.png'})
    for(const k of ['rank','share','home']){
      const visible=await page.locator(selector(k)).evaluate(el=>{
        const r=el.getBoundingClientRect()
        return r.top>=0 && r.bottom<=innerHeight && el.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))
      })
      assert(visible,k)
    }
  }
  assert.deepEqual(await page.evaluate(()=>window.calls.filter(x=>['submit','login'].includes(x[0]))),[])
  await tap('home')
  await page.reload()
  assert.equal((await readSave(page)).best,4)
  assert.equal((await readSave(page)).run,null)
  assert.deepEqual(report.errors,[])
  report.passed=true
  console.log(report)
}catch(error){
  await page.screenshot({path:qa+'campaign-failure.png'})
  report.error=error.message
  throw error
}finally{record();await browser.close();server.close()}
