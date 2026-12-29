import {createRequire} from 'node:module'
import {homedir} from 'node:os'
import {fileURLToPath} from 'node:url'
import fs from 'node:fs'
import {createServer} from 'node:http'
import {extname} from 'node:path'
import {createHash} from 'node:crypto'
import {execFileSync} from 'node:child_process'
import assert from 'node:assert/strict'

process.chdir(fileURLToPath(new URL('../',import.meta.url)))
const require=createRequire(import.meta.url)
const dep=name=>require(require.resolve(name,{paths:[process.cwd(),homedir()+'/.cache/codex-runtimes/codex-primary-runtime/dependencies/node']}))
export const {chromium}=dep('playwright'),sharp=dep('sharp')
export const qa='qa/p233/',root='dist/p233-staging/',zip='dist/g15-hexvial-233.zip'
export const ds='https://wstatic-01-ali.233leyuan.com/common/skills/233-ds/sdk.js',ad='https://cdn.233xyx.com/h5ad/metah5ad_v1.min.js'
export const selector=k=>'[data-do="'+k+'"]'
export const readSave=page=>page.evaluate(()=>JSON.parse(localStorage.getItem('hexvial.233.ad.v1')))
export const launch=()=>chromium.launch(fs.existsSync('/Applications/Google Chrome.app')?{channel:'chrome'}:{})
export function fingerprint(){
  return {sha256:createHash('sha256').update(fs.readFileSync(zip)).digest('hex'),head:execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim(),date:new Date().toISOString()}
}
export async function serve(){
  fs.mkdirSync(qa,{recursive:true})
  const files=new Map()
  for(const path of execFileSync('unzip',['-Z1',zip],{encoding:'utf8'}).trim().split('\n')){
    const data=fs.readFileSync(root+path)
    assert(data.equals(execFileSync('unzip',['-p',zip,path])))
    files.set('/'+path,data)
  }
  const server=createServer((req,res)=>{
    const path=req.url==='/'?'/index.html':req.url
    if(!files.has(path)){res.writeHead(404).end();return}
    res.setHeader('Content-Type',({'.js':'text/javascript','.html':'text/html','.css':'text/css','.webp':'image/webp'})[extname(path)])
    res.end(files.get(path))
  })
  await new Promise(r=>server.listen(0,'127.0.0.1',r))
  return {url:'http://127.0.0.1:'+server.address().port+'/index.html',close:()=>server.close()}
}
export function controls(page,touch=true){
  const wait=async s=>page.locator(s).first().waitFor({state:'visible'})
  let last=0
  async function tap(k,scope=''){
    const loc=page.locator(scope+selector(k))
    await loc.waitFor({state:'visible'})
    // Respect the game's 95 ms bounce guard between distinct inputs.
    if(Date.now()-last<120) await page.waitForTimeout(120+last-Date.now())
    if(touch) await loc.tap()
    else await loc.click()
    last=Date.now()
  }
  const step=n=>wait('main[data-step="'+n+'"] .spot')
  async function lesson(){
    await tap('play')
    await tap('seal2')
    assert.equal(await page.locator(selector('seal2')).getAttribute('aria-pressed'),'true')
    await tap('sealPact')
    await step(1)
    assert.equal((await readSave(page)).signed,true)
    await tap('mixNow')
    await step(2)
    for(const [i,action] of [[3,'drink'],[5,'force']]){
      await tap('item0')
      await wait('[data-do="use"].spot')
      await tap('use')
      await step(i)
      await tap(action)
      if(i===3) await step(4)
    }
    await page.waitForFunction(()=>JSON.parse(localStorage.getItem('hexvial.233.ad.v1')).done)
    const {run}=await readSave(page)
    assert.deepEqual(run.history,['ELIXIR','HEX'])
    assert.equal(run.p[1].hp,1)
    assert.equal(run.turns,2)
  }
  return {tap,step,wait,lesson}
}
export async function standalone(page){
  for(const path of [ds,ad]) await page.route(path,r=>r.fulfill({contentType:'application/javascript',body:''}))
}
// Play from visible items and tally. Never read unrevealed vial order.
export async function playToResult(page,{tap,wait},limit=100){
  for(let i=0;i<limit;i++){
    await nextTurn(page)
    if(await page.locator('.victory').count()) return
    const items=await page.locator('.tray button .fit').allTextContents()
    const known=await page.locator('.vials .bottle:first-child').getAttribute('class')
    const [hex,elixir]=(await page.locator('.count').innerText()).match(/\d+/g).slice(-2).map(Number)
    const [hp,max]=await page.locator('.health .hp').evaluate(p=>[p.querySelectorAll('svg:not(.gone)').length,p.querySelectorAll('svg').length])
    const force=known.includes('hex') || (!known.includes('elixir') && hex>=elixir)
    const choices=[hp<max?'蜂蜜露':'','护符','寒冰锁链',!known.includes('hex') && !known.includes('elixir') && hex && elixir?'验真镜':'',force?'浓缩剂':'']
    let used=false
    for(const name of choices){
      const slot=items.indexOf(name)
      if(slot<0) continue
      await tap('item'+slot)
      if(await page.locator('[data-do="use"]:enabled').count()){
        await tap('use')
        used=true
        break
      }
      continue
    }
    if(!used) await tap(force?'force':'drink')
  }
  throw Error('Duel did not finish')
}

export async function nextTurn(page){
  // Repeated AI turns can legitimately span multiple racks. Fail on stalled progress.
  const deadline=Date.now()+90000
  const playable='.victory,[data-do="drink"]:enabled'
  while(Date.now()<deadline){
    const signature=await page.evaluate(selector=>{
      if(document.querySelector(selector)) return null
      const board=document.querySelector('main')
      return board.dataset.phase+'|'+board.textContent
    },playable)
    if(signature===null) return
    await page.waitForFunction(({playable,signature})=>{
      const board=document.querySelector('main')
      return document.querySelector(playable)!==null || board.dataset.phase+'|'+board.textContent!==signature
    },{playable,signature},{timeout:12000})
  }
  throw Error('Turn exceeded 90 seconds')
}
