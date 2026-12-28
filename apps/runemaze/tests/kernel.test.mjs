import assert from 'node:assert/strict'
import * as E from '../src/core/engine.js'
import {shapes,towers,relics} from '../src/core/data.js'
assert.equal(Object.keys(shapes).length,10)
assert.equal(Object.keys(towers).length,12)
assert.equal(relics.length,18)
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
  for(let t of s.towers.slice().sort((a,b)=>Number(b.id==='prism')-Number(a.id==='prism')))E.upgrade(s,t)
  assert.ok(E.startWave(s))
  for(let i=0;s.phase==='wave'&&i<18000;i++)E.tick(s,1/60)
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
 assert.equal(E.sell(run,unit),false)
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
assert.ok(E.reroll(replay));assert.ok(!E.reroll(replay));assert.ok(E.undo(replay))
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
