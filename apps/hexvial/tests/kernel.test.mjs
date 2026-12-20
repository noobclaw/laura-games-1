import assert from 'node:assert/strict'
import {apply,start,clone,ITEMS,RELICS,available} from '../src/core/game.js'
import {restore,checkIn,reviewDue,valid,savedRun} from '../src/core/profile.js'
import {choose,odds} from '../src/core/ai.js'
import {curves} from './bots.mjs'
import {locale} from '../src/i18n/translations.js'

for(const [tags,index] of [[['ru','zh-SG'],1],['zh-CN',1],['zh-TW',2],['zh-HK',2],
  [['nl','pt-PT','en'],8],[['zh-Hans-HK'],1],[['xx','ja-JP'],3],[undefined,0],[[],0]]) {
  assert.equal(locale(tags),index)
}
console.log('PASS preferred language fallback and Chinese script selection')

const step=(s,type,opts={})=>apply(s,{type,...opts}).state
const deal=s=>step(step(s,'SHUFFLE'),'DEAL')
const game=(o={})=>deal(start({seed:769,...o}))
const hit=(s,type='FORCE')=>step(step(s,type),'IMPACT')
function fixture(relics=[],o={}) {
  const s=game({relics,...o})
  s.q=['HEX','ELIXIR','HEX','ELIXIR']
  for(const p of s.p) p.known=s.q.map(()=>null)
  return s
}
function use(s,id,take) {
  s.p[s.turn].bag=[id]
  return step(s,'USE',{slot:0,take})
}
for(const seed of [1,10,992,0xffffffff]) {
  const previous=game({act:3,seed})
  const original=clone(previous)
  for(const practice of [false,true]) {
    let g=start({tutorial:1,seed,practice})
    function verifyStep(n) {
      assert.equal(g.tutorial,n)
      if(practice) {
        assert.equal(savedRun(previous,g),previous)
        assert.deepEqual(previous,original)
      } else {
        assert.equal(savedRun(previous,g),g)
        assert.ok(valid(g))
        assert.deepEqual(restore(JSON.stringify({version:1,run:g}),1).run,g)
      }
      if(n) assert.equal(step(g,'SKIP_TUTORIAL').tutorial,0)
    }
    verifyStep(1)
    assert.deepEqual(g.q,['HEX','HEX','ELIXIR','ELIXIR'])
    g=step(g,'SHUFFLE')
    verifyStep(2)
    g=step(g,'DEAL')
    verifyStep(2)
    assert.deepEqual(g.q,['ELIXIR','HEX','HEX','ELIXIR'])
    assert.deepEqual(g.p[0].bag,['LENS','CATALYST','SHACKLES','WARD'])
    assert.ok(g.p[0].known.every(x=>x===null))
    assert.equal(step(g,'FORCE'),g)
    assert.equal(step(g,'USE',{slot:1}),g)
    g=step(g,'USE',{slot:0})
    verifyStep(3)
    assert.equal(g.p[0].known[0],'ELIXIR')
    assert.equal(step(g,'FORCE'),g)
    assert.equal(step(g,'USE',{slot:0}),g)
    g=step(g,'DRINK')
    verifyStep(3)
    const drink=apply(g,{type:'IMPACT'})
    assert.ok(drink.events.some(e=>e.type==='EXTRA_TURN'))
    g=drink.state
    verifyStep(4)
    assert.equal(g.p[0].hp,g.p[0].max)
    assert.equal(g.p[0].bag[0],'CATALYST')
    assert.equal(step(g,'DRINK'),g)
    assert.equal(step(g,'USE',{slot:1}),g)
    g=step(g,'USE',{slot:0})
    verifyStep(5)
    assert.equal(g.power,2)
    assert.equal(odds(g),2/3)
    assert.equal(g.p[0].known[0],null)
    assert.equal(step(g,'DRINK'),g)
    g=step(g,'FORCE')
    verifyStep(5)
    const blast=apply(g,{type:'IMPACT'})
    g=blast.state
    verifyStep(0)
    assert.equal(g.p[1].hp,1)
    assert.equal(g.power,1)
    assert.deepEqual(blast.events.map(e=>e.type),['IMPACT','TUTORIAL_DONE'])
    assert.equal(blast.events[0].damage,2)
    assert.equal(g.phase,'RIVAL_TURN')
  }
}
console.log('PASS five tutorial steps, scripted rack, action locks, 2/3 odds, skip, resume and practice save isolation')
for(let seed=1;seed<=1000;seed++) {
  const s=start({seed}), snapshot=clone(s)
  assert.deepEqual(s,start({seed}))
  assert.ok(s.q.includes('HEX')&&s.q.includes('ELIXIR'))
  const d=deal(s)
  assert.deepEqual([...d.q].sort(),[...s.q].sort())
  assert.ok(d.p.every(p=>p.bag.length>=2&&p.bag.length<=4))
  const trace=x=>{
    let y=deal(x)
    const undo=[]
    for(let i=0;i<5;i++) {
      undo.push(y)
      const a={REVEAL_RACK:'SHUFFLE',SHUFFLING:'DEAL',RESOLVING:'IMPACT'}[y.phase]
      y=apply(y,a?{type:a}:choose(y)).state
    }
    const last=y
    while(undo.length)y=undo.pop()
    assert.deepEqual(y,d)
    return last
  }
  assert.deepEqual(trace(s),trace(snapshot))
  assert.deepEqual(s,start({seed}))
}
console.log('PASS 1,000 seeds, replay and undo')
for(const kind of ['HEX','ELIXIR']) for(const action of ['DRINK','FORCE']) {
  const s=fixture()
  s.q[0]=kind
  const mid=step(s,action)
  assert.equal(step(mid,action),mid)
  const {state,events}=apply(mid,{type:'IMPACT'})
  const who=Number(action==='FORCE')
  assert.equal(state.p[who].hp,s.p[who].hp-Number(kind==='HEX'))
  assert.equal(state.turn,Number(!!who||kind==='HEX'))
  assert.equal(events.some(e=>e.type==='EXTRA_TURN'),!state.turn)
}
const items={
  LENS:s=>assert.equal(s.p[0].known[0],'HEX'),
  SHACKLES:s=>{const r=hit(s);assert.equal(r.turn,0);assert(!available(r,0,'SHACKLES'));assert.equal(hit(r).turn,1)},
  CATALYST:s=>{assert.equal(hit(s).p[1].hp,1);assert(!available(s,0,'CATALYST'))},
  WARD:s=>assert.equal(hit(s,'DRINK').p[0].hp,3),
  CORK:s=>assert.deepEqual(s.history,['HEX']),
  TRANSMUTE:s=>assert.equal(s.q[0],'ELIXIR'),
  GLOVE:s=>{assert.equal(s.p[1].bag.length,1);assert.equal(s.p[0].ward,1)},
  HONEY:s=>assert.equal(s.p[0].hp,4),
  ORACLE:s=>assert.equal(s.p[0].known.filter(Boolean).length,1),
  WILDBREW:s=>assert([2,4].includes(s.p[0].hp))
}
for(const id of ITEMS) {
  const s=fixture()
  s.p[0].hp=3
  s.p[1].bag=['WARD','GLOVE']
  const x=use(s,id,0)
  assert.equal(x.p[0].bag.length,0,id)
  items[id](x)
}
let s=fixture()
s.p[1].bag=['GLOVE']
assert.equal(use(s,'GLOVE',0),s)
s=fixture()
s.p[0].bag=['LENS']
assert.equal(step(s,'USE',{slot:0,side:1}),s)
s=fixture()
s.p[0].bag=Array(8).fill('WARD')
s.phase='REVEAL_RACK'
assert(apply(s,{type:'SHUFFLE'}).events.some(e=>e.type==='FULL'))
assert.equal(deal(s).p[0].bag.length,8)
console.log('PASS 10 items, 4 resolution paths, duplicate / illegal input, overflow')
assert.deepEqual([1,2,3,4].map(act=>game({act}).p[1].hp),[3,4,5,6])
assert(game({act:2}).p[1].bag.includes('ORACLE'))
s=fixture([],{act:3})
s.p[1].hp=2;s.turn=1;s.phase='RIVAL_TURN'
assert.equal(hit(s).p[0].hp,4)
s=fixture([],{act:4})
assert.equal(s.p[1].ward,1)
s.localTurns=2
const after=hit(s)
after.p.forEach((p,i)=>assert.equal(p.bag.length,s.p[i].bag.length+1))
console.log('PASS 4 bosses and passives')
const tested=new Set()
function relic(id) {tested.add(id);return fixture([id])}
function wounded(id) {const g=relic(id);g.p[0].hp=1;return g}
s=wounded('funnel');s.sips=1;s.q[0]='ELIXIR'
assert.equal(hit(s,'DRINK').p[0].hp,2)
for(const [id,pos] of [['monocle',3],['map',0]]) {
  tested.add(id)
  s=game({relics:[id]})
  assert.equal(s.p[0].known[pos],s.q[pos])
}
assert.equal(hit(relic('glass')).p[1].hp,1)
s=relic('cup');s.mode='endless';s.p[1].hp=1
s=hit(s)
assert.equal(s.stake,15)
assert.equal(step(s,'CASH').gold,25)
assert.equal(step(s,'STAKE').phase,'RELIC_PICK')
assert.equal(use(relic('bracer'),'CATALYST').p[0].bag.length,1)
assert.equal(use(relic('thorn'),'CORK').p[1].weak,true)
assert.equal(relic('heart').p[0].max,5)
assert.equal(relic('dawn').p[0].ward,1)
for(const [id,item] of [['lock','SHACKLES'],['ember','CATALYST'],['index','ORACLE'],['feather','GLOVE']])
  assert.equal(relic(id).p[0].bag[0],item)
assert.equal(use(relic('prism'),'LENS').p[0].known[1],'ELIXIR')
assert.equal(use(wounded('nectar'),'HONEY').p[0].hp,3)
assert.equal(use(relic('mirror'),'TRANSMUTE').p[0].known[0],'ELIXIR')
assert.equal(relic('coin').gold,3)
s=wounded('tonic')
s.q=['HEX']
assert.equal(use(s,'CORK').p[0].hp,2)
assert.equal(relic('veil').p[0].ward,1)
s=relic('star');s.q[0]='ELIXIR'
assert.equal(hit(s,'DRINK').gold,2)
assert.equal(use(relic('charm'),'WARD').p[0].ward,2)
s=wounded('amber');s.q[0]='ELIXIR'
assert.equal(use(s,'CORK').p[0].hp,2)
const bonus=apply(step(relic('clock'),'FORCE'),{type:'IMPACT'})
assert.equal(bonus.state.turn,0)
assert.equal(bonus.events.filter(e=>e.type==='EXTRA_TURN').length,1)
assert.equal(hit(bonus.state).turn,1)
for (const action of ['DRINK','FORCE']) {
  s=fixture()
  s.q=['ELIXIR','HEX','HEX','ELIXIR']
  s=hit(use(s,'CATALYST'),action)
  assert.equal(s.power,1)
  assert.equal(s.turn,Number(action==='FORCE'))
  const target=1-s.turn
  assert.equal(hit(s).p[target].hp,s.p[target].hp-1)
}
assert.equal(relic('spark').p[0].bag.length,fixture().p[0].bag.length+1)
assert.deepEqual(tested,new Set(RELICS))
console.log('PASS 24 distinct relic effects')
const daily={mode:'daily',date:'2026-12-19'}
assert.deepEqual(game(daily),game({...daily,seed:9}))
for(const mode of ['story','daily']) for(const act of [1,2,3,4]) {
  s=fixture([],{mode,act,date:daily.date})
  s.p[1].hp=1
  s.p[1].ward=0
  s=hit(s)
  assert.equal(s.winner,0)
  if(act===4) {
    assert.equal(s.phase,'END')
    assert.deepEqual(s.offers,[])
  } else {
    assert.equal(s.phase,'RELIC_PICK')
    assert.equal(new Set(s.offers).size,3)
    assert.equal(step(s,'PICK',{id:s.offers[0]}).act,act+1)
  }
}
s=fixture([],{demo:true})
s.p[1].hp=1
s=hit(s)
assert.deepEqual([s.phase,s.winner,s.offers],['END',0,[]])
console.log('PASS Catalyst expiry, clock feedback, story/daily finales and demo')
for(let level=1;level<=10;level++)assert.equal(game({level}).level,level)
let p=restore('bad',1)
assert.equal(p.version,1)
for(const invalid of [{},{p:[]},{...game(),p:[{hp:-3}]},{...game(),gold:NaN}])
  assert.equal(restore(JSON.stringify({...p,run:invalid}),1).run,null)
assert.deepEqual(restore(JSON.stringify({...p,run:game()}),1).run,game())
p=checkIn(p,'2026-12-18')
for(const d of ['2026-12-18','2026-12-17'])assert.deepEqual(checkIn(p,d),p)
assert.equal(checkIn(p,'2026-12-25').checks,2)
assert(!reviewDue(p,200000000)&&reviewDue(p,300000000))
assert(!reviewDue({...p,lastReview:290000000},300000000))
console.log('PASS daily, progression, demo, save recovery, check-in, review cooldown')
const rates=curves()
rates.forEach(([r,w],i)=>{
  console.log('Act',i+1,'500 seeds per strategy, random',r+'%, probability',w+'%')
  assert(w-r>=20)
})
assert(rates[0][1]>=75&&rates[0][1]<=95&&rates[3][1]>=30&&rates[3][1]<=65)
console.log('PASS balance gates')
