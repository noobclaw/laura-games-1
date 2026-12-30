import assert from 'node:assert/strict'
import * as E from '../src/core/engine.js'
import {shapes,towers,relics,vitals} from '../src/core/data.js'
assert.equal(Object.keys(shapes).length,10)
assert.equal(Object.keys(towers).length,12)
assert.equal(relics.length,24)
for(const shape of Object.values(shapes)){
 let a=shape
 for(let i=0;i<4;i++)a=E.rotateBlock(a)
 assert.deepEqual(a,shape)
}
for(const raw of ['{','null','{"stage":null,"best":-8,"seals":"?"}']){
 let p=E.readSave(raw)
 assert.equal(p.stage,1);assert.equal(p.best,0);assert.equal(p.seals,0)
}
function distance(s,start){
 let seen=new Set([String(start)]),q=[[...start,0]]
 for(const [x,y,n] of q){
  if(String([x,y])===String(s.core))return n
  for(let p of [[x+1,y],[x-1,y],[x,y+1],[x,y-1]]){
   if(!seen.has(String(p))&&s.grid[p[1]]?.[p[0]]===0){seen.add(String(p));q.push([...p,n+1])}
  }
 }
}
function encounter(stage=3){
 const s=E.create({stage})
 s.wave=s.waves-1
 E.startWave(s);E.tick(s,1/60);s.timer=100
 return s
}
{
 const s=encounter(),boss=s.units[0]
 boss.walk=boss.path.length-1.001
 E.tick(s,.02)
 assert.equal(s.hp,8);assert.ok(s.events.some(e=>e.kind==='boss_leak'))
}
{
 const s=encounter(),boss=s.units[0]
 boss.hp=boss.max/2
 for(let i=0;i<3;i++)s.units.push({...boss,boss:false,id:'mender',heal:i*.1})
 for(let i=0;i<30;i++)E.tick(s,1/60)
 assert.equal(boss.hp,boss.max*.5+boss.max*.015)
}
{
 const s=E.create()
 s.grid[1][4]=1;E.build(s,'blade',4,1)
 E.startWave(s);s.towers[0].cd=1;E.tick(s,.01)
 const a=s.units[0]
 Object.assign(a,{hp:1000,speed:0,walk:3,y:3})
 const far={...a,walk:9,y:9},justBeyond={...a,walk:5.1,y:5.1},bounce={...a,x:5,y:4,walk:4}
 s.units.push(far,justBeyond,bounce)
 s.towers[0].cd=0;E.tick(s,.01)
 assert.equal(far.hp,1000);assert.equal(justBeyond.hp,1000);assert.ok(a.hp<1000&&bounce.hp<1000)
 assert.ok(s.towers[0].damage>0)
}
for(const [stage,event] of [[3,'charge'],[6,'pulse'],[9,'fission'],[12,'rally']]){
 const s=encounter(stage),b=s.units[0]
 if(stage===9)b.hp=b.max/2
 if(stage===6)s.towers.push({id:'spark',cx:1,cy:5,stats:{damage:0}})
 for(let i=0;i<400;i++)E.tick(s,1/60)
 assert.equal(s.events.filter(e=>e.kind===event).length,1)
 if(stage===3)assert.ok(b.shieldUntil>s.clock)
 if(stage===6)assert.ok(s.towers[0].frozenUntil>s.clock)
 if(stage===9)assert.equal(s.units.filter(u=>u.mini&&u.armor&&u.max===b.max*.18).length,2)
 if(stage===12)assert.equal(s.units.filter(u=>u.id==='swarm'&&u.immuneUntil>s.clock).length,2)
}
for(const difficulty of ['standard','heroic','mythic']){
 const s=E.create({stage:12,difficulty,hero:'bram'})
 assert.equal(s.refresh,1)
 s.wave=s.waves-1
 const before=JSON.stringify(s),mix=E.wavePreview(s)
 assert.equal(JSON.stringify(s),before)
 E.startWave(s)
 const actual=[]
 while(s.spawned<s.count){
  s.timer=0;E.tick(s,.01);actual.push(s.units.at(-1).id)
 }
 assert.deepEqual(actual,mix);assert.equal(actual[0],'colossus')
 const b=s.units[0],k=['standard','heroic','mythic'].indexOf(difficulty)
 assert.equal(b.speed,.80*[1,1.05,1.12][k])
 assert.equal(b.max,Math.round(1120*(1+.109*11)*1.19**12*[.92,1.18,1.45][k]))
}
{
 const profile=E.readSave('{"sparks":1160}')
 assert.equal(Object.keys(profile.talents).length,8)
 for(const id in profile.talents){
  for(let i=0;i<3;i++)assert.ok(E.learn(profile,id))
  assert.ok(!E.learn(profile,id))
 }
 assert.equal(profile.sparks,0)
 const s=E.create({talents:profile.talents,mode:'endless'})
 E.refundTalents(profile);assert.equal(profile.sparks,1160)
 assert.deepEqual([s.gold,s.hp,s.refresh,s.draftRerolls],[191,22,5,3])
 for(let i=0;i<2;i++)assert.ok(E.keystone(s,i,2))
 assert.equal(s.gold,169);assert.equal(s.keystonesLeft,0);assert.ok(!E.keystone(s,2,2))
 assert.ok(E.undo(s));assert.equal(s.gold,180)
 assert.ok(E.build(s,'spark',0,2))
 const raw=E.serializeRun(s),hint=E.bestHint(s)
 assert.equal(E.serializeRun(s),raw);assert.deepEqual(E.restoreRun(raw),s)
 assert.ok(E.placeBlock(s,hint.i,hint.x,hint.y,hint.r))
 assert.ok(hint.deltaSteps>=2)
 assert.equal(E.restoreRun('{'),null)
 assert.equal(E.localDay(new Date(2026,0,2,23,55)),'2026-01-02')
}
console.log('PASS boss leak, menders, blade, 4 skills, preview, difficulty, talents, keystones, save, hint, local date')
let maxMs=0,total=0,times=[]
for(let seed=1;seed<=1000;seed++){
 let s=E.create({stage:1+seed%12,seed})
 let [x,y]=s.spawns[0]
 s.hand.unshift({id:'O'})
 assert.equal(E.previewBlock(s,0,x,y,0).valid,false)
 let i=seed%8,j=1+seed%9
 while(!E.previewBlock(s,0,i,j,0).valid){i=(i+1)%8;if(!i)j=1+j%10}
 let before=JSON.stringify(s)
 let t=performance.now(),p=E.previewBlock(s,0,i,j,0),ms=performance.now()-t
 times.push(ms);total+=ms;maxMs=Math.max(maxMs,ms)
 assert.equal(JSON.stringify(s),before)
 assert.ok(p.new2x2Pads.some(a=>String(a)===String([i,j])))
 assert.ok(E.placeBlock(s,0,i,j,0))
 s.spawns.forEach((a,k)=>assert.equal(p.pathsBySpawn[k].length-1,distance(s,a)))
 assert.ok(E.undo(s));assert.equal(JSON.stringify(s),before)
 s.hand[0]={id:'DOT'}
 for(let u=0;u<9;u++)s.grid[6][u]=u===x?0:1
 assert.equal(E.previewBlock(s,0,x,6,0).reason,'SEALED')
}
times.sort((a,b)=>a-b)
console.log('1000 seeds, preview mean / p99 / max ms',total/1000,times[989],maxMs)
assert.ok(times[989]<1)
let test=E.create()
assert.ok(E.placeBlock(test,0,4,4,0))
let initial=test.gold
assert.ok(E.build(test,'solar',4,4))
assert.equal(E.undo(test),false)
assert.ok(E.sell(test,test.towers[0]))
assert.equal(test.gold,initial)
assert.ok(E.undo(test))
for(let stage=1;stage<=12;stage++){
 const s=E.create({stage})
 let placed=0,kills=0
 for(let wave=1;wave<=s.waves;wave++){
  assert.equal(s.phase,'build')
  // Search a sample of legal placements, reward longer paths and dense bends.
  let best=-1,move
  for(let i=0;i<s.hand.length;i++)for(let y=1;y<11;y+=2)for(let x=1;x<8;x++){
   let p=E.previewBlock(s,i,x,y,wave%4)
   if(p.valid){
    let score=p.deltaSteps*5+p.new2x2Pads.length-Math.abs(4-x)*.2
    if(score>best){best=score;move=[i,x,y,wave%4]}
   }
  }
  if(move){assert.ok(E.placeBlock(s,...move));placed++}
  let candidates=[]
  s.grid.forEach((row,y)=>row.forEach((v,x)=>{
   if(v===1)candidates.push([x,y,s.paths.flat().filter(([a,b])=>Math.hypot(a-x,b-y)<2.95).length])
  }))
  candidates.sort((a,b)=>b[2]-a[2])
  const plan=['solar','frost','prism','arc','solar','blight','prism','arc']
  for(let [x,y,n] of candidates){
   if(n>=2&&s.towers.length<plan.length)E.build(s,plan[s.towers.length],x,y)
  }
  // Put long-range finishers near the core on split routes.
  for(let [x,y] of candidates.slice().sort((a,b)=>b[1]-a[1])){
   if(y>=9&&wave>4&&s.towers.length<13)E.build(s,'prism',x,y)
  }
  for(let t of s.towers.slice().sort((a,b)=>Number(b.id==='prism')-Number(a.id==='prism')))E.upgrade(s,t,'A')
  assert.ok(E.startWave(s))
  for(let i=0;s.phase==='wave'&&i<18000;i++){
   E.tick(s,1/60)
   if(s.phase!=='wave'||!s.units.length)continue
   const front=s.units.slice().sort((a,b)=>a.path.length-a.walk-(b.path.length-b.walk))[0]
   if(front.walk>3&&s.cooldowns.surge<=0&&s.units.length>=3)E.cast(s,'surge',Math.round(front.x),Math.round(front.y))
   if(s.cooldowns.meteor<=0&&(front.walk>=front.path.length-3||s.units.length>=4||front.boss&&front.walk>3))
    E.cast(s,'meteor',Math.round(front.x),Math.round(front.y))
  }
  if(s.phase==='draft'){
   assert.equal(new Set(s.choices).size,3)
   E.choose(s,s.choices[0])
  }
  assert.notEqual(s.phase,'loss','stage '+stage+' wave '+wave)
 }
 kills=s.towers.reduce((n,t)=>n+t.kills,0)
 assert.equal(s.phase,'win');assert.ok(placed&&kills>0)
 console.log({stage,placed,kills,hp:s.hp})
}


for(const id of Object.keys(towers)){
 const run=E.create()
 // The first hand always has the L. Fill out its open side using the same placement API.
 run.hand.push({id:'I2',rune:'CRYO'})
 assert.ok(E.placeBlock(run,0,4,4))
 assert.ok(E.placeBlock(run,run.hand.length-1,5,4))
 assert.equal(E.find2x2Pads(run.grid).length,2)
 assert.ok(E.build(run,id,4,4),id)
 let unit=run.towers[0]
 assert.equal(E.refund(run,unit),towers[id].cost)
 if(unit.size===2){
  assert.equal(E.towerAt(run,5,5),unit)
  assert.equal(E.canBuild(run,'spark',5,5),false)
 }
 const stats=E.stats(run,unit)
 assert.ok(stats.marks.includes('DMG')&&stats.marks.includes('PYRO'))
 const before=run.gold
 E.startWave(run)
 assert.equal(E.undo(run),false)
 assert.equal(E.sell(run,{...unit}),false)
 const trade=structuredClone(run);trade.gold+=400
 assert.ok(E.sell(trade,trade.towers[0]))
 assert.ok(E.build(trade,id,4,4))
 assert.ok(E.upgrade(trade,trade.towers[0]))
 let observed=new Set()
 for(let n=0;n<3600&&run.phase==='wave';n++){
  E.tick(run,1/60)
  for(let e of run.events)observed.add(e.kind)
  run.events.length=0
 }
 assert.equal(run.phase,'build')
 if(id==='beacon')assert.equal(run.gold,before+34+stats.income)
 else assert.ok(observed.has(id),id)
 if(id==='railgun')assert.ok(observed.has('lock'))
 if(id==='caldera')assert.ok(observed.has('impact'))
 assert.equal(E.refund(run,unit),Math.floor(towers[id].cost*.8))
}
const replay=E.create({seed:45})
const old=JSON.stringify(replay)
assert.equal(replay.refresh,2)
assert.ok(E.reroll(replay));assert.ok(E.reroll(replay));assert.equal(replay.refresh,0)
assert.ok(E.reroll(replay));assert.equal(replay.gold,140)
for(let i=0;i<3;i++)assert.ok(E.undo(replay))
assert.equal(JSON.stringify(replay),old)
assert.deepEqual(E.create({mode:'daily',date:'2026-12-27'}),E.create({mode:'daily',date:'2026-12-27',seed:9876}))
assert.ok(E.create({hero:'lyra'}).hand.every(c=>c.rune&&['DOT','I2','L'].includes(c.id)))
const dual=E.create({stage:4})
dual.grid[0][0]=dual.grid[0][2]=1
dual.hand[0]={id:'DOT'}
assert.equal(E.previewBlock(dual,0,1,1).reason,'SEALED')
assert.ok(distance(dual,dual.spawns[1])>0)
const empty=E.create()
while(empty.phase==='build'){
 E.startWave(empty)
 for(let n=0;n<4000&&empty.phase==='wave';n++)E.tick(empty,1/60)
 if(empty.phase==='draft')E.choose(empty,empty.choices[0])
}
assert.equal(empty.phase,'loss')
console.log('12 tower combat checks, isolated portal seal, daily, refresh, undefended loss passed')

// A draft checkpoint must preserve both choices and the deterministic redraw.
{
 const s=E.create({talents:{relic_insight:1}})
 s.wave=1;s.hp=s.maxHP=40
 E.startWave(s)
 while(s.phase==='wave')E.tick(s,1/60)
 assert.equal(s.phase,'draft')
 const clone=E.restoreRun(E.serializeRun(s))
 assert.deepEqual(clone.choices,s.choices)
 assert.ok(E.rerollDraft(clone));assert.ok(E.rerollDraft(s))
 assert.deepEqual(clone.choices,s.choices);assert.ok(!E.rerollDraft(s))
 assert.ok(E.choose(clone,clone.choices[0]))
 assert.equal(clone.phase,'build')
}
for(const [tier,payout] of [['standard',5],['heroic',7],['mythic',9]]){
 const s=E.create({difficulty:tier})
 E.startWave(s)
 while(s.phase==='wave')E.tick(s,1/60)
 assert.equal(s.sparks,payout)
}
{
 const s=E.create({stage:12})
 const hint=E.bestHint(s)
 for(const [i] of s.hand.entries())for(let r=0;r<4;r++)for(let y=0;y<13;y++)for(let x=0;x<9;x++){
  const p=E.previewBlock(s,i,x,y,r)
  if(p.valid)assert.ok(p.deltaSteps<hint.deltaSteps||
   p.deltaSteps===hint.deltaSteps&&p.new2x2Pads.length<=hint.new2x2Pads.length)
 }
}
console.log('PASS draft round trip, limited redraw, tier spark payouts, exhaustive hint score and fusion tie-break')

import {enemies} from '../src/core/data.js'
assert.equal(new Set(enemies).size,10)
const worlds=Array.from({length:12},(_,i)=>E.create({stage:i+1}))
assert.equal(new Set(worlds.map(s=>JSON.stringify(s.grid))).size,12)
for(const s of worlds){
 assert.ok(s.chests.length&&Object.values(s.floor).includes('HIGH'))
 for(const path of s.paths)for(const [x,y] of path)assert.equal(s.grid[y][x],0)
 s.hand=[{id:'DOT'}]
 s.grid.forEach((row,y)=>row.forEach((v,x)=>{if(v===3)assert.ok(!E.previewBlock(s,0,x,y).valid)}))
}
{
 const s=E.create()
 s.hand=['SPIKED','CONDUIT','VAULT'].map(trait=>({trait,id:'DOT'}))
 assert.equal(s.energy,2)
 for(let i=0;i<2;i++)assert.ok(E.placeBlock(s,0,3,i))
 assert.equal(s.energy,0);assert.equal(s.gold,155)
 assert.ok(E.placeBlock(s,0,3,2));assert.equal(s.gold,140)
 assert.ok(E.undo(s));assert.equal(s.gold,155);assert.ok(E.placeBlock(s,0,3,2))
 assert.ok(E.build(s,'spark',3,2))
 const t=s.towers[0]
 assert.equal(E.stats(s,t).cd,towers.spark.cooldown/1.12)
 s.floor['3,2']='HIGH';assert.equal(E.stats(s,t).range,2.7*1.2)
 E.startWave(s);t.cd=100;E.tick(s,.1)
 assert.ok(s.units[0].hp<s.units[0].max)
 assert.ok(!E.placeBlock(s,-1,1,1))
 assert.ok(E.cast(s,'surge',4,0));assert.equal(s.cooldowns.surge,24)
 assert.ok(s.units[0].stun>=2.2&&t.surgeUntil>s.clock)
 assert.ok(E.cast(s,'meteor',4,0));assert.equal(s.cooldowns.meteor,22)
 assert.ok(!E.cast(s,'meteor',4,0));assert.ok(!E.earlyWave(s))
 for(let i=0;i<30;i++)E.tick(s,1/60)
 assert.ok(s.cooldowns.meteor<21.45)
 s.spawned=s.count
 const g=s.gold,c=s.cooldowns.surge
 assert.ok(E.earlyWave(s));assert.equal(s.gold,g+10);assert.equal(s.cooldowns.surge,c-3)
 assert.equal(s.wave,2)
}
for(const id in towers)for(const branch of ['A','B']){
 const s=E.create();s.gold=900
 s.hand=[{id:'O'}];assert.ok(E.placeBlock(s,0,3,3))
 assert.ok(E.build(s,id,3,3));const t=s.towers[0]
 assert.ok(E.upgrade(s,t));assert.ok(!E.upgrade(s,t));assert.ok(E.upgrade(s,t,branch))
 assert.equal(t.branch,branch);assert.ok(!E.upgrade(s,t,branch))
 E.startWave(s);for(let i=0;i<500;i++)E.tick(s,1/60)
 if(id!=='beacon')assert.ok(t.damage>0,id)
}
console.log('PASS stage 3 maps, economy, active spells and 24 specializations')

// Minimal, deterministic encounters with real spawns and weapons.
function sandbox(ids,weapon,branch){
 const s=E.create();s.gold=5000
 if(weapon){
  s.hand=[{id:'O'}]
  assert.ok(E.placeBlock(s,0,2,1))
  assert.ok(E.build(s,weapon,2,1))
  if(branch){E.upgrade(s,s.towers[0]);E.upgrade(s,s.towers[0],branch)}
 }
 E.startWave(s);s.lineup=ids;s.count=ids.length
 if(weapon)s.towers[0].cd=1
 for(const id of ids){s.timer=0;E.tick(s,.001);assert.equal(s.units.at(-1).id,id)}
 for(const u of s.units)Object.assign(u,{walk:1,hp:10000,max:10000})
 if(weapon)s.towers[0].cd=0
 return s
}
for(const [id,status,type] of [['solar',{chill:1},'melt'],['frost',{burn:1},'melt'],
 ['arc',{chill:1},'conduct'],['solar',{stacks:3,poison:2,acid:{id:'blight'}},'toxic'],['prism',{stun:1},'echo']]){
 const s=sandbox(['shield','grunt'],id)
 const [a,b]=s.units
 Object.assign(a,status);a.walk=1.4
 E.tick(s,.01)
 assert.ok(s.events.some(e=>e.kind==='reaction'&&e.type===type),type)
 assert.ok(b.hp<10000)
 if(type==='echo')assert.equal(b.hp,10000-.45*5)
 if(type==='conduct'){assert.equal(a.shred,.6);assert.equal(a.shredUntil,s.clock+4)}
 if(type==='toxic')assert.equal(a.stacks,0)
}
{
 const s=E.create({stage:4})
 s.hand=[{id:'DOT'}];assert.ok(E.placeBlock(s,0,1,1))
 E.startWave(s);E.tick(s,.01)
 const u=s.units[0]
 assert.equal(u.id,'wisp');assert.deepEqual(u.path[0],s.spawns[0])
 assert.equal(s.grid[Math.round(u.path[1][1])][Math.round(u.path[1][0])],1)
 assert.deepEqual(u.path.at(-1),s.core)
 assert.ok(u.path.length<s.paths[0].length)
}
{
 const s=sandbox(enemies)
 const find=id=>s.units.find(u=>u.id===id)
 const a=find('sapper'),b=find('grunt'),c=find('phantom')
 a.chill=b.chill=1;c.hp=4000;c.stun=.5
 E.tick(s,.1)
 assert.ok(Math.abs(a.walk-1-.12*a.speed)<1e-6)
 assert.ok(Math.abs(b.walk-1-.12*b.speed*.58)<1e-6)
 assert.equal(c.walk,1)
 c.stun=0;E.tick(s,.01);assert.ok(c.blinked&&c.walk>2.8)
 const prev=c.walk;E.tick(s,.01);assert.ok(c.walk-prev<.1)
 const team=sandbox(['grunt','banner'],'spark'),solo=sandbox(['grunt'],'spark')
 E.tick(team,.02);E.tick(solo,.02)
 assert.ok(Math.abs(team.towers[0].damage-.8*solo.towers[0].damage)<.001)
}
{
 const s=E.create();s.gold=1000
 s.hand=[{id:'DOT'}]
 assert.ok(E.placeBlock(s,0,7,6));assert.ok(E.build(s,'spark',7,6))
 E.startWave(s)
 const gold=s.gold
 for(let i=0;i<300&&s.chests[0].hp>0;i++)E.tick(s,.016)
 assert.ok(s.chests[0].hp<=0);assert.equal(s.grid[7][7],0);assert.equal(s.gold,gold+60)
 assert.equal(s.events.filter(e=>e.kind==='treasure').length,1)
}
{
 const s=E.create();s.gold=2000
 s.hand=[{id:'O',rune:'PYRO',trait:'VAULT'}]
 E.placeBlock(s,0,0,0)
 for(const [id,x,y] of [['beacon',1,1],['beacon',1,0],['beacon',0,1],['spark',0,0]]){
  assert.ok(E.build(s,id,x,y));E.upgrade(s,s.towers.at(-1))
 }
 const b=s.towers[0]
 assert.equal(E.stats(s,s.towers[3]).aura,1.8)
 assert.equal(E.stats(s,b).income,30)
 s.inlays['1,1']='GOLD';assert.equal(E.stats(s,b).income,39)
 E.startWave(s)
 const g=s.gold
 while(s.phase==='wave')E.tick(s,1/60)
 assert.equal(s.gold,g+34+8+39+30+30);assert.equal(s.beaconGold,99)
}
for(const [id,n] of [['tempest',11],['arc',10]]){
 const s=sandbox(Array(14).fill('grunt'),id,'A')
 E.tick(s,.01)
 const chain=s.events.find(e=>e.kind===id)
 assert.equal(chain.to.length,n)
 assert.ok(chain.to.every(([x,y])=>s.units.some(u=>u.x===x&&u.y===y)))
}
for(const [id,life] of [['caldera',3],['blight',2.2]]){
 const s=sandbox(['grunt','grunt'],id,'A')
 E.tick(s,.01)
 const pool=s.pools[0]
 assert.equal(pool.life,life)
 if(id==='caldera')assert.ok(s.pools[1].wait>pool.wait)
 else assert.ok(pool.r>1.75)
 while(!pool.landed)E.tick(s,.01)
 for(let i=0;i<life*100-3;i++)E.tick(s,.01)
 assert.ok(s.pools.includes(pool));E.tick(s,.06);assert.ok(!s.pools.includes(pool))
}
console.log('PASS real reactions, sky shortcut, banner, sapper, phantom, chests, vault, beacon, chains, timed pools')

// Pin mechanical differences, in addition to the full campaign and rendering checks.
function duel(id,b,n=2){
 const s=sandbox(Array(n).fill('grunt'),id,b)
 const [t]=s.towers
 t.stats.crit=0
 for(const u of s.units){u.speed=0;u.armor=0;u.chill=u.burn=0}
 return {s,t,a:t.stats,u:s.units[0],v:s.units[1],step:(dt=.01)=>E.tick(s,dt)}
}
{
 const A=duel('spark','A'),B=duel('spark','B')
 assert.equal(A.a.shots,3);assert.equal(A.a.cd,.36/1.2)
 A.step();A.step(.056);A.step(.056)
 assert.equal(A.s.events.filter(e=>e.kind==='spark').length,3)
 assert.equal(B.a.range,2.7*1.45)
 assert.equal(E.stats(B.s,B.t).crit,.55)
 B.u.armor=.5;B.step();assert.equal(B.t.damage,B.a.damage*2*.75)
}
{
 const A=duel('solar','A'),B=duel('solar','B')
 for(const run of [A,B]){
  run.v.path=Array(16).fill([1,1])
  run.step()
 }
 assert.equal(A.v.burn,-.01);assert.equal(B.v.burn,2)
 const d=A.u.hp
 A.step(.05);assert.ok(Math.abs(d-A.u.hp-29.3)<.001)
}
{
 const A=duel('frost','A'),B=duel('frost','B')
 A.step();B.step()
 assert.ok(A.u.deep&&A.v.deep);assert.ok(B.u.chill>0&&B.v.chill===-.01)
 assert.equal(B.a.range,2.35*1.55);assert.equal(B.a.damage,A.a.damage*2.5)
 const before=A.u.walk;A.u.speed=1;A.step(.1)
 assert.ok(Math.abs(A.u.walk-before-.042)<1e-6)
}
{
 const B=duel('arc','B');B.step()
 assert.equal(B.u.stun,.55)
 assert.ok(Math.abs(10000-B.u.hp-B.a.damage*1.55)<1e-7)
}
{
 const A=duel('prism','A'),B=duel('prism','B')
 B.step();assert.ok(B.u.hp<10000&&B.v.hp<10000)
 for(let i=0;i<25;i++)A.step(.1)
 assert.equal(A.t.ramp,3.6)
}
{
 const A=duel('blight','A'),B=duel('blight','B')
 for(const r of [A,B]){r.step();r.step(.25)}
 assert.equal(A.u.stacks,4);assert.equal(B.u.shred,.8);assert.ok(B.u.hp<A.u.hp)
}
{
 const A=duel('blade','A',4),B=duel('blade','B')
 for(const [i,u] of A.s.units.entries())u.path=Array(9).fill([[4,1],[4,2],[5,3],[6,4]][i])
 A.step();assert.equal(A.s.events.find(e=>e.kind==='blade').to.length,4)
 B.u.hp=4000;B.step();assert.ok(Math.abs(4000-B.u.hp-1.6*B.a.damage)<.001)
}
{
 const A=duel('railgun','A'),B=duel('railgun','B')
 A.u.boss=true
 for(const r of [A,B]){r.step();r.step(.23)}
 assert.equal(A.u.shred,.8)
 assert.ok(Math.abs(10000-A.u.hp-A.a.damage*2.6)<.001)
 assert.ok(B.s.pools[0].line);B.step();assert.ok(B.u.burn>0)
}
{
 const B=duel('caldera','B')
 B.step();B.step(.39)
 assert.equal(B.s.pools[0].r,2.5)
 assert.ok(B.u.mudUntil>B.s.clock)
}
{
 const A=duel('tempest','A'),B=duel('tempest','B')
 A.step();assert.equal(A.u.stun,.5)
 B.u.chill=1;B.step()
 assert.equal(B.a.damage,A.a.damage*1.65)
 assert.equal(B.u.shred,.6)
}
{
 const A=duel('cauldron','A'),B=duel('cauldron','B')
 A.u.hp=1;A.step();assert.ok(A.v.stacks>=3)
 B.u.shieldUntil=5;B.step()
 assert.equal(B.u.shieldUntil,0);assert.equal(B.a.cd,A.a.cd/1.8)
}
for(const b of ['A','B']){
 const s=E.create();s.gold=1000
 s.hand=[{id:'I2'}];E.placeBlock(s,0,3,1)
 E.build(s,'beacon',3,1);E.build(s,'spark',3,2)
 const [tower,spark]=s.towers
 E.upgrade(s,tower);E.upgrade(s,tower,b)
 if(b==='A'){assert.equal(spark.stats.aura,1.32);assert.equal(spark.stats.crit,.2)}
 else {
  assert.equal(tower.stats.income,90)
  E.startWave(s);const gold=s.gold
  for(let i=0;i<170&&s.gold===gold;i++)E.tick(s,.016)
  assert.equal(s.gold,gold+4)
 }
}
console.log('PASS mechanical branch comparisons and gold mint payouts')

// Open a shortcut in a real BFS detour. A moving unit keeps its walk index
// on the old path, while the next spawn uses the newly cleared tile.
{
 const s=E.create()
 s.chests=[{x:4,y:2,hp:1}]
 s.grid[2][4]=2
 s.hand=[{id:'DOT'}]
 assert.ok(E.placeBlock(s,0,3,3));assert.ok(E.build(s,'spark',3,3))
 const old=s.paths[0]
 assert.ok(old.length>13)
 E.startWave(s);E.tick(s,.01)
 const u=s.units[0]
 assert.equal(u.path,old);assert.equal(s.paths[0].length,13)
 assert.deepEqual(s.paths[0][2],[4,2])
 assert.ok(u.path.every(([x,y])=>!s.grid[y][x]))
 s.timer=0;E.tick(s,.01)
 assert.equal(s.units[1].path,s.paths[0])
}
// A nearer chest only takes priority after a deliberate manual focus.
{
 const s=sandbox(['grunt'],'spark'),u=s.units[0],t=s.towers[0]
 const old=u.path
 s.chests=[{x:2,y:0,hp:1}]
 s.grid[0][2]=2
 E.tick(s,.01)
 assert.ok(u.hp<10000);assert.equal(s.chests[0].hp,1)
 s.chests[0].focus=true;t.cd=0
 E.tick(s,.01)
 assert.equal(s.grid[0][2],0);assert.equal(s.chests[0].focus,false)
 assert.equal(u.path,old);assert.notEqual(s.paths[0],old)
 assert.equal(s.paths[0].length,distance(s,s.spawns[0])+1)
 assert.ok(s.paths[0].every(([x,y])=>!s.grid[y][x]))
}
{
 const s=sandbox(['wisp','grunt'],'caldera','B'),[fly,ground]=s.units
 s.towers[0].cd=10;s.traits['3,1']='SPIKED'
 for(const lava of [true,false])s.pools.push({t:s.towers[0],x:4,y:1,lava,r:2,life:3,wait:0,pulse:0})
 assert.equal(fly.flying,true)
 E.tick(s,.1)
 assert.equal(fly.hp,10000);assert.ok(!fly.mudUntil&&fly.burn<0)
 assert.ok(ground.hp<9900&&ground.mudUntil>s.clock)
}
{
 const {s,u,t,step}=duel('solar',null,1)
 u.chill=1.8;step()
 assert.equal(u.chill,.6);assert.equal(s.reactions,1)
 assert.ok(Math.abs(10000-u.hp-30-4*1.2)<1e-6)
 u.chill=1.8;t.cd=0;step(.2)
 assert.equal(s.reactions,1);assert.ok(u.chill>1)
 step(.61);assert.equal(s.reactions,2)
}
for(const [stage,hp,armor,speed] of [[3,760,.28,.88],[6,960,.2,.74],[9,820,.12,.96],[12,1120,.24,.8]]){
 const s=encounter(stage),b=s.units[0]
 assert.deepEqual(vitals[b.id],[hp,armor,speed])
 assert.equal(b.armor,armor);assert.equal(b.speed,speed)
 if(stage===12){
  for(let i=0;i<4;i++){b.skillAt=0;E.tick(s,.01)}
  assert.equal(s.units.filter(u=>u.rallied).length,4)
 }
 s.units=[];s.spawned=s.count;E.tick(s,.01)
 assert.equal(s.phase,'win');assert.deepEqual(s.choices,[])
}
{
 const s=sandbox(['grunt'],'railgun'),[t]=s.towers,[u]=s.units
 t.cd=10;u.speed=0;u.y=1
 for(const [i,p] of [[2,1],[2,2],[1,1],[2,0]].entries()){
  s.traits[p]='CONDUIT'
  assert.equal(E.stats(s,t).conduit,.12*Math.min(i+1,3))
 }
 for(const [i,p] of [[4,0],[4,2],[3,1],[5,1]].entries()){
  s.traits[p]='SPIKED'
  const hp=u.hp;E.tick(s,.1)
  assert.ok(Math.abs(hp-u.hp-1.4*Math.min(i+1,3))<1e-6)
 }
 u.hp=.1;E.tick(s,.1);assert.equal(s.totalKills,1);assert.equal(s.thorns.kills,1)
}
for(const id of ['meteor','surge']){
 const s=sandbox(['grunt','grunt'])
 for(const u of s.units)u.hp=5
 assert.ok(E.cast(s,id,4,1));E.tick(s,.34)
 assert.equal(s.totalKills,2);assert.equal(E.restoreRun(E.serializeRun(s)).totalKills,2)
}
{
 const s=sandbox(['grunt','grunt'],'solar')
 for(const u of s.units){u.hp=5;u.chill=1}
 E.tick(s,.01);assert.equal(s.totalKills,2);assert.equal(s.reactions,1)
}
{
 const s=sandbox(['phantom']),[u]=s.units
 u.hp=5;u.walk=u.path.length-3.2
 E.tick(s,.01);assert.equal(u.walk,u.path.length-3);assert.equal(s.hp,s.maxHP)
}
{
 const s=E.create();s.gold=999
 for(const [id,x] of [['spark',0],['frost',1],['solar',2],['arc',3],['prism',5]]){
  s.grid[2][x]=1;E.build(s,id,x,2)
 }
 const prism=s.towers.pop(),spark=s.towers[0]
 s.relics=['elemental_harmony','chameleon_stone']
 assert.equal(E.stats(s,spark).element,'CRYO')
 assert.equal(E.stats(s,spark).damage,5) // Inherited ice cannot also count as physical.
 s.towers.push(prism);assert.equal(E.stats(s,spark).damage,6.25)
}
{
 const s=E.create();E.startWave(s)
 for(let i=0;i<3;i++){s.timer=0;E.tick(s,.01)}
 assert.ok(!E.canCall(s));s.timer=0;E.tick(s,.01)
 const gold=s.gold;assert.ok(E.earlyWave(s));assert.equal(s.gold,gold+14)
 for(let i=0;i<130;i++)E.tick(s,.01)
 assert.equal(s.units.filter(u=>u.wave===1).length,6)
 assert.equal(E.callBonus({count:40,spawned:22}),30)
}
{
 const {s,u,step}=duel('blight','B')
 step();step(.25);assert.ok(u.corrodedUntil>s.clock)
 const hp=u.hp;E.cast(s,'surge',4,1)
 assert.ok(Math.abs(hp-u.hp-14*1.18*1.2*1.25)<1e-6)
}
{
 const {t,u,step}=duel('railgun','B',1)
 u.speed=2.85;step();const y=t.lock.y
 step(.14);assert.ok(t.lock.y>y)
 const aim=t.lock.y;step(.04);assert.equal(t.lock.y,aim)
 step(.05);assert.ok(u.hp<10000)
}
console.log('PASS chest routes and priority, flying immunity, Melt, bosses, stacks, kills, blink, Harmony, early waves, corrosion, rail tracking')
