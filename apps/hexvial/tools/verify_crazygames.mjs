import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {basename,resolve} from 'node:path'
import {writeFileSync,readdirSync,rmSync} from 'node:fs'
import {withBrowser,openGame,shots} from './crazygames_browser.mjs'

const expectedFiles=['index.html','game.js','style.css','art-boss0.webp',
  'art-boss1.webp','art-boss2.webp','art-boss3.webp','art-brass.webp',
  'art-hall.webp','art-portrait.webp','art-title.webp','art-vials.webp',
  'art-victory.webp'].sort()
function checkFiles(files){
  const nested=files.filter(file=>file.includes('/')).length
  assert.equal(nested,0)
  assert.deepEqual(files.sort(),expectedFiles)
  return {count:files.length,nested}
}
const layout={}
for(const target of ['basic','qa','full-qa']){
  const entries=readdirSync('dist/crazygames-'+target,{withFileTypes:true})
  assert.ok(entries.every(entry=>entry.isFile()),target)
  layout[target]=checkFiles(entries.map(entry=>entry.name))
}
layout.zip=checkFiles(execFileSync('unzip',['-Z1','dist/hexvial-crazygames-basic.zip'],{encoding:'utf8'}).trim().split('\n'))

// Include CSS backgrounds and later scenes, even when no <img> is currently visible.
async function checkImages(page,target){
  const files=expectedFiles.filter(f=>/\.(png|jpg|webp)$/.test(f))
  const broken=await page.evaluate(async files=>{
    const images=[...document.images,...files.map(src=>Object.assign(new Image(),{src}))]
    await Promise.allSettled(images.map(img=>img.decode()))
    return images.filter(img=>!(img.complete&&img.naturalWidth>0)).map(img=>img.src)
  },files)
  assert.deepEqual(broken,[])
  layout[target].images=files.length
  layout[target].brokenImages=broken.length
}

const report='qa/crazygames-verify-report.json'
rmSync(report,{force:true})
const results={layout,sdk:'mock v3',cases:[]}
async function check(g, stage, shot) {
  const {page,errors,basic}=g
  const status=await page.evaluate(basic=>{
    const bad=[]
    const visible=n=>n.getClientRects().length && getComputedStyle(n).visibility!=='hidden'
    const rect=n=>n.getBoundingClientRect()
    const body=document.body, doc=document.documentElement
    if(doc.lang!=='en'||/[\u4e00-\u9fff]/.test(body.innerText))bad.push('locale')
    if(doc.scrollWidth>innerWidth || doc.scrollHeight>innerHeight)bad.push('document overflow')
    const forbidden=['language','rate','privacy','online','invite','share','create','match','join']
    if(basic)forbidden.push('double','revive','reroll')
    if(document.querySelector('a[href],'+forbidden.map(k=>'[data-do="'+k+'"]').join(',')))bad.push('channel UI')
    if(basic && (body.innerText.includes('▷')||/watch video/i.test(body.innerText)||qa.ads.length))bad.push('ads')
    for(const n of document.querySelectorAll('main,.panel,button,.fit,.notice,.coach,.count,.legend,.rack,.tray,.health,.speech,.card strong,.card small,.farewell,.winhead,.moves,.decree,.meter')) {
      if(!visible(n))continue
      const r=rect(n), label=n.dataset.do||n.className||n.tagName
      if(r.left < -1 || r.right>innerWidth+1 || r.top < -1 || r.bottom>innerHeight+1)bad.push([label,'viewport',r.toJSON()])
      if(n.matches('.panel,.fit,.coach,.notice,.card strong,.winhead h1,.decree,nav button,.card small') &&
         (n.scrollWidth>n.clientWidth+1 || n.scrollHeight>n.clientHeight+1))bad.push([label,'clipping',n.innerText])
    }
    const controls=[...document.querySelectorAll(document.querySelector('.panel')?'.panel button,.meter':'main button:not(:disabled)')].filter(visible)
    for(const n of controls) {
      const r=rect(n)
      if(!n.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)))bad.push(['occluded',n.dataset.do||n.className])
    }
    return {bad,phase:document.querySelector('main').dataset.phase,dialog:document.querySelector('.panel h2')?.textContent}
  },basic)
  if(shot) await page.screenshot({path:shots+'/'+shot+'.png'})
  assert.deepEqual(errors,[])
  assert.deepEqual(status.bad,[],stage+' '+JSON.stringify(status.bad))
  g.steps.push({stage,phase:status.phase,dialog:status.dialog,shot})
}
async function muted(g,want) {
  await g.page.waitForFunction(m=>qa.audio && qa.audio.state===(m?'suspended':'running') &&
    qa.buses.length===2 && qa.buses.every(bus=>m?bus.gain.value===0:bus.gain.value>0),want)
}
async function exercise(browser,url,width,height,basic,index) {
  const size=width+'x'+height
  const g=await openGame(browser,url+(basic?'/crazygames-qa/?useLocalSdk=true&muteAudio=true':'/crazygames-full-qa/?useLocalSdk=true'),width,height,{muted:basic,seed:7})
  const {page,click,button,errors}=g
  Object.assign(g,{basic,steps:[]})
  const snap=(n,scene)=>basic?String(index+n).padStart(2,'0')+'-'+scene+'-'+size:undefined
  const spy=()=>page.evaluate(()=>({log:qa.log,ads:qa.ads,profile:qa.profile}))
  const lifecycle=async()=> (await spy()).log.filter(k=>k.startsWith('gameplay'))
  const wait=selector=>page.waitForSelector(selector)
  const until=fn=>page.waitForFunction(fn)
  const expectAd=async(type,callback)=>{
    await until(()=>qa.ad)
    assert.equal((await spy()).ads.at(-1),type)
    await page.evaluate(()=>qa.ad.adStarted())
    await muted(g,true)
    assert(await page.locator('.cg-paused').count())
    await page.evaluate(cb=>{const ad=qa.ad;qa.ad=null;ad[cb]();ad.adFinished()},callback)
    await muted(g,false)
    assert.equal(await page.locator('.cg-paused').count(),0)
  }
  console.log(basic?'Basic':'Full',size)
  try {
    assert.deepEqual(await page.evaluate(()=>[innerWidth,innerHeight]),[width,height])
    assert.equal(await page.evaluate(()=>document.dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,cancelable:true}))),false)
    assert.deepEqual((await spy()).log.slice(0,5),['init','loadingStart','data.getItem','data.setItem','loadingStop'])
    if(!basic||width===1280)await checkImages(page,basic?'qa':'full-qa')
    await check(g,'title',snap(0,'title'))
    for (const k of ['daily','relics','endless'])assert(await button(k).isVisible())
    await click('tutorial');await check(g,'help');await click('close')
    await click('relics');await click('skin');await check(g,'skins');await click('close')
    await click('daily');await check(g,'daily');await click('day');await click('collect')
    await check(g,'check-in')
    assert.equal((await spy()).profile.gold,5)
    if(!basic) {
      await click('double');await expectAd('rewarded','adError')
      assert.equal((await spy()).profile.gold,5)
      await wait('.feedback')
      await click('double');await expectAd('rewarded','adFinished')
      assert.equal((await spy()).profile.gold,10)
      assert(!await button('double').count())
    }
    await click('close')
    assert.deepEqual(await lifecycle(),[])
    await click('play');await check(g,'contract');await click('skipPact')
    assert.deepEqual(await lifecycle(),['gameplayStart'])
    await check(g,'reveal',snap(1,'duel'))
    await click('mixNow');await wait('[data-step="2"]')
    await check(g,'shuffled')
    await click('item0');await check(g,'lens');await click('use')
    await wait('.bottle.elixir.next')
    await check(g,'peek');await click('drink')
    await wait('[data-step="4"]');await click('item0');await click('use')
    await check(g,'catalyst');await click('force')
    await wait('.stamp.critical')
    assert.equal((await spy()).profile.run.p[1].hp,1)
    await click('settings',760);await wait('.panel')
    await check(g,'settings',snap(2,'settings'))
    assert.equal((await lifecycle()).at(-1),'gameplayStop')
    if(basic) {
      await muted(g,true)
      for(const k of ['music','sfx','music','sfx']) {await click(k);await muted(g,true)}
      const {profile}=await spy()
      assert.equal(profile.musicOff,false);assert.equal(profile.sfxOff,false)
      await page.evaluate(()=>qa.settings({muteAudio:false}))
      await muted(g,false)
    }
    await click('home');await wait('main.title')
    await check(g,'tavern')
    assert.deepEqual(await lifecycle(),['gameplayStart','gameplayStop'])
    await click('play')
    await wait('main.game')
    await page.evaluate(()=>window.dispatchEvent(new Event('blur')))
    await muted(g,true)
    assert.equal((await lifecycle()).at(-1),'gameplayStop')
    await page.evaluate(()=>window.dispatchEvent(new Event('focus')))
    await muted(g,false)
    await wait('[data-do="drink"]:enabled')
    await check(g,'resumed')
    await click('drink');await wait('[data-phase="REVEAL_RACK"] .rack')
    await click('skip');await wait('[data-do="force"]:enabled')
    await check(g,'next rack');await click('force')
    await wait('main.victory')
    await check(g,'act win',(basic?'win-':'full-win-')+size)
    assert.equal((await lifecycle()).at(-1),'gameplayStop')
    assert.equal((await spy()).log.filter(k=>k==='happytime').length,1)
    await click('claim')
    if(!basic)await expectAd('midgame','adFinished')
    await wait('main.game')
    assert.equal((await spy()).profile.run.act,2)
    await check(g,'next act')
    const {log,ads}=await spy()
    assert.deepEqual(ads,basic?[]:['rewarded','rewarded','midgame'])
    assert.equal(log.filter(k=>k==='loadingStop').length,1)
    assert.deepEqual(await lifecycle(),['gameplayStart','gameplayStop','gameplayStart','gameplayStop','gameplayStart','gameplayStop','gameplayStart'])
    assert.deepEqual(errors,[])
    results.cases.push({size,basic,steps:g.steps,log,ads,errors,overflow:0,clipping:0,contextmenuPrevented:true,audioChecked:true})
  } catch(error) {
    console.error(size,g.steps.at(-1),errors,await page.evaluate(()=>[document.body.innerText,qa.log,qa.audio?.state,qa.buses?.map(b=>b.gain.value)]))
    await page.screenshot({path:'dist/debug-'+size+'.png'})
    throw error
  } finally {await page.close()}
}

await withBrowser(async(browser,url,tmp)=>{
  results.browser=browser.version()
  execFileSync('unzip',['-q','dist/hexvial-crazygames-basic.zip','-d',resolve(tmp,'release')])
  const blocked=await openGame(browser,url+'/'+basename(tmp)+'/release/',1280,720,{blocked:true})
  assert.equal(await blocked.page.locator('body').innerText(),'Available only on CrazyGames')
  assert.deepEqual(await blocked.page.evaluate(()=>qa.log),[])
  assert.deepEqual(blocked.errors,[])
  await blocked.page.screenshot({path:shots+'/00-sitelock-blocked.png'})
  await blocked.page.close()
  results.release={blocked:true,initCalls:0,errors:blocked.errors}
  const positive=await openGame(browser,'https://games.crazygames.com/index.html',800,450,{localOrigin:resolve(tmp,'release')})
  assert.deepEqual(await positive.page.evaluate(()=>qa.log.slice(0,2)),['init','loadingStart'])
  await checkImages(positive.page,'zip')
  assert.deepEqual(positive.errors,[])
  await positive.page.close()
  results.release.allowedHost='games.crazygames.com (local archive via routing)'
  results.timing=[]
  for (const hz of [60,144]) {
    const {page,errors}=await openGame(browser,url+'/crazygames-qa/?muteAudio=true',800,450,{hz,muted:false})
    const timing=await page.evaluate(rate=>{
      const press=key=>document.querySelector('[data-do="'+key+'"]').click()
      function advance(ms) {
        for(let i=0;i<Math.ceil(ms*rate/1000);i++)qa.nextFrame()
      }
      function measure(phase){
        const start=performance.now()
        for(let i=0;i<rate*2 && qa.profile.run.phase===phase;i++)qa.nextFrame()
        return Math.round(performance.now()-start)
      }
      advance(100)
      press('play');advance(150);press('skipPact');advance(150);press('mixNow')
      Object.defineProperty(document,'hidden',{configurable:true,value:true})
      document.dispatchEvent(new Event('visibilitychange'))
      advance(1200)
      const hiddenPhase=qa.profile.run.phase
      delete document.hidden
      document.dispatchEvent(new Event('visibilitychange'))
      const shuffle=measure('SHUFFLING')
      press('item0');advance(150);press('use');advance(150);press('drink')
      const resolve=measure('RESOLVING')
      return {hz:rate,shuffle,resolve,hiddenPhase,phase:qa.profile.run.phase,turns:qa.profile.run.turns}
    },hz)
    assert.equal(timing.hiddenPhase,'SHUFFLING')
    assert.equal(timing.phase,'PLAYER_TURN')
    assert.equal(timing.turns,1)
    assert(Math.abs(timing.shuffle-560)<=17 && Math.abs(timing.resolve-720)<=17,JSON.stringify(timing))
    await page.waitForFunction(()=>qa.audio?.state==='suspended',null,{polling:40})
    assert.deepEqual(errors,[])
    await page.close()
    results.timing.push(timing)
  }
  console.log('Synthetic frame intervals',results.timing)
  for(const args of [[1280,720,true,1],[800,450,true,4],[390,844,true,7],[800,450,false,0]])await exercise(browser,url,...args)
})
writeFileSync(report,JSON.stringify(results,null,2)+'\n')
console.log('PASS',report)
