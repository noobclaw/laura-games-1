import assert from 'node:assert/strict'
import {spawnSync} from 'node:child_process'
import {mkdirSync,rmSync,statSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
import {json,zip,sdkUrl} from './playgama_common.mjs'
import {openGame,withGame,sha256,sdkPath} from './playgama_browser.mjs'

const qaDir=process.env.PLAYGAMA_QA_DIR || 'qa'
const shots=qaDir+'/playgama-shots'
const report=qaDir+'/playgama-verify-report.json'
const negative=process.argv.includes('--negative-control')
if(process.argv.includes('--require-real-sdk') && !sdkPath)
  throw Error('--require-real-sdk requires PLAYGAMA_BRIDGE_JS')
if(sdkPath) assert(statSync(sdkPath).isFile(),'PLAYGAMA_BRIDGE_JS must point to a file')
const results={zip,sha256:sha256(zip),cases:[]}
mkdirSync(shots,{recursive:true})

async function check(g,scene,shot) {
  const {page,errors}=g
  const status=await page.evaluate(async unsupported=>{
    await Promise.all([...document.images].map(i=>i.decode()))
    const issues=[],doc=document.documentElement,main=document.querySelector('main')
    const panel=document.querySelector('.panel')
    const forbidden=['online','rate','privacy','share','send','invite','match','create','room','join','solo','emotes']
    if(unsupported) forbidden.push('double','reroll','revive')
    if(document.querySelector('a[href],input,textarea,'+forbidden.map(k=>'[data-do="'+k+'"]').join(',')))
      issues.push('forbidden control')
    if(unsupported && document.body.innerText.includes('▷'))issues.push('reward icon')
    if(doc.scrollWidth>innerWidth || doc.scrollHeight>innerHeight)issues.push('document overflow')
    if([...document.images].some(i=>!i.complete||!i.naturalWidth))issues.push('broken image')
    let controls=0,elements=0
    for(const n of document.querySelectorAll('main,main *,#overlay *, .feedback')) {
      if(n instanceof SVGElement || !n.getClientRects().length)continue
      const style=getComputedStyle(n)
      if(style.visibility==='hidden' || style.clipPath==='inset(50%)')continue
      const r=n.getBoundingClientRect(),label=n.dataset.do||n.className||n.tagName
      elements++
      if(r.left < -1 || r.top < -1 || r.right>innerWidth+1 || r.bottom>innerHeight+1)
        issues.push([label,'viewport',r.toJSON()])
      if(n.matches('.panel,.fit,.coach,.notice,.speech,.info b,.winhead h1,.card strong,.card small,.decree,.legend,.cheat,nav button,.panel button,.panel p,.skipTut,.farewell p,.count,.act-rule,.feedback,.signet,.badge,.catalog div,.slot .fit') &&
          (n.scrollWidth>n.clientWidth+1 || n.scrollHeight>n.clientHeight+1))
        issues.push([label,'clipping',n.innerText,n.scrollWidth,n.clientWidth,n.scrollHeight,n.clientHeight])
      if(n.matches('button:enabled,.meter,.rack') && (!panel||panel.contains(n)) &&
         (!n.matches('.rack') || main.dataset.phase==='REVEAL_RACK')) {
        controls++
        const top=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)
        if(!n.contains(top))issues.push([label,'occluded',top?.className])
      }
    }
    return {issues,controls,elements,phase:main.dataset.phase,dialog:panel?.querySelector('h2')?.textContent,lang:doc.lang}
  },!g.real&&!g.rewarded)
  if(shot)await page.screenshot({path:shots+'/'+shot+'.png'})
  assert.deepEqual(errors,[])
  assert.deepEqual(status.issues,[],g.size+' '+scene+' '+JSON.stringify(status.issues))
  const host=g.real ? undefined : await page.evaluate(()=>{
    const profile=JSON.parse(qa.initial['hexvial.v1'] || 'null')
    return {gold:profile?.gold,act:profile?.run?.act,turns:profile?.run?.turns,
      audio:qa.audio?.state,gains:qa.buses.map(bus=>bus.gain.value),
      paused:document.body.classList.contains('pg-paused')}
  })
  g.steps.push({scene,...status,host,shot})
}

async function verifyBoot(g,language) {
  const log=await g.log()
  assert.deepEqual(log.filter(([k])=>['initialize','progress','get','game_ready'].includes(k)),[
    ['initialize','javascript','1.1.1'],['progress',50],['get',['hexvial.v1','hexvial.v1.language'],false],
    ['progress',100],['game_ready']])
  assert.equal(await g.page.getAttribute('html','lang'),language,'unexpected boot locale')
  return log
}
async function mute(g,muted,paused) {
  await g.page.waitForFunction(([m,p])=>document.body.classList.contains('pg-paused')===p &&
    qa.audio?.state===(m?'suspended':'running') && qa.buses.length===2 &&
    qa.buses.every(bus=>m?bus.gain.value===0:bus.gain.value>0),[muted,paused])
}
async function interstitials(g) {
  return (await g.log()).filter(([k])=>k==='showInterstitial').map(([,id])=>id)
}
async function openBreak(g,action,placement,scene) {
  const {page,click,emit,profile}=g
  const prior=await interstitials(g)
  const before=profile().run
  const phase=await page.getAttribute('main','data-phase')
  if(action) {
    await click(action)
    // A broken skip must not pass just because the reveal timer eventually fires.
    assert.deepEqual(await interstitials(g),[...prior,placement])
  } else {
    await page.waitForFunction(n=>qa.log.filter(([k])=>k==='showInterstitial').length>n,prior.length)
  }
  if(action==='skip' || !action) {
    // A second tap while loading and an expired countdown must both stay locked.
    await click('skip')
    if(!action) await page.waitForTimeout(250)
  }
  assert.deepEqual(await interstitials(g),[...prior,placement])
  await emit('interstitial','opened');await mute(g,true,true)
  assert.equal(await page.getAttribute('main','data-phase'),phase)
  const current=profile().run
  for(const key of ['mode','act','round','phase','turns','seed']) assert.equal(current[key],before[key],key)
  await check(g,scene+' opened')
}
async function closeBreak(g) {
  await g.emit('interstitial','closed')
  await mute(g,false,false)
}
async function finish(g,name,extra={}) {
  const log=g.real?undefined:await g.log()
  if(log) {
    assert.equal(log.filter(([k])=>k==='game_ready').length,1)
    if(!g.rewarded) assert(!log.some(([k])=>k==='showRewarded'))
  }
  await g.page.close()
  assert.deepEqual(g.errors,[])
  const result={name,size:g.size,touch:g.touch,steps:g.steps,errors:g.errors,log,...extra}
  results.cases.push(result)
  console.log('PASS',name,g.size,g.steps.length,'checks')
}
async function realSdk(env) {
  const g=await openGame(env,1280,720,{real:true})
  const {page,click,wait}=g
  const sdk=await page.evaluate(()=>({version:bridge.version,initialized:bridge.isInitialized,
    interstitialSupported:bridge.advertisement.isInterstitialSupported,
    minimumDelayBetweenInterstitial:bridge.advertisement.minimumDelayBetweenInterstitial,
    platform:bridge.platform.id,overlay:window.overlayEvents,hasTestHost:!!window.qa}))
  assert.equal(sdk.version,'2.5.3')
  assert.equal(sdk.minimumDelayBetweenInterstitial,60)
  assert(sdk.initialized && !sdk.hasTestHost)
  assert.deepEqual(sdk.overlay,['shown','removed'])
  assert.deepEqual(g.config,[200])
  assert.deepEqual(g.requests,[sdkUrl])
  await check(g,'title')
  await click('play');await wait('main.contract');await check(g,'pact')
  await click('skipPact');await wait('[data-do=mixNow]');await check(g,'lesson 1')
  await click('mixNow');await wait('[data-step="2"]')
  await check(g,'lesson 2','10-real-sdk-duel-1280x720')
  await click('item0');await click('use');await wait('[data-step="3"] .bottle.elixir.next')
  await click('drink');await wait('[data-step="4"]')
  await click('skipTut');await click('settings');await click('home')
  await wait('main.title')
  assert.equal((await g.button('play').innerText()).trim(),'RESUME')
  await check(g,'mid-run home')
  await click('play');await wait('[data-do=drink]:enabled')
  await check(g,'resumed duel')
  await finish(g,'real SDK',{sdk,config:g.config,sdkSHA256:sha256(sdkPath)})
}
async function languages(env) {
  const g=await openGame(env,1280,720,{language:'ja'})
  const {click,button,page}=g
  await verifyBoot(g,'ja')
  assert.equal((await button('play').innerText()).trim(),'プレイ')
  await check(g,'Japanese','09-ja-title-1280x720')
  const locales=['en','zh-Hans','zh-Hant','ja','ko','de','fr','es','pt-BR','it']
  for(const i of [0,3,4,5,6,7,8,9,2,1]) {
    await click('settings');await check(g,'settings')
    await click('language');await check(g,'language')
    assert.equal(await page.locator('.grid button').count(),10)
    if(i===1)assert.equal(await button('lang1').innerText(),'简体中文')
    await click('lang'+i)
    assert.equal(await page.getAttribute('html','lang'),locales[i])
    await check(g,'manual '+locales[i])
    if(i===2) {
      await click('tutorial');await click('replayTut')
      assert.match(await page.innerText('.badge'),/第 1\/4 幕/)
      await click('skipTut')
    }
  }
  assert.equal(g.storage['hexvial.v1.language'],'zh-Hans')
  await g.boot(true)
  await verifyBoot(g,'zh-Hans')
  assert.equal((await button('play').innerText()).trim(),'开始游戏')
  await check(g,'persisted after reload')
  await click('play');await click('skipPact')
  assert.match(await page.innerText('.badge'),/第 1\/4 幕/)
  await check(g,'Chinese act')
  await finish(g,'languages')
}
async function menus(g,desktop) {
  const {click,emit,page,button,profile}=g
  await click('tutorial');await check(g,'help');await click('close')
  await click('settings');await check(g,'settings',desktop?'03-settings-'+g.size:null)
  if(desktop) {
    const meter=page.locator('.meter[data-meter=music]')
    const initial=Number(await meter.getAttribute('aria-valuenow'))
    for(const [key,delta] of [['ArrowDown',-5],['ArrowUp',0],['ArrowLeft',-5],['ArrowRight',0]]) {
      await page.evaluate(()=>{
        window.keyPrevented=new Promise(done=>window.addEventListener('keydown',e=>done(e.defaultPrevented),{once:true}))
      })
      await meter.press(key)
      assert.equal(await page.evaluate(()=>window.keyPrevented),true,key)
      assert.equal(Number(await meter.getAttribute('aria-valuenow')),initial+delta)
    }
    await check(g,'volume arrows')
  }
  await mute(g,true,false)
  for(const key of ['music','sfx','music','sfx']) {await click(key);await mute(g,true,false)}
  await emit('audio',true);await mute(g,false,false)
  await emit('pause',true);await mute(g,true,true)
  await click('close');assert.equal(await page.locator('.panel').count(),1)
  await check(g,'paused settings')
  await emit('pause',false);await mute(g,false,false)
  await click('language');await check(g,'language');await click('close')
  await click('relics');await check(g,'catalog')
  for(let i=1;i<=3;i++) {
    await click('catalog'+i)
    await check(g,'catalog page '+(i+1))
  }
  await click('skin');await check(g,'skins')
  if(g.rewarded) {
    await click('skin1')
    assert.deepEqual((await g.log()).at(-1),['showRewarded','unlock_skin'])
    for(const state of ['opened','rewarded','closed'])await emit('rewarded',state)
    await page.waitForSelector('[data-do=skin1].on')
    assert.equal(profile().skin,1)
    await click('skin0')
  }
  await click('close');await click('daily');await check(g,'daily')
  await click('day');await check(g,'check-in')
  await click('collect');await check(g,'collected')
  assert.equal(profile().gold,5)
  if(g.rewarded) {
    for(const end of ['closed','failed','rewarded']) {
      await click('double')
      assert.deepEqual((await g.log()).at(-1),['showRewarded','double_checkin'])
      if(end!=='failed') {
        await emit('rewarded','opened');await mute(g,true,true)
        await check(g,'reward opened')
      }
      if(end==='rewarded') {
        await emit('rewarded','rewarded')
        assert.equal(profile().gold,5)
      }
      await emit('rewarded',end==='failed'?'failed':'closed')
      await mute(g,false,false)
      if(end!=='rewarded')await page.waitForSelector('.feedback')
      else await button('double').waitFor({state:'detached'})
      assert.equal(profile().gold,end==='rewarded'?10:5)
      await check(g,'reward '+end)
    }
  }
  assert.equal(await button('double').count(),0)
  await click('close')
}

async function story(env,width,height,touch,rewarded=true) {
  const g=await openGame(env,width,height,{touch,language:'ru',rewarded,audio:false})
  const {click,button,wait,emit,page,size,profile}=g
  const desktop=width===1280 && rewarded
  const shot=prefix=>rewarded && prefix ? prefix+'-'+size : undefined
  const boot=await verifyBoot(g,'en')
  assert.equal((await button('play').innerText()).trim(),'PLAY')
  assert.equal(await page.evaluate(()=>document.dispatchEvent(new Event('contextmenu',{cancelable:true}))),false)
  await check(g,'title',shot(desktop?'01-title':width===390?'06-title':null))
  await menus(g,desktop)
  await click('play');await check(g,'pact')
  await click('skipPact');await wait('[data-step="1"]')
  await check(g,'lesson 1')
  await click('mixNow');await wait('[data-step="2"]')
  await check(g,'lesson 2')
  await click('item0');await check(g,'lens');await click('use')
  await wait('[data-step="3"] .bottle.elixir.next')
  await check(g,'lesson 3');await click('drink')
  await wait('[data-step="4"]');await check(g,'lesson 4')
  await click('item0');await check(g,'catalyst');await click('use')
  await wait('[data-step="5"]');await check(g,'lesson 5')
  await click('force');await wait('.stamp.critical')
  await wait('[data-do=drink]:enabled')
  await check(g,'player turn')
  await click('drink');await wait('main[data-phase=REVEAL_RACK]:not(:has(.stamp))')
  await check(g,'duel',shot(({1280:'02-duel',1024:'05-duel',390:'07-duel',844:'08-duel'})[width]))
  assert.equal(profile().run.round,2)
  assert.deepEqual(await interstitials(g),[],'no break on rack 1 or during the tutorial')
  const auto=width===1024
  await openBreak(g,auto?null:'skip','round_transition',auto?'rack 2 timer':'rack 2 skip')
  const rackLog=await g.log()
  if(rewarded) {
    await closeBreak(g)
  } else {
    // Reload before the close callback, while the saved phase is still REVEAL_RACK.
    const reveal=profile().run
    await g.boot(true);await verifyBoot(g,'en')
    await emit('audio',true)
    await click('play');await wait('main[data-phase=REVEAL_RACK]')
    assert.deepEqual(profile().run,reveal)
    await check(g,'same reveal after reload')
    await click('skip')
    assert.equal(await page.getAttribute('main','data-phase'),'SHUFFLING')
  }
  await wait('main[data-phase=SHUFFLING]')
  await mute(g,false,false)
  assert.deepEqual(await interstitials(g),rewarded?['round_transition']:[])
  await wait('[data-do=force]:enabled')
  await check(g,'second rack');await click('force');await wait('main.victory')
  assert.equal(profile().run.phase,'RELIC_PICK')
  if(desktop)await page.waitForTimeout(900)
  await check(g,'win',desktop?'04-win-'+size:null)
  assert.equal(await button('reroll').count(),Number(rewarded))
  if(rewarded) {
    await click('reroll')
    assert.deepEqual((await g.log()).at(-1),['showRewarded','reroll'])
    await emit('rewarded','failed')
    assert(!profile().run.rerolled)
  }
  await openBreak(g,'claim','act_transition','claim')
  await closeBreak(g)
  await wait('main.game[data-act="2"]')
  assert.equal(profile().run.act,2)
  await check(g,'act 2')
  const events=(await g.log()).filter(([k])=>/^(game_|gameplay_|level_|showInterstitial)/.test(k))
  assert.deepEqual(events,[['game_ready'],['level_started',{world:'story',level:'1'}],['gameplay_started'],
    ...(rewarded?[['showInterstitial','round_transition'],['gameplay_stopped'],['gameplay_started']]:[]),
    ['level_completed',{world:'story',level:'1'}],['gameplay_stopped'],['showInterstitial','act_transition'],
    ['level_started',{world:'story',level:'2'}],['gameplay_started']])
  await click('skip');await wait('[data-do=drink]:enabled')
  assert.deepEqual(await interstitials(g),rewarded?['round_transition','act_transition']:['act_transition'])
  await check(g,'act 2 turn')
  await click('actRule');await check(g,'act rule')
  const before=profile().run
  const beforeReload=await g.log()
  assert.equal(beforeReload.filter(([k])=>k==='game_ready').length,1)
  await g.boot(true);await verifyBoot(g,'en')
  assert.equal((await button('play').innerText()).trim(),'RESUME')
  await check(g,'resume title')
  await click('play');await wait('main.game[data-act="2"]')
  assert.deepEqual(profile().run,before)
  await check(g,'resumed')
  await click('drink')
  await wait('main[data-phase=RESOLVING]')
  await emit('pause',true);await mute(g,true,true)
  await page.waitForTimeout(800)
  assert.equal(profile().run.turns,before.turns)
  await emit('pause',false);await mute(g,true,false)
  await wait('[data-do=drink]:enabled')
  assert.equal(profile().run.turns,before.turns+1)
  await check(g,'one turn')
  await emit('audio',true);await mute(g,false,false)
  const saved=profile().run
  await click('settings');await check(g,'in-game settings')
  assert.deepEqual(await interstitials(g),[])
  await openBreak(g,'home','run_end','mid-run home')
  await closeBreak(g);await wait('main.title')
  assert.equal((await button('play').innerText()).trim(),'RESUME')
  assert.deepEqual(profile().run,saved)
  await check(g,'mid-run resume available')
  await click('play');await wait('main.game[data-act="2"]')
  assert.deepEqual(profile().run,saved)
  await click('settings')
  await click('home')
  assert.deepEqual(await interstitials(g),['run_end','run_end'])
  await emit('interstitial','loading');await emit('interstitial','failed')
  await page.locator('main.title').waitFor({timeout:1500})
  await mute(g,false,false)
  assert.deepEqual(profile().run,saved)
  await check(g,'throttled home')
  await click('daily');await click('goDaily');await check(g,'replace run')
  await openBreak(g,'replaceRun','run_end','confirm replacement')
  assert.deepEqual(profile().run,saved)
  await closeBreak(g);await wait('main[data-phase=REVEAL_RACK]')
  assert.equal(profile().run.mode,'daily')
  assert.equal(profile().run.turns,0)
  await check(g,'new daily run')
  await click('settings');await click('home');await wait('main.title')
  assert.deepEqual(await interstitials(g),['run_end','run_end','run_end'],'no break before first turn')
  await finish(g,rewarded?'story':'unsupported story',{boot,rackLog,events,beforeReload,turns:[before.turns,saved.turns]})
}

async function endless(env,rewarded) {
  const g=await openGame(env,844,390,{touch:true,seed:11313,rewarded})
  const {click,wait,emit,button,profile}=g
  await click('endless');await check(g,'endless')
  assert.equal(profile().run.round,1)
  await click('skip')
  for(let i=0;i<3;i++) {
    await wait('[data-do=drink]:enabled')
    await check(g,'endless turn '+i)
    await click('drink')
  }
  await wait('[data-do=stake]');await check(g,'stake')
  assert.deepEqual(await interstitials(g),[])
  await openBreak(g,'stake','round_transition','stake')
  await closeBreak(g);await wait('main[data-phase=REVEAL_RACK]')
  assert.equal(profile().run.round,2)
  await click('skip');await wait('main.victory');await check(g,'loss')
  assert.deepEqual(await interstitials(g),['round_transition'],'one break for stake and its rack')
  assert.equal(profile().run.phase,'END')
  assert.equal(await button('revive').count(),Number(rewarded))
  assert((await g.log()).some(([k])=>k==='level_failed'))
  if(rewarded) {
    await click('revive')
    assert.deepEqual((await g.log()).at(-1),['showRewarded','revive'])
    await emit('rewarded','closed')
  }
  await openBreak(g,'home','run_end','endless end home')
  await closeBreak(g)
  await wait('main.title');assert.equal(profile().run,null)
  await finish(g,rewarded?'endless':'unsupported endless')
}

async function landscapeLocale(env,language) {
  const g=await openGame(env,844,390,{touch:true,language})
  const {click,wait}=g
  await verifyBoot(g,language)
  await check(g,'title')
  await click('settings');await check(g,'settings');await click('close')
  await click('play');await check(g,'pact')
  await click('skipPact');await check(g,'lesson 1')
  await click('mixNow');await wait('[data-step="2"]');await check(g,'lesson 2')
  await click('item0');await check(g,'lens')
  await click('use');await check(g,'lesson 3')
  await click('drink');await wait('[data-step="4"]');await check(g,'lesson 4')
  await click('item0');await check(g,'catalyst')
  await click('use');await check(g,'lesson 5')
  await finish(g,'landscape '+language)
}

// Deliberately require the wrong locale in a child process using the same assertion.
if(negative) {
  await withGame(async env=>verifyBoot(await openGame(env,1280,720),'invalid-locale'))
} else {
  rmSync(report,{force:true})
  const red=spawnSync(process.execPath,[fileURLToPath(import.meta.url),'--negative-control'],{encoding:'utf8'})
  assert.equal(red.status,1)
  assert.match(red.stderr,/AssertionError.*unexpected boot locale/)
  results.negativeControl={exitCode:red.status,invariant:'unexpected boot locale',detected:true}
  console.log('PASS negative control',red.status)
  await withGame(async env=>{
    results.browser=env.browser.version()
    results.art=env.art
    if(sdkPath) {
      await realSdk(env)
      results.realSdk='passed'
    } else {
      results.realSdk='skipped (set PLAYGAMA_BRIDGE_JS)'
      console.log('realSdk:',results.realSdk)
    }
    await Promise.all([[1280,720,false],[1024,600,false],[390,844,true],[844,390,true]].map(args=>story(env,...args)))
    await Promise.all([languages(env),story(env,1280,720,false,false),endless(env,true),endless(env,false)])
    for(const group of [['zh-Hans','zh-Hant','ja'],['ko','fr','de'],['es','it','pt-BR']])
      await Promise.all(group.map(language=>landscapeLocale(env,language)))
  })
  results.checks=results.cases.reduce((n,c)=>n+c.steps.length,0)
  json(report,results)
  console.log('PASS',results.checks,'scene checks',report)
}
