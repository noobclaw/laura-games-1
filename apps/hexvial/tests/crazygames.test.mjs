import test from 'node:test'
import assert from 'node:assert/strict'
import {isAllowedCrazyGamesHost as allowed, createCrazyGamesPlatform} from '../src/platform/crazygames.js'
import {orchestra} from '../src/audio/sound.js'

test('strict hostname boundary, localhost opt-in only', () => {
  for(const host of ['crazygames.com','games.crazygames.com','a.games.CRAZYGAMES.com']) assert(allowed(host))
  for(const host of ['',null,'evil-clone.example','evilcrazygames.com','crazygames.com.evil.net',
    'a..crazygames.com','.crazygames.com','-x.crazygames.com','https://crazygames.com','localhost.evil'])
    assert.equal(allowed(host,true),false)
  for(const host of ['localhost','127.0.0.1']) {
    assert(!allowed(host))
    assert(allowed(host,true))
  }
})

function fixture(basic = true) {
  const calls=[], local=new Map(), cloud=new Map()
  const sdk={
    async init(){calls.push('init')},
    game:{settings:{muteAudio:true},addSettingsChangeListener(fn){sdk.settings=fn}},
    ad:{requestAd(type,cb){calls.push(type);sdk.cb=cb}},
    data:{getItem:k=>cloud.get(k),setItem:(k,v)=>cloud.set(k,v)}
  }
  for(const event of ['loadingStart','loadingStop','gameplayStart','gameplayStop','happytime'])
    sdk.game[event]=()=>calls.push(event)
  globalThis.window=Object.assign(new EventTarget(),{CrazyGames:{SDK:sdk},
    localStorage:{getItem:k=>local.get(k)??null,setItem:(k,v)=>local.set(k,v)}})
  globalThis.document=Object.assign(new EventTarget(),{hidden:false})
  const p=createCrazyGamesPlatform(basic), status={}
  p.onAudioMuteChange=value=>status.muted=value
  p.onPauseChange=value=>status.paused=value
  return {p,sdk,status,calls,local,cloud}
}
test('lifecycle is idempotent and basic never asks for ads',async()=>{
  const {p,calls,status,sdk}=fixture()
  await Promise.all([p.init(),p.init()])
  p.ready();p.ready();p.setGameplay(true);p.setGameplay(true)
  assert(status.muted)
  sdk.settings({muteAudio:false})
  assert(!status.muted)
  assert.equal(document.dispatchEvent(new Event('contextmenu',{cancelable:true})),false)
  for(const hidden of [true,false]) {
    document.hidden=hidden
    document.dispatchEvent(new Event('visibilitychange'))
    assert.deepEqual(status,{muted:hidden,paused:hidden})
  }
  p.setGameplay(false);p.setGameplay(false);p.happytime()
  assert(!await p.reward());assert(!await p.midgame())
  assert.deepEqual(calls,['init','loadingStart','loadingStop','gameplayStart','gameplayStop','gameplayStart','gameplayStop','happytime'])
})
test('platform mute and pause override music and SFX independently of user preferences',async()=>{
  const {p,sdk}=fixture(), prefs={musicOff:false,sfxOff:false}
  const audio=orchestra(()=>prefs)
  p.onAudioMuteChange=audio.setPlatformMute
  p.onPauseChange=audio.setPaused
  await p.init()
  for (const off of [true,false]) {
    prefs.musicOff=prefs.sfxOff=off
    audio.mix()
    assert(audio.isMuted())
  }
  sdk.settings({muteAudio:false})
  assert(!audio.isMuted())
  audio.setPaused(true)
  audio.setPlatformMute(false)
  assert(audio.isMuted())
  audio.setPaused(false)
  assert(!audio.isMuted())
})
test('SDK storage priority, missing data and exception fallback',async()=>{
  const {p,sdk,local,cloud}=fixture()
  await p.init()
  local.set('k','old')
  assert.equal(p.read('k'),'old')
  p.write('k','new')
  assert.equal(cloud.get('k'),'new')
  assert.equal(p.read('k'),'new')
  sdk.data={getItem(){throw Error()},setItem(){throw Error()}}
  p.write('k','fallback')
  assert.equal(p.read('k'),'fallback')
  delete window.localStorage
  p.write('k','blocked')
  assert.equal(p.read('k'),null)
})
test('failed init still supports local saves and cannot grant rewards',async()=>{
  const {p,sdk}=fixture(false)
  sdk.init=async()=>{throw Error('offline')}
  await p.init()
  p.ready();p.write('k','v')
  assert.equal(p.read('k'),'v')
  assert(!await p.reward())
})
test('full callbacks settle exactly once and respect concurrent focus and mute changes',async()=>{
  const {p,sdk,status,calls}=fixture(false)
  await p.init(); p.ready();p.setGameplay(true)
  sdk.settings({muteAudio:false})
  const ad=p.reward()
  assert(!await p.reward())
  sdk.cb.adStarted()
  assert.deepEqual(status,{muted:true,paused:true})
  assert.equal(calls.at(-1),'gameplayStop')
  window.dispatchEvent(new Event('blur'))
  const old=sdk.cb
  old.adFinished();old.adError()
  assert(await ad)
  assert(status.paused)
  window.dispatchEvent(new Event('focus'))
  assert.deepEqual(status,{muted:false,paused:false})
  assert.equal(calls.at(-1),'gameplayStart')
  const fail=p.reward()
  sdk.cb.adStarted();old.adFinished();sdk.settings({muteAudio:true})
  sdk.cb.adError();sdk.cb.adFinished()
  assert(!await fail)
  assert.deepEqual(status,{muted:true,paused:false})
  const mid=p.midgame()
  sdk.cb.adStarted();sdk.cb.adFinished()
  assert(!await mid)
  sdk.ad.requestAd=()=>{throw Error('blocked')}
  assert(!await p.reward())
  assert(!status.paused)
})
test('65 second watchdog unlocks without paying late callbacks',async t=>{
  const {p,sdk,status}=fixture(false)
  await p.init()
  t.mock.timers.enable({apis:['setTimeout']})
  const ad=p.reward()
  sdk.cb.adStarted()
  t.mock.timers.tick(64999);assert(status.paused)
  t.mock.timers.tick(1);assert(!status.paused)
  sdk.cb.adFinished()
  assert(!await ad)
})
