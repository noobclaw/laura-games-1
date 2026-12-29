import fs from 'node:fs'
import assert from 'node:assert/strict'
import {setTimeout as wait} from 'node:timers/promises'
import {nextTurn,serve,launch,controls,qa,readSave,fingerprint,standalone} from './browser_233.mjs'
const server=await serve(),browser=await launch(),errors=[]
const report={...fingerprint(),starts:[],samples:[],errors,passed:false}
const record=()=>fs.writeFileSync(qa+(process.argv.includes('--short')?'short.json':'soak-verified.json'),JSON.stringify(report,null,2))
try{
  const page=await browser.newPage({viewport:{width:440,height:956},hasTouch:true})
  page.on('pageerror',e=>errors.push(e.message)).on('console',m=>{if(m.type()==='error') errors.push(m.text())})
  page.on('requestfailed',r=>errors.push(r.url())).on('response',r=>{if(r.status()>=400)errors.push(r.status())})
  await standalone(page)
  await page.goto(server.url)
  await page.waitForFunction(()=>window.ready)
  const {tap,wait:visible}=controls(page)
  const cdp=await page.context().newCDPSession(page)
  async function metrics(){
    await cdp.send('HeapProfiler.collectGarbage')
    const {usedSize}=await cdp.send('Runtime.getHeapUsage')
    return {...await cdp.send('Memory.getDOMCounters'),usedSize,entities:await page.locator('main *').count()}
  }
  const start=Date.now()
  async function sample(minute){
    await wait(Math.max(0,start+minute*60000-Date.now()))
    const frameMs=await page.evaluate(()=>new Promise(resolve=>{
      requestAnimationFrame(t=>{
        let n=0
        function frame(end){if(++n===90) resolve((end-t)/n);else requestAnimationFrame(frame)}
        requestAnimationFrame(frame)
      })
    }))
    const {best,gold,run}=await readSave(page)
    assert.equal(run,null)
    assert(Number.isSafeInteger(gold))
    const point={minute,elapsed:Date.now()-start,frameMs,best,gold,...await metrics()}
    console.log(point)
    report.samples.push(point)
    record()
  }
  await sample(0)
  await tap('settings');await tap('motion');await tap('close')
  for(let i=0;i<10;i++){
    const {gold}=await readSave(page)
    await tap('endless')
    for(let n=0;n<20;n++){
      await nextTurn(page)
      if(await page.locator('.victory').count()){
        if(await page.locator('[data-do="cash"]').count()) await tap('cash')
        break
      }
      await tap('force')
    }
    await visible('.victory [data-do="home"]')
    const {run}=await readSave(page)
    assert.equal(run.phase,'END')
    assert.equal((await readSave(page)).gold,gold+run.gold)
    await tap('home')
    await visible('.title')
    assert.equal((await readSave(page)).run,null)
    const result={round:i+1,gold:gold+run.gold,turns:run.turns,...await metrics()}
    report.starts.push(result)
    console.log(result)
    record()
  }
  if(!process.argv.includes('--short')){
    for(const m of [10,20,30]) await sample(m)
  }
  assert.equal(report.starts.length,10)
  const [first,last]=[report.starts[0],report.starts.at(-1)]
  assert.equal(last.entities,first.entities)
  assert(last.jsEventListeners<=first.jsEventListeners+2)
  assert(last.usedSize<first.usedSize*1.5)
  assert.deepEqual(errors,[])
  report.passed=true
}finally{record();await browser.close();server.close()}
