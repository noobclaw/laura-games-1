import {shapes,runes,buffs,relics,targets,towers,enemies,bosses,maps} from './data.js'
export function readSave(raw){
 let a
 try{a=JSON.parse(raw)}catch{}
 const n=(key,lo,hi,def=lo)=>Number.isInteger(a?.[key])&&a[key]>=lo&&a[key]<=hi?a[key]:def
 return {stage:n('stage',1,12),best:n('best',0,1e7),seals:n('seals',0,7),theme:n('theme',0,n('seals',0,7)),
  tutorial:a?.tutorial===true,lang:typeof a?.lang==='string'?a.lang:'en',
  music:n('music',0,100,36),sfx:n('sfx',0,100,65),reduced:a?.reduced===true,
  installed:n('installed',1,Date.now(),Date.now()),review:n('review',0,Date.now()),
  day:typeof a?.day==='string'?a.day:''}
}
// Mulberry32, cursor belongs to the run.
function random(s){
 let t=s.seed=(s.seed+0x6D2B79F5)>>>0
 t=Math.imul(t^t>>>15,t|1)
 t^=t+Math.imul(t^t>>>7,t|61)
 return ((t^t>>>14)>>>0)/4294967296
}
function pick(s,a){return a[Math.floor(random(s)*a.length)]}
export function rotateBlock(shape){
 const h=Math.max(...shape.map(p=>p[1]))
 return shape.map(([x,y])=>[h-y,x])
}
export function cells(id,x,y,r=0){
 let shape=shapes[id]
 for(let i=0;i<r%4;i++)shape=rotateBlock(shape)
 return shape.map(([a,b])=>[x+a,y+b])
}
export function find2x2Pads(grid){
 let pads=[]
 for(let y=0;y<12;y++)for(let x=0;x<8;x++)
  if(grid[y][x]===1&&grid[y+1][x]===1&&grid[y][x+1]===1&&grid[y+1][x+1]===1)pads.push([x,y])
 return pads
}
// One reverse breadth-first traversal gives exact distances for all portals.
const nextCell=new Int16Array(117),queue=new Int16Array(117)
const neighbors=Array.from({length:117},(_,i)=>[i-9,i+9,i-1,i+1].filter(j=>j>=0&&j<117&&Math.abs(i%9-j%9)<=1))
function solve(s,grid){
 const next=nextCell,q=queue
 next.fill(-1)
 const end=s.core[1]*9+s.core[0]
 next[end]=q[0]=end
 let tail=1
 for(let head=0;head<tail;head++){
  const i=q[head]
  for(const j of neighbors[i]){
   if(next[j]!==-1||grid[Math.floor(j/9)][j%9])continue
   next[j]=i;q[tail++]=j
  }
 }
 return s.spawns.map(([x,y])=>{
  let path=[],j=y*9+x
  if(next[j]<0)return path
  while(j!==end){path.push([j%9,Math.floor(j/9)]);j=next[j]}
  path.push(s.core)
  return path
 })
}
function deal(s){
 const pool=s.hero==='lyra'?['DOT','I2','L']:Object.keys(shapes)
 if(s.hero==='bram')pool.push('O','T','L','O','T','L')
 s.hand=Array.from({length:has(s,'twin_draft')?4:3},()=>({
  id:pick(s,pool),rune:s.hero==='lyra'||random(s)<.35?pick(s,runes):null
 }))
}
const has=(s,key)=>s.relics.includes(key)
function prepare(s){
 s.phase='build';s.history=[];s.refresh=s.hero==='aurelia'?1:0;deal(s)
 if(s.stage===1&&s.hero==='aurelia'&&s.wave<2)s.hand[0]={id:s.wave?'I2':'L',rune:s.wave?'CRYO':'PYRO'}
}
export function reroll(s){
 if(s.phase!=='build'||!s.refresh)return false
 s.history.push({refresh:s.refresh,seed:s.seed,hand:s.hand});s.refresh--;deal(s);return true
}
export function create({stage=1,hero='aurelia',mode='campaign',seed=stage*7531,date=new Date().toISOString().slice(0,10)}={}){
 if(mode==='daily'){seed=Number(date.split('-').join(''));stage=seed%12+1}
 const chapter=Math.floor((stage-1)/3),dual=chapter===1||chapter===3
 const s={stage,hero,mode,seed,chapter,modifier:mode==='daily'?seed%3:-1,
  grid:Array.from({length:13},()=>Array(9).fill(0)),spawns:dual?[[1,0],[7,0]]:[[4,0]],core:[4,12],
  gold:155,hp:16,maxHP:16,wave:0,waves:mode==='endless'?Infinity:6+((stage-1)%3)*2+chapter,
  towers:[],relics:[],units:[],pools:[],events:[],inlays:{},floor:{},clock:0,serial:0,choices:[]}
 for(let [x,y] of maps[stage-1])s.grid[y][x]=2
 ;[[4,4],[2,5],[6,7],[3,9],[5,3]].forEach(([x,y],i)=>{
  while(s.grid[y][x]||s.floor[[x,y]])x=(x+1)%9
  s.floor[[x,y]]=buffs[i]
 })
 s.paths=solve(s,s.grid);prepare(s);return s
}
export function previewBlock(s,i,x,y,r=0){
 let result={valid:false,reason:'OCCUPIED',path:s.paths[0],pathsBySpawn:s.paths,deltaSteps:0,new2x2Pads:[]}
 if(s.phase!=='build'||!s.hand[i])return result
 let grid=s.grid.map(row=>row.slice())
 const points=cells(s.hand[i].id,x,y,r)
 for(let p of points){
  const [a,b]=p
  if(grid[b]?.[a]!==0||[s.core,...s.spawns].some(q=>q[0]===a&&q[1]===b))return result
  grid[b][a]=1
 }
 const paths=solve(s,grid)
 if(paths.some(p=>!p.length))return {...result,reason:'SEALED'}
 // Only four potential pad origins can touch each newly placed cell.
 const pads=[]
 const checked=new Set()
 for(const [a,b] of points)for(let y=Math.max(b-1,0);y<=Math.min(11,b);y++)
  for(let x=Math.max(a-1,0);x<=Math.min(7,a);x++){
   let index=y*9+x
   if(!checked.has(index)&&grid[y][x]===1&&grid[y][x+1]===1&&grid[y+1][x]===1&&grid[y+1][x+1]===1){
    checked.add(index);pads.push([x,y])
   }
  }
 return {valid:true,reason:null,path:paths[0],pathsBySpawn:paths,
  deltaSteps:paths.reduce((n,p,j)=>n+p.length-s.paths[j].length,0),
  new2x2Pads:pads}
}
export function placeBlock(s,i,x,y,r=0){
 let p=previewBlock(s,i,x,y,r)
 if(!p.valid)return false
 let [card]=s.hand.splice(i,1),points=cells(card.id,x,y,r)
 for(const [a,b] of points){s.grid[b][a]=1;if(card.rune)s.inlays[[a,b]]=card.rune}
 s.history.push({points,i,card,paths:s.paths});s.paths=p.pathsBySpawn
 return true
}
export function towerAt(s,x,y){
 return s.towers.find(t=>x>=t.x&&y>=t.y&&x<t.x+t.size&&y<t.y+t.size)
}
export function undo(s){
 let m=s.history.at(-1)
 if(s.phase!=='build'||!m)return false
 if(m.hand){
  s.history.pop();s.hand=m.hand;s.seed=m.seed;s.refresh=m.refresh
  return true
 }
 if(m.points.some(p=>towerAt(s,...p)))return false
 s.history.pop();s.hand.splice(m.i,0,m.card);s.paths=m.paths
 for(let [x,y] of m.points){s.grid[y][x]=0;delete s.inlays[[x,y]]}
 return true
}
export function footprint(size,x,y){return cells(size===2?'O':'DOT',x,y)}
export function canBuild(s,id,x,y){
 const d=towers[id]
 return s.phase==='build'&&d&&s.gold>=d.cost&&footprint(d.size,x,y).every(([a,b])=>s.grid[b]?.[a]===1&&!towerAt(s,a,b))
}
export function build(s,id,x,y){
 if(!canBuild(s,id,x,y))return false
 let {size,cost}=towers[id]
 s.gold-=cost;s.towers.push({id,x,y,size,cx:x+(size-1)/2,cy:y+(size-1)/2,spent:cost,
  mode:0,level:1,kills:0,born:s.wave,cd:0,angle:0,fire:-10,ramp:1})
 return true
}
export const price=t=>Math.ceil(towers[t.id].cost*(t.level===1?.75:1.2))
export function upgrade(s,t){
 if(s.phase!=='build'||!s.towers.includes(t)||t.level>=3||s.gold<price(t))return false
 const v=price(t);s.gold-=v;t.spent+=v;t.level++;return true
}
export const refund=(s,t)=>Math.floor(t.spent*(t.born===s.wave||has(s,'full_salvage')?1:.8))
export function sell(s,t){
 if(s.phase!=='build'||!s.towers.includes(t))return false
 s.gold+=refund(s,t);s.towers.splice(s.towers.indexOf(t),1);return true
}
const near=(t,u)=>Math.hypot(t.cx-u.cx,t.cy-u.cy)
const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y)
export function stats(s,t){
 let d=towers[t.id],element=d.element
 const adjacent=s.towers.filter(u=>u!==t&&near(t,u)<=2.15)
 if(element==='physical'&&has(s,'chameleon_stone'))
  element=adjacent.map(u=>towers[u.id].element).find(e=>runes.includes(e))||element
 const marks=footprint(t.size,t.x,t.y).flatMap(p=>[s.floor[p],s.inlays[p]])
 const bonus=k=>marks.includes(k)?has(s,'rune_surge')?1.5:1:0
 // Each elemental inlay helps any mount. Matching elements focus its full power.
 const infused=runes.slice(0,5).some(k=>marks.includes(k))
 const power=infused?(has(s,'rune_surge')?1.5:1)*(marks.includes(element)?.28:.14):0
 const harmony=has(s,'elemental_harmony')&&new Set(s.towers.map(u=>towers[u.id].element).filter(e=>e!=='support')).size>=4
 let damage=d.damage*[1,1.72,2.85][t.level-1]*(1+.4*bonus('DMG')+power)*
  (t.size===2&&s.hero==='bram'?1.2:1)*(harmony?1.25:1)
 let speed=(1+.35*bonus('SPD'))*(has(s,'architect_haste')?1.15:1)
 for(let u of adjacent)if(u.id==='beacon')speed*=1+.22*u.level
 let cd=d.cooldown/speed
 return {income:Math.round(15*t.level*(1+power+.3*bonus('GOLD'))),damage,cd,dps:damage/cd*(t.id==='spark'?2:1),element,range:d.range*(1+.25*bonus('RNG'))*(has(s,'prism_lens')?1.18:1),
  crit:.05+.15*has(s,'stellar_crit')+.25*bonus('CRIT'),gold:1+.3*bonus('GOLD'),marks}
}


export function startWave(s){
 if(s.phase!=='build')return false
 s.wave++;s.phase='wave';s.history=[];s.timer=0;s.spawned=0
 s.bossWave=s.mode==='endless'?s.wave%5===0:s.stage%3===0&&s.wave===s.waves
 s.elite=s.wave%4===0
 s.count=4+s.wave*2+(s.modifier===1?6:0)
 for(let t of s.towers){t.stats=stats(s,t);t.cd=0;t.lock=null}
 return true
}
function spawn(s,parent){
 let i=s.spawned, boss=!parent&&s.bossWave&&i===0
 let id=parent?'swarm':boss?bosses[s.chapter]:i===0&&s.elite?'shield':
  pick(s,enemies.slice(0,Math.min(6,s.wave+Math.floor(s.stage/4))))
 const path=parent?.path||s.paths[i%s.paths.length]
 const scale=(1+.109*(s.stage-1))*1.19**(s.wave-1)*(s.modifier===0?1.25:1)
 const hp=parent?parent.max*.23:Math.round((boss?735:({grunt:42,swarm:19,shield:68,sprinter:29,splitter:55,mender:48})[id])*
  scale*(i===0&&s.elite&&!boss?3:1))
 s.units.push({id,uid:++s.serial,path,boss,hp,max:hp,x:parent?.x??path[0][0],y:parent?.y??0,
  walk:parent?.walk||0,mini:!!parent,armor:id==='shield'?.46:boss?.18:0,
  speed:(boss?.87:id==='sprinter'?2.85:id==='swarm'?2:1.48)*(s.modifier===2?1.25:1),
  heal:1,turn:-1,flash:-1,poison:0,burn:0,chill:0,fragile:0,stun:0,stacks:0})
 return id
}
function emit(s,kind,x,y,extra={}){
 if(s.events.length<240)s.events.push({kind,x,y,...extra})
}
function hit(s,t,e,base,dot=false){
 if(e.hp<=0)return
 let a=t.stats
 const crit=!dot&&(random(s)<a.crit+(e.fragile>0?.35:0)||e.boss&&t.id==='railgun')
 let v=base*(crit?2:1)*(e.chill>0?1.2:1)*(1-e.armor*(e.poison>0?.35:1))*
  (e.boss&&has(s,'boss_slayer')?1.3:1)*(e.turn>0&&has(s,'corner_ambush')?1.35:1)
 e.hp-=v
 if(!dot){
  if(t.size===2&&has(s,'seismic_mortar'))e.stun=.4
  e.flash=s.clock
  emit(s,'number',e.x,e.y,{v:Math.ceil(v),crit})
 }
 if(e.hp>0)return
 t.kills++;s.gold+=Math.ceil((e.boss?40:e.mini?1:3)*a.gold)
 emit(s,'death',e.x,e.y,{boss:e.boss})
 if(e.id==='splitter'){spawn(s,e);spawn(s,e)}
 const explode=e.chill>0&&has(s,'cryo_shatter')||e.burn>0&&has(s,'molten_shrapnel')
 if(explode)emit(s,'burst',e.x,e.y)
 if(explode||has(s,'venom_bloom')&&e.poison>0)for(let u of s.units){
  if(u.hp<=0||dist(e,u)>1.5)continue
  if(has(s,'venom_bloom')&&e.poison>0){u.poison=3;u.stacks+=2;u.acid=t}
  if(explode)hit(s,t,u,30+e.max*.12,true)
 }
}
function infect(t,e){
 e.poison=3;e.stacks=Math.min(9,e.stacks+1);e.acid=t
}
function attack(s,t,dt){
 const a=t.stats,id=t.id,origin={x:t.cx,y:t.cy}
 if(!a.damage)return
 t.cd-=dt
 if(t.cd>0)return
 const live=s.units.filter(e=>e.hp>0)
 const candidates=live.filter(e=>dist(origin,e)<=a.range)
 const order=e=>[e.path.length-e.walk,-e.hp,e.hp,e.walk-e.path.length][t.mode]
 let first=candidates.sort((u,v)=>order(u)-order(v))[0]
 if(!first&&!t.lock){t.ramp=1;return}
 let aim=t.lock||first
 let dx=aim.x-origin.x,dy=aim.y-origin.y,len=Math.hypot(dx,dy)||1
 t.angle=Math.atan2(dy,dx)
 if(id==='railgun'&&!t.lock){
  t.lock={x:first.x,y:first.y};t.cd=.22
  emit(s,'lock',origin.x,origin.y,{angle:t.angle});return
 }
 t.lock=null;t.cd+=a.cd;t.fire=s.clock
 t.ramp=id==='prism'&&t.last===aim.uid?Math.min(2.4,t.ramp+.14):1;t.last=aim.uid
 let group=[aim]
 if(id==='solar')group=candidates.filter(e=>(e.x-origin.x)*dx+(e.y-origin.y)*dy>=dist(origin,e)*len*.72)
 if(id==='frost'||id==='cauldron')group=candidates
 if(id==='arc'||id==='tempest'){
  const count=(id==='arc'?3+t.level:7)+2*has(s,'arc_capacitor')
  while(group.length<count){
   let prev=group.at(-1)
   let n=live.filter(e=>!group.includes(e)&&dist(prev,e)<3.3).sort((x,y)=>dist(prev,x)-dist(prev,y))[0]
   if(!n)break
   group.push(n)
  }
 }
 if(id==='blade'||id==='railgun'){
  group=live.filter(e=>{
   let x=e.x-origin.x,y=e.y-origin.y
   return x*dx+y*dy>=0&&Math.abs(x*dy-y*dx)<len*(id==='blade'?.55:.9)
  })
  if(id==='blade'){
   const last=group.slice().sort((u,v)=>dist(origin,v)-dist(origin,u))[0]
   const bounce=live.find(e=>!group.includes(e)&&dist(last,e)<2.3)
   if(bounce)group.push(bounce)
  }
 }
 if(id==='caldera'||id==='blight'){
  const lava=id==='caldera'
  s.pools.push({t,x:aim.x,y:aim.y,r:lava?1.65:1.22,life:lava?3:2.2,wait:lava?.38:.24,pulse:0,lava})
  group=[]
 }
 emit(s,id,origin.x,origin.y,{angle:t.angle,range:a.range,to:group.length?group.map(e=>[e.x,e.y]):[[aim.x,aim.y]]})
 for(let e of group){
  if(id==='tempest')e.stun=.24
  if(a.element==='CRYO')e.chill=1.8
  if(a.element==='PYRO'){e.burn=2;e.flame=t}
  if(a.element==='VENOM')infect(t,e)
  if(id==='prism')e.fragile=1.1
  hit(s,t,e,a.damage*t.ramp)
  if(id==='spark')hit(s,t,e,a.damage)
 }
}
function advance(s,e,dt){
 for(let k of ['poison','burn','stun','chill','fragile','turn'])e[k]-=dt
 if(e.burn>0)hit(s,e.flame,e,(e.max*.029+3)*dt,true)
 if(e.poison>0)hit(s,e.acid,e,e.stacks*(3+e.max*(e.acid.id==='cauldron'?.014:.002))*dt,true)
 else e.stacks=0
 if(e.hp<=0)return
 if(e.id==='mender'&&(e.heal-=dt)<=0){
  for(let u of s.units)if(u.hp>0&&dist(e,u)<2)u.hp=Math.min(u.max,u.hp+u.max*.06)
  emit(s,'heal',e.x,e.y);e.heal=1.5
 }
 let prev=Math.floor(e.walk)
 if(e.stun<=0)e.walk+=dt*e.speed*(e.chill>0?.58:1)
 let k=Math.floor(e.walk),f=e.walk-k
 let a=e.path[k],b=e.path[k+1]
 if(!b){s.hp=Math.max(0,s.hp-(e.boss?16:2));e.hp=0;emit(s,'leak',...s.core);return}
 if(prev!==k){
  let p=e.path[prev]
  if(p[0]!==b[0]&&p[1]!==b[1])e.turn=.75
  if(k%4===0&&has(s,'long_road'))s.gold++
 }
 e.x=a[0]+(b[0]-a[0])*f;e.y=a[1]+(b[1]-a[1])*f
}
function finishWave(s){
 s.pools=[]
 if(has(s,'gold_interest'))s.gold+=Math.min(40,Math.floor(s.gold*.1))
 s.gold+=34+s.towers.reduce((n,t)=>n+(t.id==='beacon'?t.stats.income:0),0)
 let pool=relics.filter(k=>!has(s,k))
 if((s.elite||s.bossWave||[2,5,8].includes(s.wave))&&pool.length>=3){
  s.phase='draft';s.choices=[]
  while(s.choices.length<3)s.choices.push(pool.splice(Math.floor(random(s)*pool.length),1)[0])
 }else next(s)
}
function next(s){if(s.wave>=s.waves)s.phase='win';else prepare(s)}
export function choose(s,key){
 if(s.phase!=='draft'||!s.choices.includes(key))return false
 s.relics.push(key);s.choices=[]
 if(key==='aether_aegis'){s.maxHP+=6;s.hp+=4}
 next(s);return true
}
export function tick(s,dt){
 if(s.phase!=='wave')return
 s.clock+=dt
 if(s.spawned<s.count&&(s.timer-=dt)<=0){
  s.timer=spawn(s)==='swarm'?.13:.57;s.spawned++
 }
 for(const e of s.units)if(e.hp>0)advance(s,e,dt)
 for(const p of s.pools){
  if((p.wait-=dt)>0)continue
  p.life-=dt
  if((p.pulse-=dt)<=0){
   if(!p.landed)emit(s,p.lava?'impact':'splash',p.x,p.y)
   for(let e of s.units)if(e.hp>0&&dist(p,e)<p.r){
    if(p.lava){e.burn=2;e.flame=p.t}else infect(p.t,e)
    hit(s,p.t,e,p.t.stats.damage*(p.landed?.15:1))
   }
   p.pulse=.5;p.landed=true
  }
 }
 s.pools=s.pools.filter(p=>p.life>0)
 for(let t of s.towers)attack(s,t,dt)
 s.units=s.units.filter(e=>e.hp>0)
 if(!s.hp)s.phase='loss'
 else if(s.spawned===s.count&&!s.units.length)finishWave(s)
}