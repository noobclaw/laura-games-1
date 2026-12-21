import {ITEMS,RELICS,clone,lessonRack,lockSouls} from './game.js'

export function savedRun(previous,game) {
  return !game || game.practice || game.mode==='online'?previous:game
}
function guidedState(s) {
  const step=s.tutorial
  if(!step) return true
  if(s.mode!=='story' || s.act!==1 || s.round!==1 || s.turn!==0) return false
  if(step===1) return s.phase==='REVEAL_RACK' && s.q.length===4 && s.q.filter(x=>x==='HEX').length===2
  const p=s.p[0]
  if(s.q.join()!==lessonRack.slice(step>=4?1:0).join() || s.power!==(step===5?2:1)) return false
  if(step===2) return ['SHUFFLING','PLAYER_TURN'].includes(s.phase) && p.bag[0]==='LENS' && !p.known[0]
  if(p.bag[0]!=='CATALYST' && step!==5) return false
  if(step===4) return s.phase==='PLAYER_TURN'
  return (step===5 || p.known[0]==='ELIXIR') &&
    (s.phase==='PLAYER_TURN' || (s.phase==='RESOLVING' && s.target===Number(step===5)))
}
export function valid(s) {
  const ok=s && ['story','daily','endless'].includes(s.mode) &&
    ['REVEAL_RACK','SHUFFLING','PLAYER_TURN','RIVAL_TURN','RESOLVING','STAKE','RELIC_PICK','END'].includes(s.phase) &&
    (s.phase!=='RESOLVING'||[0,1].includes(s.target)) &&
    (s.phase!=='PLAYER_TURN'||s.turn===0) && (s.phase!=='RIVAL_TURN'||s.turn===1) &&
    !s.practice && [0,1,2,3,4,5].includes(s.tutorial) && [1,2].includes(s.power) &&
    [s.q,s.p,s.history,s.relics,s.offers].every(Array.isArray) &&
    s.level<=10 && s.history.length<=8 && s.offers.length<=3 &&
    [1,2,3,4].includes(s.act) && [0,1].includes(s.turn) &&
    [s.seed,s.round,s.level,s.gold,s.stake,s.wins,s.turns].every(n=>Number.isSafeInteger(n)&&n>=0) &&
    s.q.length<=8 && s.q.concat(s.history).every(x=>['HEX','ELIXIR'].includes(x)) &&
    (s.q.length || ['END','RELIC_PICK','STAKE'].includes(s.phase)) &&
    s.p.length===2 && s.p.every(p=>Number.isInteger(p.hp)&&p.hp>=0 && p.hp<=p.max && Number.isInteger(p.max) && p.max>=1 && p.max<=12 &&
      Array.isArray(p.bag) && Array.isArray(p.known) && p.bag.length<=8 && p.bag.every(id=>ITEMS.includes(id)) && p.known.length===s.q.length && p.known.every((k,i)=>k===null || k===s.q[i]) &&
      Number.isInteger(p.ward) && p.ward>=0) &&
    s.relics.concat(s.offers).every(r=>RELICS.includes(r)) && guidedState(s)
  if(!ok) return false
  // Do not consume RNG or replace a partially played rack during migration.
  const old=Array.isArray(s.marks)?s.marks:[]
  const allowed=[[],[],['STAR'],['VOLATILE'],['STAR','VOLATILE']][s.act]
  s.marks=s.q.map((_,i)=>allowed.includes(old[i]) && old.indexOf(old[i])===i?old[i]:null)
  for(const p of s.p) p.locked=(s.act>=3 || s.mode==='endless') && p.locked===true
  lockSouls(s,[])
  return true
}
export function restore(raw,now) {
  const base={version:1,installed:now,lastReview:0,day:'',checks:0,gold:0,streak:0,daily:'',
    skins:[0],skin:0,level:0,unlocked:0,seen:[],music:45,sfx:75,icons:true,signed:false,seal:0,done:false,run:null,best:0,lastTurns:0}
  try {
    const v=JSON.parse(raw)
    if (!v || v.version!==1) return base
    for (const k of Object.keys(base)) {
      if (typeof base[k]==='number' && Number.isSafeInteger(v[k]) && v[k]>=0) base[k]=v[k]
      if (typeof base[k]==='boolean' && typeof v[k]==='boolean') base[k]=v[k]
    }
    for (const k of ['lang','day','daily','double']) if (typeof v[k]==='string') base[k]=v[k]
    for (const k of ['motion','musicOff','sfxOff']) if (typeof v[k]==='boolean') base[k]=v[k]
    if (Array.isArray(v.seen)) base.seen=RELICS.filter(r=>v.seen.includes(r))
    if (Array.isArray(v.skins)) base.skins=[0].concat(v.skins.filter(i=>Number.isInteger(i)&&i>0&&i<=8))
    if (!base.skins.includes(base.skin)) base.skin=0
    if(base.seal>3) base.seal=0
    base.sfx=Math.min(base.sfx,100)
    base.music=Math.min(base.music,100)
    base.unlocked=Math.min(10,base.unlocked)
    base.level=Math.min(base.level,base.unlocked)
    if (valid(v.run)) base.run=v.run
    else if(v.run && [1,2,3].includes(v.run.tutorial)) {
      // An older, randomly dealt tutorial can continue as an ordinary duel.
      v.run.tutorial=0
      if(valid(v.run)) base.run=v.run
    }
  } catch (_) { base.run=null }
  return base
}
export function checkIn(profile,date) {
  const p=clone(profile)
  if (date>p.day) {
    p.gold+=5+5*(p.checks%7)
    p.day=date
    p.checks++
  }
  return p
}
export function reviewDue(p,now) {
  return now-p.installed>=259200000 && (!p.lastReview || now-p.lastReview>=2592000000)
}
