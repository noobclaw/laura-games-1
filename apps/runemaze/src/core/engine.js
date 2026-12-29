import {shapes,runes,buffs,relics,targets,towers,enemies,bosses,maps} from './data.js'
export const difficulties={
 standard:{hp:.92,speed:1,sparks:1},heroic:{hp:1.18,speed:1.05,sparks:1.35},mythic:{hp:1.45,speed:1.12,sparks:1.75}
}
const nodes='treasury keystone_craft citadel_walls runesmith colossal_mastery artisan_reroll salvage_guild relic_insight'.split(' ')
export const costs=[20,45,80]
function ranks(a){
 return Object.fromEntries(nodes.map(k=>[k,[1,2,3].includes(a?.[k])?a[k]:0]))
}
export function learn(profile,k){
 const price=costs[profile.talents[k]]
 if(!nodes.includes(k)||!(profile.sparks>=price))return false
 profile.sparks-=price;profile.talents[k]++;return true
}
export function refundTalents(profile){
 for(const k of nodes)for(const cost of costs.slice(0,profile.talents[k]))profile.sparks+=cost
 profile.talents=ranks()
}
export function localDay(date=new Date()){
 return [date.getFullYear(),date.getMonth()+1,date.getDate()].map(v=>String(v).padStart(2,'0')).join('-')
}
export function readSave(raw){
 let a
 try{a=JSON.parse(raw)}catch{}
 const n=(key,lo,hi,def=lo)=>Number.isInteger(a?.[key])&&a[key]>=lo&&a[key]<=hi?a[key]:def
 return {sparks:n('sparks',0,1e9),talents:ranks(a?.talents),stage:n('stage',1,12),best:n('best',0,1e7),seals:n('seals',0,7),theme:n('theme',0,n('seals',0,7)),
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
 s.phase='build';s.history=[];s.keystonesLeft=2;s.refresh=(s.hero==='aurelia'?2:1)+s.talents.artisan_reroll;deal(s)
 if(!s.wave&&s.spawns.length===2&&s.hero==='aurelia')s.hand[0]={id:'O',rune:'PYRO'}
 if(s.stage===1&&s.hero==='aurelia'&&s.wave<2)s.hand[0]={id:s.wave?'I2':'L',rune:s.wave?'CRYO':'PYRO'}
}
export function reroll(s){
 const cost=s.refresh?0:15
 if(s.phase!=='build'||s.gold<cost)return false
 s.history.push({refresh:s.refresh,seed:s.seed,hand:s.hand,cost})
 if(!cost)s.refresh--
 s.gold-=cost;deal(s);return true
}
export const keystoneCost=s=>20-3*s.talents.keystone_craft
export function keystone(s,x,y){
 const cost=keystoneCost(s)
 if(!s.keystonesLeft||s.gold<cost||!installBlock(s,-1,x,y))return false
 s.keystonesLeft--;s.gold-=cost;return true
}
export function create({stage=1,hero='aurelia',mode='campaign',seed=stage*7531,date=localDay(),difficulty='standard',talents={}}={}){
 talents=ranks(talents)
 const maxHP=16+2*talents.citadel_walls
 if(mode==='daily'){seed=Number(date.split('-').join(''));stage=seed%12+1}
 const chapter=Math.floor((stage-1)/3),dual=chapter===1||chapter===3
 const s={stage,hero,mode,seed,chapter,difficulty,talents,draftRerolls:talents.relic_insight,sparks:0,modifier:mode==='daily'?seed%3:-1,
  grid:Array.from({length:13},()=>Array(9).fill(0)),spawns:dual?[[1,0],[7,0]]:[[4,0]],core:[4,12],
  gold:155+12*talents.treasury,hp:maxHP,maxHP,wave:0,waves:mode==='endless'?Infinity:6+((stage-1)%3)*2+chapter,
  towers:[],relics:[],units:[],pools:[],events:[],inlays:{},floor:{},clock:0,serial:0,choices:[]}
 for(let [x,y] of maps[stage-1])s.grid[y][x]=2
 ;[[4,4],[2,5],[6,7],[3,9],[5,3]].forEach(([x,y],i)=>{
  while(s.grid[y][x]||s.floor[[x,y]])x=(x+1)%9
  s.floor[[x,y]]=buffs[i]
 })
 // Split routes start with a pair of core guard posts.
 if(dual)s.grid[11][3]=s.grid[11][5]=1
 s.paths=solve(s,s.grid);prepare(s);return s
}
export function previewBlock(s,i,x,y,r=0){
 let result={valid:false,reason:'OCCUPIED',path:s.paths[0],pathsBySpawn:s.paths,deltaSteps:0,new2x2Pads:[]}
 const card=i===-1?{id:'DOT'}:s.hand[i]
 if(s.phase!=='build'||!card)return result
 let grid=s.grid.map(row=>row.slice())
 const points=cells(card.id,x,y,r)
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
export function bestHint(s){
 let best=null
 for(let i=0;i<s.hand.length;i++)for(let r=0;r<4;r++)
  for(let y=0;y<13;y++)for(let x=0;x<9;x++){
   const p=previewBlock(s,i,x,y,r)
   if(p.valid&&(!best||p.deltaSteps>best.deltaSteps||
    p.deltaSteps===best.deltaSteps&&p.new2x2Pads.length>best.new2x2Pads.length))best={i,r,x,y,...p}
  }
 return best
}
export function placeBlock(s,i,x,y,r=0){
 if(i===-1)return keystone(s,x,y)
 return installBlock(s,i,x,y,r)
}
function installBlock(s,i,x,y,r=0){
 let p=previewBlock(s,i,x,y,r)
 if(!p.valid)return false
 let card=i===-1?{id:'DOT'}:s.hand.splice(i,1)[0],points=cells(card.id,x,y,r)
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
  s.history.pop();s.hand=m.hand;s.seed=m.seed;s.refresh=m.refresh;s.gold+=m.cost
  return true
 }
 if(m.points.some(p=>towerAt(s,...p)))return false
 s.history.pop();s.paths=m.paths
 if(m.i===-1){s.gold+=keystoneCost(s);s.keystonesLeft++}
 else s.hand.splice(m.i,0,m.card)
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
  mode:0,level:1,kills:0,damage:0,born:s.wave,cd:0,angle:0,fire:-10,ramp:1})
 return true
}
export const price=t=>Math.ceil(towers[t.id].cost*(t.level===1?.75:1.2))
export function upgrade(s,t){
 if(s.phase!=='build'||!s.towers.includes(t)||t.level>=3||s.gold<price(t))return false
 const v=price(t);s.gold-=v;t.spent+=v;t.level++;return true
}
export const refund=(s,t)=>Math.floor(t.spent*(t.born===s.wave||has(s,'full_salvage')?1:.8+.05*s.talents.salvage_guild))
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
 const boost=(has(s,'rune_surge')?1.5:1)*(1+.06*s.talents.runesmith)
 const bonus=k=>marks.includes(k)?boost:0
 // Each elemental inlay helps any mount. Matching elements focus its full power.
 const infused=runes.slice(0,5).some(k=>marks.includes(k))
 const power=infused?boost*(marks.includes(element)?.28:.14):0
 const harmony=has(s,'elemental_harmony')&&new Set(s.towers.map(u=>towers[u.id].element).filter(e=>e!=='support')).size>=4
 let damage=d.damage*[1,1.72,2.85][t.level-1]*(1+.4*bonus('DMG')+power)*
  (t.size===2&&s.hero==='bram'?1.2:1)*(harmony?1.25:1)*(t.size===2?1+.06*s.talents.colossal_mastery:1)
 let speed=(1+.35*bonus('SPD'))*(has(s,'architect_haste')?1.15:1)
 for(let u of adjacent)if(u.id==='beacon')speed*=1+.22*u.level
 let cd=d.cooldown/speed
 return {income:Math.round(15*t.level*(1+power+.3*bonus('GOLD'))),damage,cd,dps:damage/cd*(t.id==='spark'?2:1),element,range:d.range*(1+.25*bonus('RNG'))*(has(s,'prism_lens')?1.18:1),
  crit:.05+.15*has(s,'stellar_crit')+.25*bonus('CRIT'),gold:1+.3*bonus('GOLD'),marks}
}


// Roll the lineup before combat so crit rolls cannot invalidate the build preview.
function lineup(s,wave){
 const boss=s.mode==='endless'?wave%5===0:s.stage%3===0&&wave===s.waves
 const pool=enemies.slice(0,Math.min(6,wave+Math.floor(s.stage/4)))
 return Array.from({length:4+wave*2+(s.modifier===1?6:0)},(_,i)=>
  !i&&boss?bosses[s.chapter]:!i&&wave%4===0?'shield':pick(s,pool))
}
export function wavePreview(s){return lineup({...s},s.wave+1)}
export function startWave(s){
 if(s.phase!=='build')return false
 s.wave++;s.phase='wave';s.history=[];s.timer=0;s.spawned=0
 s.lineup=lineup(s,s.wave)
 s.bossWave=bosses.includes(s.lineup[0])
 s.elite=s.wave%4===0
 s.count=s.lineup.length
 for(let t of s.towers){t.stats=stats(s,t);t.cd=0;t.lock=null;t.frozenUntil=0}
 return true
}
function spawn(s,parent){
 const i=s.spawned,split=parent?.id==='hydra'
 const id=parent?(split?'shield':'swarm'):s.lineup[i],boss=bosses.includes(id)
 const tier=difficulties[s.difficulty]
 const path=parent?.path||s.paths[i%s.paths.length]
 const scale=(1+.109*(s.stage-1))*1.19**(s.wave-1)*(s.modifier===0?1.25:1)
 const hp=parent?parent.max*(split?.18:.23):Math.round((boss?735:({grunt:42,swarm:19,shield:68,sprinter:29,splitter:55,mender:48})[id])*
  scale*tier.hp*(i===0&&s.elite&&!boss?3:1))
 s.units.push({id,uid:++s.serial,path,boss,hp,max:hp,x:parent?.x??path[0][0],y:parent?.y??0,
  walk:parent?.walk||0,mini:!!parent,armor:id==='shield'?.46:boss?.18:0,
  speed:(boss?.87:id==='sprinter'?2.85:id==='swarm'?2:1.48)*(s.modifier===2?1.25:1)*tier.speed,
  skillAt:s.clock+[5.5,6,0,6.5][s.chapter],
  heal:1,turn:-1,flash:-1,poison:0,burn:0,chill:0,fragile:0,stun:0,stacks:0})
 return id
}
function emit(s,kind,x,y,extra={}){
 if(s.events.length<240||kind==='boss_leak')s.events.push({kind,x,y,...extra})
}
function hit(s,t,e,base,dot=false){
 if(e.hp<=0)return
 let a=t.stats
 const crit=!dot&&(random(s)<a.crit+(e.fragile>0?.35:0)||e.boss&&t.id==='railgun')
 let v=base*(crit?2:1)*(e.chill>0?1.2:1)*(1-e.armor*(e.poison>0?.35:1))*
  (e.boss&&has(s,'boss_slayer')?1.3:1)*(e.turn>0&&has(s,'corner_ambush')?1.35:1)
 if(e.shieldUntil>s.clock)v*=.5
 t.damage+=Math.min(e.hp,v)
 e.hp-=v
 if(e.boss&&e.id==='hydra'&&e.hp<=e.max/2&&!e.split)bossSkill(s,e)
 if(!dot){
  if(!(e.immuneUntil>s.clock)&&t.size===2&&has(s,'seismic_mortar'))e.stun=.4
  e.flash=s.clock
  emit(s,'number',e.x,e.y,{v:Math.ceil(v),crit})
 }
 if(e.hp>0)return
 t.kills++;s.gold+=Math.ceil((e.boss?40:e.mini?1:3)*a.gold*(s.chapter===0&&e.turn>0?1.1:1))
 if(e.boss)award(s,12)
 emit(s,'death',e.x,e.y,{boss:e.boss})
 if(e.id==='splitter'){spawn(s,e);spawn(s,e)}
 const explode=e.chill>0&&has(s,'cryo_shatter')||e.burn>0&&has(s,'molten_shrapnel')
 if(explode)emit(s,'burst',e.x,e.y)
 if(explode||has(s,'venom_bloom')&&e.poison>0)for(let u of s.units){
  if(u.hp<=0||dist(e,u)>1.5)continue
  if(has(s,'venom_bloom')&&e.poison>0){u.poison=3;u.stacks=Math.min(s.chapter===2?12:9,u.stacks+2);u.acid=t}
  if(explode)hit(s,t,u,(30+e.max*.12)*(s.chapter===1&&e.chill>0?1.15:1),true)
 }
}
function infect(s,t,e){
 e.poison=3;e.stacks=Math.min(s.chapter===2?12:9,e.stacks+1);e.acid=t
}
function attack(s,t,dt){
 const a=t.stats,id=t.id,origin={x:t.cx,y:t.cy}
 if(!a.damage)return
 t.cd-=dt*(t.frozenUntil>s.clock?.6:1)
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
   return (id!=='blade'||dist(origin,e)<=a.range)&&x*dx+y*dy>=0&&Math.abs(x*dy-y*dx)<len*(id==='blade'?.55:.9)
  })
  if(id==='blade'){
   const last=group.slice().sort((u,v)=>dist(origin,v)-dist(origin,u))[0]
   // A ricochet changes direction. Never extend the piercing ray past range.
   const bounce=live.find(e=>!group.includes(e)&&dist(last,e)<=2.3&&
    Math.abs((e.x-origin.x)*dy-(e.y-origin.y)*dx)>=len*.55)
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
  if(id==='tempest'&&!(e.immuneUntil>s.clock))e.stun=.24
  if(a.element==='CRYO')e.chill=s.chapter===1?2.25:1.8
  if(a.element==='PYRO'){e.burn=2;e.flame=t}
  if(a.element==='VENOM')infect(s,t,e)
  if(id==='prism')e.fragile=1.1
  hit(s,t,e,a.damage*t.ramp)
  if(id==='spark')hit(s,t,e,a.damage)
 }
}
function bossSkill(s,e){
 let kind
 switch(e.id){
  case 'juggernaut':
   kind='charge';e.shieldUntil=s.clock+2.4;e.skillAt+=5.5;break
  case 'titan':
   kind='pulse';e.skillAt+=6
   for(const t of s.towers)if(Math.hypot(t.cx-e.x,t.cy-e.y)<=3.2)t.frozenUntil=s.clock+2.5
   break
  case 'hydra':
   if(e.split||e.hp>e.max/2)return
   kind='fission';e.split=true;spawn(s,e);spawn(s,e);break
  case 'colossus':
   kind='rally';e.skillAt+=6.5;spawn(s,e);spawn(s,e)
   for(const u of s.units)if(dist(e,u)<=3.2){u.immuneUntil=s.clock+2.5;u.stun=0}
 }
 emit(s,kind,e.x,e.y)
}
function advance(s,e,dt){
 if(e.boss&&s.clock>=e.skillAt)bossSkill(s,e)
 for(let k of ['poison','burn','stun','chill','fragile','turn'])e[k]-=dt
 if(e.burn>0)hit(s,e.flame,e,(e.max*.029+3)*dt*(s.chapter===3?1.25:1),true)
 if(e.poison>0)hit(s,e.acid,e,e.stacks*(3+e.max*(e.acid.id==='cauldron'?.014:.002))*dt,true)
 else e.stacks=0
 if(e.hp<=0)return
 if(e.id==='mender'&&(e.heal-=dt)<=0){
  for(let u of s.units)if(u.hp>0&&dist(e,u)<2&&!(u.healUntil>s.clock)){
   u.hp=Math.min(u.max,u.hp+u.max*(u.boss?.015:.06))
   if(u.boss)u.healUntil=s.clock+1.5
  }
  emit(s,'heal',e.x,e.y);e.heal=1.5
 }
 let prev=Math.floor(e.walk)
 if(e.stun<=0)e.walk+=dt*e.speed*(e.shieldUntil>s.clock?1.45:1)*(e.chill>0?.58:1)
 let k=Math.floor(e.walk),f=e.walk-k
 let a=e.path[k],b=e.path[k+1]
 if(!b){s.hp=Math.max(0,s.hp-(e.boss?8:2));e.hp=0;emit(s,e.boss?'boss_leak':'leak',...s.core);return}
 if(prev!==k){
  let p=e.path[prev]
  if(p[0]!==b[0]&&p[1]!==b[1])e.turn=.75
  if(k%4===0&&has(s,'long_road'))s.gold++
 }
 e.x=a[0]+(b[0]-a[0])*f;e.y=a[1]+(b[1]-a[1])*f
}
function award(s,n){s.sparks+=Math.round(n*difficulties[s.difficulty].sparks)}
export function rerollDraft(s){
 if(s.phase!=='draft'||!s.draftRerolls)return false
 const pool=relics.filter(k=>!has(s,k)&&!s.choices.includes(k))
 if(pool.length<3)return false
 s.draftRerolls--;s.choices=[]
 while(s.choices.length<3)s.choices.push(pool.splice(Math.floor(random(s)*pool.length),1)[0])
 return true
}
function finishWave(s){
 award(s,5)
 if(s.wave===s.waves)award(s,20)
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
    if(p.lava){e.burn=2;e.flame=p.t}else infect(s,p.t,e)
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
// Checkpoints are taken only between waves. Infinity is explicit for endless runs.
export function serializeRun(s){
 if(!['build','draft'].includes(s.phase))return null
 return JSON.stringify({...s,events:[],waves:s.waves===Infinity?'endless':s.waves})
}
export function restoreRun(raw){
 try{
  const s=JSON.parse(raw)
  if(!['build','draft'].includes(s.phase)||!Number.isInteger(s.stage)||s.stage<1||s.stage>12||
   !Object.hasOwn(difficulties,s.difficulty)||!['campaign','daily','endless'].includes(s.mode)||
   !['aurelia','bram','lyra'].includes(s.hero)||s.grid.length!==13||
   !s.grid.every(r=>r.length===9&&r.every(v=>[0,1,2].includes(v)))||
   !s.hand.every(c=>Object.hasOwn(shapes,c.id))||!s.towers.every(t=>Object.hasOwn(towers,t.id))||
   !s.choices.every(k=>relics.includes(k))||!s.relics.every(k=>relics.includes(k))||
   !Array.isArray(s.history)||s.units.length||s.pools.length||!s.floor||!s.inlays||
   !Number.isInteger(s.wave)||s.wave<0||!Number.isFinite(s.gold)||!(s.hp>0))return null
  if(s.mode==='endless')s.waves=Infinity
  const expected=create({stage:s.stage,mode:s.mode==='endless'?'endless':'campaign'})
  if(s.waves!==expected.waves||s.wave>s.waves||s.chapter!==expected.chapter||
   JSON.stringify(s.spawns)!==JSON.stringify(expected.spawns)||String(s.core)!==String(expected.core))return null
  s.talents=ranks(s.talents)
  s.paths=solve(s,s.grid)
  return s.paths.every(path=>path.length)?s:null
 }catch{return null}
}
