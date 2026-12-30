import test from 'node:test'
import assert from 'node:assert/strict'
import {mapPlatformLanguage,createPlaygamaPlatform} from '../src/platform/playgama.js'
import {codes} from '../src/i18n/translations.js'
import {read,configName,validateConfig} from '../tools/playgama_common.mjs'

function fixture() {
  const events = new Map(), calls = [], messages = [], audio = [], pause = []
  const on = (key,fn) => {
    assert(!events.has(key),'duplicate subscription '+key)
    events.set(key,fn)
  }
  const sdk = {
    initialize: async () => calls.push('init'),
    setGameLoadingProgress: value => calls.push(value),
    platform:{on,language:'ja',sendMessage:(...args)=>messages.push(args)},
    storage:{
      get:async (...args)=>{ calls.push(args); return ['{"version":1}','en'] },
      set:async (...args)=>calls.push(args),
      flush:async ()=>calls.push('flush')
    },
    advertisement:{on,isInterstitialSupported:true,isRewardedSupported:true,
      showInterstitial:id=>calls.push(id), showRewarded:id=>calls.push(id)}
  }
  const api = createPlaygamaPlatform(()=>sdk)
  api.onAudioMuteChange = value=>audio.push(value)
  api.onPauseChange = value=>pause.push(value)
  const emit = (type,value)=>events.get(type+'_state_changed')(value)
  return {api,sdk,calls,messages,audio,pause,events,emit}
}

test('generated config passes offline Bridge v2 checks and exact placement contract',()=>{
  const cfg = JSON.parse(read('dist/playgama/'+configName))
  validateConfig(cfg)
  assert.equal(cfg.sendAnalyticsEvents,true)
  assert.deepEqual(cfg.device,{useBuiltInOrientationPopup:false,supportedOrientations:['landscape','portrait']})
  assert.equal(cfg.advertisement.initialInterstitialDelay,30)
  assert.equal(cfg.advertisement.minimumDelayBetweenInterstitial,60)
  for (const [key,ids] of Object.entries({interstitial:['round_transition','act_transition','run_end'],
    rewarded:['reroll','revive','double_checkin','unlock_skin']})) {
    const unit = cfg.advertisement[key]
    assert.deepEqual(unit,{disable:false,preloadOnStart:ids[0],placementFallback:ids[0],placements:ids.map(id=>({id}))})
    for (const wrong of [{preloadOnStart:true},{preloadOnStart:'unknown'},{placementFallback:'unknown'},
      {placementFallback:false},{disable:'false'},{extra:true},{placements:[]},
      {placements:[{id:ids[0]},{id:ids[0]}]},{placements:[{id:ids[0]},{}]},
      {placements:[{id:ids[0],unknown:'slot'}]},{placements:[{id:ids[0],playgama:42}]}]) {
      const copy = structuredClone(cfg)
      Object.assign(copy.advertisement[key],wrong)
      assert.throws(()=>validateConfig(copy))
    }
  }
  assert.throws(()=>validateConfig({...cfg,extra:true}))
})
test('Bridge v2 rejects invalid types, unknown properties and unsupported orientations',()=>{
  const cfg = JSON.parse(read('dist/playgama/'+configName))
  for (const invalid of [
    {sendAnalyticsEvents:1},{remoteConfigTimeout:'60'},{forciblySetPlatformId:'unknown'},
    {platforms:{discord:{}}},{tasks:{}},{game:{adaptToSafeArea:1}},
    {advertisement:{...cfg.advertisement,extra:false}},
    {advertisement:{...cfg.advertisement,initialInterstitialDelay:'30'}},
    {advertisement:{...cfg.advertisement,minimumDelayBetweenInterstitial:'60'}},
    {device:null},{device:[]},{device:{extra:true}},{device:{useBuiltInOrientationPopup:0}},
    {device:{supportedOrientations:'portrait'}},{device:{supportedOrientations:['landscape','auto']}}
  ]) assert.throws(()=>validateConfig({...cfg,...invalid}),JSON.stringify(invalid))
  cfg.device.supportedOrientations=['portrait']
  cfg.crossPromo={title:'More games',source:'platform'}
  cfg.achievements=[{id:'win',description:'Win a duel'}]
  Object.assign(cfg.advertisement.rewarded.placements[0],{crazy_games:'a',playgama:'b',youtube:'c'})
  validateConfig(cfg)
})
test('ten locales, regional variants and English fallback',async()=>{
  const {api,sdk}=fixture()
  await api.init()
  const variants = [['en-US','ru','tr','pl',null,undefined,''],['zh','zh-CN','zh_SG','zh-Hans-CN'],
    ['zh-Hant','zh-TW','ZH_hk','zh-MO'],['ja-JP'],['ko-KR'],['de-DE'],['fr-CA'],['es-MX'],['pt','pt-PT'],['it-IT']]
  variants.forEach((list,i)=>{
    for (const lang of [codes[i],...list]) {
      sdk.platform.language=lang
      assert.equal(mapPlatformLanguage(lang),codes[i])
      assert.equal(api.getLanguageIndex(codes),i)
    }
  })
})
test('batch raw get, positional writes, per-key dedup, flush and no browser storage',async t=>{
  let touched=0
  const descriptor=Object.getOwnPropertyDescriptor(globalThis,'localStorage')
  Object.defineProperty(globalThis,'localStorage',{configurable:true,get(){touched++;throw Error('forbidden')}})
  t.after(()=>{if(descriptor) Object.defineProperty(globalThis,'localStorage',descriptor);else delete globalThis.localStorage})
  const {api,sdk,calls}=fixture()
  await api.init()
  const load=()=>api.loadState('p','l')
  assert.deepEqual(await load(),{profile:'{"version":1}',lang:'en'})
  sdk.storage.get=async()=>[{gold:5},null]
  assert.deepEqual(await load(),{profile:'{"gold":5}',lang:null})
  sdk.storage.get=async()=>[null,null]
  assert.deepEqual(await load(),{profile:null,lang:null})
  sdk.storage.get=async()=>{throw Error()}
  assert.equal((await load()).profile,null)
  for (const pair of [['p','1'],['l','en'],['p','1'],['p','2'],['l','en']]) await api.write(...pair)
  await api.flush()
  assert.deepEqual(calls,['init',50,[['p','l'],false],['p','1'],['l','en'],['p','2'],'flush'])
  let failures=0
  sdk.storage.set=async()=>{failures++;throw Error()}
  await api.write('p','3')
  await api.write('p','3')
  assert.equal(failures,2)
  assert.equal(touched,0)
  assert.doesNotMatch(read('src/platform/playgama.js'),/localStorage|sessionStorage|document\.cookie/)
})
test('init and ready once, gameplay transitions, level payloads and achievements',async()=>{
  const {api,sdk,calls,messages,events,emit}=fixture()
  await Promise.all([api.init(),api.init()])
  assert.equal(sdk.engine,'javascript')
  assert.equal(sdk.gameVersion,'1.1.1')
  assert.equal(events.size,4)
  api.setGameplay(true)
  assert.deepEqual(messages,[])
  api.ready();api.ready();api.setGameplay(true)
  emit('pause',true);emit('pause',true);emit('pause',false)
  api.setGameplay(false);api.setGameplay(false)
  for(const fn of ['levelStarted','levelCompleted','levelFailed']) {
    api[fn]('story',2);api[fn]('story',2)
  }
  api.achievement()
  const payload={world:'story',level:'2'}
  assert.deepEqual(calls,['init',50,100])
  assert.deepEqual(messages,[['game_ready'],['gameplay_started'],['gameplay_stopped'],['gameplay_started'],
    ['gameplay_stopped'],['level_started',payload],['level_completed',payload],['level_failed',payload],['player_got_achievement']])
})
test('initial and live host pause/audio combine with focus and visibility',async t=>{
  const doc = new EventTarget(), win = new EventTarget()
  globalThis.document=doc;globalThis.window=win
  t.after(()=>{delete globalThis.document;delete globalThis.window})
  const {api,sdk,audio,pause,events}=fixture()
  sdk.platform.isPaused=true;sdk.platform.isAudioEnabled=false
  sdk.EVENT_NAME={PAUSE_STATE_CHANGED:'pause',AUDIO_STATE_CHANGED:'audio'}
  await api.init();api.ready()
  assert.deepEqual([audio,pause],[[true],[true]])
  assert.equal(await api.reward(),false)
  assert.equal(await api.interstitial(),false)
  assert.equal(doc.dispatchEvent(new Event('contextmenu',{cancelable:true})),false)
  events.get('pause')(false)
  assert.equal(audio.at(-1),true)
  events.get('audio')(true)
  assert.equal(audio.at(-1),false)
  win.dispatchEvent(new Event('blur'))
  doc.hidden=true;doc.dispatchEvent(new Event('visibilitychange'))
  win.dispatchEvent(new Event('focus'))
  assert.equal(pause.at(-1),true)
  doc.hidden=false;doc.dispatchEvent(new Event('visibilitychange'))
  assert.deepEqual(pause,[true,false,true,false])
  assert.deepEqual(audio,[true,false,true,false])
})
test('interstitial ready/support/re-entry gates, open/close/fail and stale signals',async()=>{
  const {api,sdk,emit,calls,audio,pause}=fixture()
  await api.init()
  assert.equal(await api.interstitial(),false)
  api.ready()
  const pending=api.interstitial()
  assert.equal(await api.interstitial(),false)
  assert.equal(await api.reward(),false)
  emit('rewarded','closed')
  emit('interstitial','opened')
  assert(audio.at(-1)&&pause.at(-1))
  emit('interstitial','closed')
  assert.equal(await pending,true)
  assert(!audio.at(-1)&&!pause.at(-1))
  const fail=api.interstitial('run_end')
  emit('interstitial','failed')
  assert.equal(await fail,false)
  sdk.advertisement.isInterstitialSupported=false
  assert.equal(await api.interstitial(),false)
  assert.deepEqual(calls,['init',50,100,'act_transition','run_end'])
})
test('a throttled round break releases the request without pausing gameplay',async()=>{
  const {api,sdk,emit,calls,audio,pause}=fixture()
  await api.init();api.ready()
  sdk.advertisement.showInterstitial=id=>{
    calls.push(id)
    emit('interstitial','loading')
    emit('interstitial','failed')
  }
  assert.equal(await api.interstitial('round_transition'),false)
  assert.deepEqual(pause,[false])
  assert.deepEqual(audio,[false])
  sdk.advertisement.showInterstitial=id=>calls.push(id)
  const next=api.interstitial('act_transition')
  emit('interstitial','opened')
  emit('interstitial','closed')
  assert.equal(await next,true)
  assert.deepEqual(calls.slice(-2),['round_transition','act_transition'])
  assert.deepEqual(pause,[false,true,false])
  assert.deepEqual(audio,pause)
})
test('reward follows rewarded then closed only, never failure or early close',async()=>{
  const {api,sdk,emit}=fixture()
  await api.init();api.ready()
  assert(api.canReward())
  for (const [states,expected] of [[['closed'],false],[['opened','closed'],false],[['failed'],false],
    [['opened','rewarded','failed'],false],[['opened','rewarded','closed'],true]]) {
    const result=api.reward()
    assert.equal(await api.reward(),false)
    for (const state of states) emit('rewarded',state)
    assert.equal(await result,expected)
    emit('rewarded','rewarded')
  }
  sdk.advertisement.isRewardedSupported=false
  assert(!api.canReward())
  assert.equal(await api.reward(),false)
})
for (const [type,method,loading,opened] of [['interstitial','interstitial',8000,65000],['rewarded','reward',10000,90000]]) {
  test(type+' loading and opened deadlines release pause and pending request',async t=>{
    t.mock.timers.enable({apis:['setTimeout']})
    const {api,emit,pause}=fixture()
    await api.init();api.ready()
    for (const isOpen of [false,true]) {
      const result=api[method]()
      emit(type,'loading')
      t.mock.timers.tick(loading-1)
      if (isOpen) {
        emit(type,'opened')
        t.mock.timers.tick(opened-1)
        assert(pause.at(-1))
      }
      assert.equal(await Promise.race([result,Promise.resolve('pending')]),'pending')
      t.mock.timers.tick(1)
      assert.equal(await result,false)
      assert.equal(pause.at(-1),false)
    }
  })
}
test('missing SDK, rejected SDK methods and synchronous throws do not lock play',async()=>{
  const fallback=createPlaygamaPlatform(()=>null)
  await fallback.init();fallback.ready()
  assert.equal(await fallback.reward(),false)
  const {api,sdk}=fixture()
  sdk.platform.sendMessage=async()=>{throw Error()}
  sdk.advertisement.showRewarded=async()=>{throw Error()}
  sdk.advertisement.showInterstitial=()=>{throw Error()}
  await api.init();api.ready()
  assert.equal(await api.reward(),false)
  assert.equal(await api.interstitial(),false)
})
