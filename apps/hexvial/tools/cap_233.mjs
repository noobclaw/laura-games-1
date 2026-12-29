// Earn the daily limit via normal controls, using SDK routes only. Never seed storage.
import fs from 'node:fs'
import assert from 'node:assert/strict'
import {serve,launch,qa,readSave,controls,playToResult,fingerprint,selector} from './browser_233.mjs'
import {intercept} from './mock_233.mjs'
const server=await serve(),browser=await launch()
const report={...fingerprint(),passed:false,counts:[],errors:[]}
const record=()=>fs.writeFileSync(qa+'cap.json',JSON.stringify(report,null,2))
const page=await browser.newPage({viewport:{width:440,height:956},hasTouch:true,isMobile:true})
page.setDefaultTimeout(15000)
page.on('pageerror',e=>report.errors.push(e.message))
page.on('console',m=>{if(m.type()==='error')report.errors.push(m.text())})
page.on('requestfailed',r=>report.errors.push(r.url()))
page.on('response',r=>{if(r.status()>=400) report.errors.push(r.status())})
try{
  await intercept(page,'cap')
  await page.clock.setFixedTime(new Date('2026-12-22T04:00:00Z'))
  await page.goto(server.url)
  const control=controls(page)
  const {tap,wait}=control
  async function grant(key){
    const count=report.counts.length+1
    await tap(key)
    await page.evaluate(()=>{window.MetaH5Ad.emit(4);window.MetaH5Ad.emit(4)})
    const {requestIds}=await readSave(page)
    assert.equal(requestIds.length,count)
    assert.equal(new Set(requestIds).size,count)
    report.counts.push(count)
    record()
  }
  await wait(selector('activity'))
  await tap('settings');await tap('motion');await tap('close')
  await tap('day');await tap('collect');await grant('double');await tap('close')
  await tap('relics');await tap('skin')
  for(let i=1;i<=8;i++) await grant('unlockSkin'+i)
  assert.deepEqual((await readSave(page)).skins,[0,1,2,3,4,5,6,7,8])
  await tap('close')
  for(let i=0;i<21;i++){
    await tap('daily');await tap('goDaily')
    if(i) await tap('replaceRun')
    await playToResult(page,control)
    assert.equal((await readSave(page)).run.phase,'RELIC_PICK')
    await grant('reroll')
    assert.equal((await readSave(page)).run.rerolled,true)
    await tap('claim')
    await wait('main.game')
    await tap('settings');await tap('home')
    await wait('.title')
    if(i===10) await page.reload()
  }
  const saved=await readSave(page)
  assert.equal(saved.requestIds.length,30)
  await page.reload()
  assert.deepEqual((await readSave(page)).requestIds,saved.requestIds)
  await tap('daily');await tap('goDaily');await tap('replaceRun')
  await playToResult(page,control)
  assert.equal((await readSave(page)).run.phase,'RELIC_PICK')
  assert.equal(await page.locator(selector('reroll')).count(),0)
  await page.screenshot({path:qa+'cap-limit.png'})
  await page.clock.setFixedTime(new Date('2026-12-22T16:00:00Z'))
  await page.reload()
  await tap('play')
  await wait(selector('reroll'))
  await tap('reroll');await page.evaluate(()=>window.MetaH5Ad.emit(4))
  const reset=await readSave(page)
  assert.equal(reset.requestIds.length,1)
  assert.equal(reset.adDay,'2026-12-23')
  assert.deepEqual(report.errors,[])
  report.passed=true
  console.log('PASS 30 unique grants, daily limit persisted and reset at UTC+8 midnight')
}catch(error){
  report.error=error.message
  await page.screenshot({path:qa+'cap-failure.png'})
  throw error
}finally{record();await browser.close();server.close()}
