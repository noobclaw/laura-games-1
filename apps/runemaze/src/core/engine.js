import {shapes,runes,buffs,relics,targets,towers,enemies,bosses,maps,traits,realms,formations,vitals} from './data.js'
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
  id:pick(s,pool),trait:random(s)<.32?pick(s,traits):null,rune:s.hero==='lyra'||random(s)<.35?pick(s,runes):null
 }))
}
const has=(s,key)=>s.relics.includes(key)
function prepare(s){
 s.phase='build';s.energy=2;s.history=[];s.keystonesLeft=2;s.refresh=(s.hero==='aurelia'?2:1)+s.talents.artisan_reroll;deal(s)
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
 const [ports,goal,chasms,loot,,high]=realms[stage-1]
 const s={stage,hero,mode,seed,chapter,difficulty,talents,draftRerolls:talents.relic_insight,sparks:0,modifier:mode==='daily'?seed%3:-1,
  grid:Array.from({length:13},()=>Array(9).fill(0)),spawns:ports.map(x=>[x,0]),core:[goal,12],
  chests:loot.map(([x,y])=>({x,y,hp:90})),traits:{},vaults:0,cooldowns:{meteor:0,surge:0},earned:0,totalKills:0,reactions:0,beaconGold:0,retired:[],casts:[],
  gold:155+12*talents.treasury,hp:maxHP,maxHP,wave:0,waves:mode==='endless'?Infinity:6+((stage-1)%3)*2+chapter,
  towers:[],relics:[],units:[],pools:[],events:[],inlays:{},floor:{},clock:0,serial:0,choices:[]}
 for(let [x,y] of maps[stage-1])s.grid[y][x]=2
 for(const [x,y] of chasms)s.grid[y][x]=3
 for(const {x,y} of s.chests)s.grid[y][x]=2
 s.floor[high]='HIGH'
 ;[[4,4],[2,5],[6,7],[3,9],[5,3]].forEach(([x,y],i)=>{
  x=(x+stage-1)%9
  y=2+(y-2+(stage-1)*3)%9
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
 if(i!==-1&&!s.energy&&s.gold<15)return {...result,reason:'GOLD'}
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
 const cost=i!==-1&&!s.energy?15:0
 if(i!==-1&&!cost)s.energy--
 s.gold-=cost
 if(card.trait==='VAULT')s.vaults++
 for(const [a,b] of points){
  if(card.trait)s.traits[[a,b]]=card.trait
  s.grid[b][a]=1;if(card.rune)s.inlays[[a,b]]=card.rune}
 s.history.push({points,i,card,cost,paths:s.paths});s.paths=p.pathsBySpawn
 if(card.trait==='CONDUIT')refreshStats(s)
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
 else {
  s.hand.splice(m.i,0,m.card)
  if(m.cost)s.gold+=m.cost
  else s.energy=Math.min(2,s.energy+1)
  if(m.card.trait==='VAULT')s.vaults--
 }
 for(let [x,y] of m.points){s.grid[y][x]=0;delete s.inlays[[x,y]];delete s.traits[[x,y]]}
 if(m.card.trait==='CONDUIT')refreshStats(s)
 return true
}
export function footprint(size,x,y){return cells(size===2?'O':'DOT',x,y)}
const playable=s=>s.phase==='build'||s.phase==='wave'
function refreshStats(s){
 for(const t of s.towers)t.stats=stats(s,t)
}
export function canBuild(s,id,x,y){
 const d=towers[id]
 return playable(s)&&d&&s.gold>=d.cost&&footprint(d.size,x,y).every(([a,b])=>s.grid[b]?.[a]===1&&!towerAt(s,a,b))
}
export function build(s,id,x,y){
 if(!canBuild(s,id,x,y))return false
 let {size,cost}=towers[id]
 s.gold-=cost;s.towers.push({id,x,y,size,cx:x+(size-1)/2,cy:y+(size-1)/2,spent:cost,
  mode:0,level:1,kills:0,damage:0,born:s.wave,cd:0,angle:0,fire:-10,ramp:1,branch:null})
 refreshStats(s)
 return true
}
export const price=t=>Math.ceil(towers[t.id].cost*(t.level===1?.75:1.2))
export function upgrade(s,t,branch){
 if(!t||t.level===2&&!['A','B'].includes(branch))return false
 if(!playable(s)||!s.towers.includes(t)||t.level>=3||s.gold<price(t))return false
 const v=price(t);s.gold-=v;t.spent+=v;t.level++;if(t.level===3)t.branch=branch
 refreshStats(s);return true
}
export const refund=(s,t)=>Math.floor(t.spent*(t.born===s.wave&&s.phase==='build'||has(s,'full_salvage')?1:.8+.05*s.talents.salvage_guild))
export function sell(s,t){
 if(!playable(s)||!s.towers.includes(t))return false
 s.gold+=refund(s,t);s.towers.splice(s.towers.indexOf(t),1);s.retired.push(t);refreshStats(s);return true
}
const near=(t,u)=>Math.hypot(t.cx-u.cx,t.cy-u.cy)
const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y)
function elementOf(s,t){
 const base=towers[t.id].element
 if(base!=='physical'||!has(s,'chameleon_stone'))return base
 const donor=s.towers.find(u=>near(t,u)<=2.15&&runes.includes(towers[u.id].element))
 return donor?towers[donor.id].element:base
}
export function stats(s,t){
 const d=towers[t.id],element=elementOf(s,t)
 const adjacent=s.towers.filter(u=>u!==t&&near(t,u)<=2.15)
 const marks=footprint(t.size,t.x,t.y).flatMap(p=>[s.floor[p],s.inlays[p]]).filter(Boolean)
 const boost=(has(s,'rune_surge')?1.5:1)*(1+.06*s.talents.runesmith)
 const bonus=k=>marks.includes(k)?boost:0
 // Each elemental inlay helps any mount. Matching elements focus its full power.
 const infused=runes.slice(0,5).some(k=>marks.includes(k))
 const power=infused?boost*(marks.includes(element)?.28:.14):0
 const harmony=has(s,'elemental_harmony')&&new Set(s.towers.map(u=>elementOf(s,u)).filter(e=>e!=='support')).size>=4
 let damage=d.damage*[1,1.72,2.85][t.level-1]*(1+.4*bonus('DMG')+power)*
  (t.size===2&&s.hero==='bram'?1.2:1)*(harmony?1.25:1)*(t.size===2?1+.06*s.talents.colossal_mastery:1)
 let speed=(1+.35*bonus('SPD'))*(has(s,'architect_haste')?1.15:1)

 const A=t.branch==='A',B=t.branch==='B',id=t.id
 const linked=adjacent.filter(u=>u.id==='beacon')
 const drums=linked.filter(u=>u.branch==='A').length
 const aura=Math.min(1.8,linked.reduce((n,u)=>n*(1+(u.branch==='A'?.32:u.level===1?.22:.28)),1))
 const links=new Set()
 for(const [x,y] of footprint(t.size,t.x,t.y))
  for(const p of cross(x,y))if(s.traits[p]==='CONDUIT')links.add(String(p))
 const conduit=Math.min(.36,links.size*(has(s,'overclocked_conduit')?.24:.12))
 speed*=aura*(1+conduit)
 if(id==='spark'&&A)speed*=1.2
 if(id==='cauldron'&&B)speed*=1.8
 if(B)damage*=({frost:2.5,tempest:1.65}[id]||1)
 const cd=d.cooldown/speed,shots=id==='spark'?(A?3:2):1
 const range=d.range*(1+.25*bonus('RNG'))*(marks.includes('HIGH')?1.2:1)*(has(s,'prism_lens')?1.18:1)*(B?({spark:1.45,frost:1.55}[id]||1):1)
 return {income:Math.round(15*t.level*(1+.3*bonus('GOLD'))*(B&&id==='beacon'?2:1)),damage,cd,shots,aura,conduit,
  dps:damage/cd*shots,element,range,crit:.05+.15*drums+.15*has(s,'stellar_crit')+.25*bonus('CRIT')+(B&&id==='spark'?.5:0),
  gold:1+.3*bonus('GOLD'),marks}
}
const cross=(x,y)=>[[x,y],[x-1,y],[x+1,y],[x,y-1],[x,y+1]]
function lineup(s,wave){
 const boss=s.mode==='endless'?wave%5===0:s.stage%3===0&&wave===s.waves
 const script=realms[s.stage-1][4]
 const rank=formations[script[(wave-1)%script.length]].split(' ')
 return Array.from({length:4+wave*2+(s.modifier===1?6:0)},(_,i)=>!i&&boss?bosses[s.chapter]:rank[i%rank.length])
}
export function wavePreview(s){return lineup(s,s.wave+1)}
const draftDue=s=>s.elite||s.bossWave||[2,5,8].includes(s.wave)
export const canCall=s=>s.phase==='wave'&&!s.queuedIncome&&s.spawned>=Math.ceil(s.count*.55)&&s.wave<s.waves&&!draftDue(s)
function recharge(s,amount){
 for(const k of ['meteor','surge'])s.cooldowns[k]=Math.max(0,s.cooldowns[k]-amount)
}
export const callBonus=s=>Math.min(30,10+2*(s.count-s.spawned))
export function earlyWave(s){
 if(!canCall(s))return false
 // Keep the previous wave's unspawned ranks, timing, portal order and scaling.
 if(s.spawned<s.count){
  const {lineup,spawned,count,timer,wave,elite}=s
  s.trailing={lineup,spawned,count,timer,wave,elite}
 }
 s.gold+=callBonus(s);recharge(s,3)
 s.queuedBeacon=beaconIncome(s)
 s.queuedIncome=income(s)+(has(s,'gold_interest')?Math.min(40,Math.floor(s.gold*.1)):0)
 beginWave(s);return true
}
export function startWave(s){
 if(s.phase!=='build')return false
 refreshStats(s)
 for(let t of s.towers){t.cd=0;t.lock=null;t.frozenUntil=t.surgeUntil=0;t.volley=0;t.last=null}
 beginWave(s);return true
}
function beginWave(s){
 s.wave++;s.phase='wave';s.history=[];s.timer=0;s.spawned=0
 s.lineup=lineup(s,s.wave)
 s.bossWave=bosses.includes(s.lineup[0])
 s.elite=s.wave%4===0
 s.count=s.lineup.length
}
function skyPath(a,b){
 const n=Math.ceil(Math.hypot(a[0]-b[0],a[1]-b[1]))
 return Array.from({length:n+1},(_,i)=>a.map((v,k)=>v+(b[k]-v)*i/n))
}
function spawn(s,parent,batch=s){
 const i=batch.spawned,split=parent?.id==='hydra'
 const id=parent?(split?'shield':'swarm'):batch.lineup[i],boss=bosses.includes(id)
 const tier=difficulties[s.difficulty]
 const portal=i%s.paths.length,path=parent?.path||(id==='wisp'?skyPath(s.spawns[portal],s.core):s.paths[portal])
 const scale=(1+.109*(s.stage-1))*1.19**(batch.wave-1)*(s.modifier===0?1.25:1)
 const hp=parent?parent.max*(split?.18:.23):Math.round(vitals[id][0]*
  scale*tier.hp*(i===0&&batch.elite&&!boss?3:1))
 s.units.push({id,wave:parent?.wave??batch.wave,uid:++s.serial,path,boss,hp,max:hp,x:parent?.x??path[0][0],y:parent?.y??0,
  walk:parent?.walk||0,mini:!!parent,armor:vitals[id][1],flying:id==='wisp',rallied:parent?.id==='colossus',
  speed:(boss?vitals[id][2]:id==='sprinter'?2.85:id==='swarm'?2:id==='sapper'?1:id==='wisp'?1.35:1.48)*(s.modifier===2?1.25:1)*tier.speed,
  skillAt:s.clock+[5.5,6,0,6.5][s.chapter],
  heal:1,turn:-1,flash:-1,poison:0,burn:0,chill:0,fragile:0,stun:0,stacks:0})
 return id
}
function emit(s,kind,x,y,extra={}){
 if(kind==='reaction')s.reactions++
 s.events.push({kind,x,y,...extra})
}
const protectedByBanner=(s,e)=>s.units.some(u=>u!==e&&u.id==='banner'&&u.hp>0&&dist(e,u)<=2.4)
function hit(s,t,e,base,dot=false,pure=false){
 if(e.hp<=0)return
 const a=t.stats
 const bossShot=e.boss&&t.id==='railgun'
 const crit=!dot&&(random(s)<a.crit+(e.fragile>0?.35:0)||bossShot)
 let armor=e.armor*(e.shredUntil>s.clock?1-e.shred:e.poison>0?.35:1)
 if(t.id==='spark'&&t.branch==='B')armor*=.5
 let v=pure?base:base*(crit?(bossShot&&t.branch==='A'?2.6:2):1)*(e.chill>0?(e.deep?1.3:1.2):1)*(1-armor)*
  (e.boss&&has(s,'boss_slayer')?1.3:1)*(e.turn>0&&has(s,'corner_ambush')?1.35:1)*
  (t.id==='blade'&&t.branch==='B'&&e.hp<e.max*.5?1.6:1)*(protectedByBanner(s,e)?.8:1)*(e.shieldUntil>s.clock?.5:1)
 if(e.corrodedUntil>s.clock)v*=1.25
 t.damage+=Math.min(e.hp,v)
 e.hp-=v
 if(e.boss&&e.id==='hydra'&&e.hp<=e.max/2&&!e.split)bossSkill(s,e)
 if(!dot){
  if(!(e.immuneUntil>s.clock)&&t.size===2&&has(s,'seismic_mortar'))e.stun=Math.max(e.stun,.4)
  e.flash=s.clock
 }
 emit(s,'number',e.x,e.y,{uid:e.uid,v,crit,dot})
 if(e.hp>0)return
 t.kills++;s.totalKills++
 const mint=s.towers.some(u=>u.id==='beacon'&&u.branch==='B'&&Math.hypot(u.cx-e.x,u.cy-e.y)<=2.15)
 const loot=(e.boss?40:e.mini?1:3)*a.gold*(s.chapter===0&&e.turn>0?1.1:1)
 const payout=Math.ceil(loot*(mint?1.2:1))
 s.beaconGold+=payout-Math.ceil(loot);s.gold+=payout
 recharge(s,.15)
 if(e.boss)award(s,12)
 emit(s,'death',e.x,e.y,{id:e.id,boss:e.boss})
 if(e.id==='splitter'){spawn(s,e);spawn(s,e)}
 const explode=e.chill>0&&has(s,'cryo_shatter')||e.burn>0&&has(s,'molten_shrapnel')
 const pandemic=e.acid?.id==='cauldron'&&e.acid.branch==='A'
 if(explode)emit(s,'burst',e.x,e.y)
 if(explode||e.poison>0&&(pandemic||has(s,'venom_bloom')))for(let u of s.units){
  if(u.hp<=0)continue
  const d=dist(e,u)
  if(d<=(pandemic?2.2:1.5)&&e.poison>0&&(pandemic||has(s,'venom_bloom')))infect(s,e.acid,u,2)
  if(explode&&d<=1.5)hit(s,t,u,(30+e.max*.12)*(s.chapter===1&&e.chill>0?1.15:1),true)
 }
}
function infect(s,t,e,n=1){
 e.poison=3;e.stacks=Math.min(s.chapter===2?12:9,e.stacks+n);e.acid=t
}
function shred(s,e,value){
 e.shred=Math.max(e.shredUntil>s.clock?e.shred:0,value);e.shredUntil=s.clock+4
}
function stun(s,e,n){
 if(!(e.immuneUntil>s.clock))e.stun=Math.max(e.stun,n)
}
const statused=e=>e.burn>0||e.chill>0||e.stun>0||e.poison>0||e.fragile>0
function react(s,t,e,base){
 const el=t.stats.element,boost=has(s,'reaction_catalyst')?1.4:1
 const burst=(type,v,r)=>{
  emit(s,'reaction',e.x,e.y,{type,r})
  for(const u of s.units)if(u.hp>0&&dist(e,u)<=r)hit(s,t,u,v*boost,true,true)
 }
 if(el==='PYRO'&&e.poison>0&&e.stacks>=3){
  const n=e.stacks;e.poison=e.stacks=0
  burst('toxic',n*24,1.8)
 }
 if(!(e.meltUntil>s.clock)&&(el==='PYRO'&&e.chill>0||el==='CRYO'&&e.burn>0)){
  e.meltUntil=s.clock+.8;e.burn=0;e.chill=.6
  burst('melt',Math.max(base*1.4,24+s.wave*6),1.4)
 }
 if(el==='STORM'&&e.chill>0&&!(e.conductUntil>s.clock)){
  shred(s,e,.6);e.conductUntil=s.clock+.7
  burst('conduct',base*(t.id==='tempest'&&t.branch==='B'?1.6:.8),1.7)
 }
 if(el==='ARCANE'&&(statused(e)||e.shredUntil>s.clock)){
  const u=s.units.filter(u=>u!==e&&u.hp>0&&dist(u,e)<=2.6).sort((a,b)=>dist(a,e)-dist(b,e))[0]
  if(u){
   emit(s,'reaction',e.x,e.y,{type:'echo',to:[[u.x,u.y]]})
   hit(s,t,u,base*.45*boost,true,true)
  }
 }
}
function strike(s,t,e,base,primary=false){
 if(e.hp<=0)return
 const {id,branch,stats:a}=t,A=branch==='A',B=branch==='B'
 react(s,t,e,base)
 if(e.hp<=0)return
 if(id==='tempest')stun(s,e,A?.42:.24)
 if(id==='arc'&&B&&primary){base*=1.55;stun(s,e,.55)}
 if(id==='railgun'&&A||id==='blight'&&B)shred(s,e,.8)
 if(id==='blight'&&B)e.corrodedUntil=s.clock+4
 if(id==='cauldron'&&B){e.shieldUntil=0;shred(s,e,.8)}
 if(a.element==='CRYO'){e.chill=s.chapter===1?2.25:1.8;e.deep=id==='frost'&&A}
 if(a.element==='PYRO'){e.burn=2;e.flame=t}
 if(a.element==='VENOM')infect(s,t,e,id==='blight'&&A?4:1)
 if(id==='prism')e.fragile=1.1
 hit(s,t,e,base)
}
function shoot(s,t,to,extra={}){
 emit(s,t.id,t.cx,t.cy,{angle:t.angle,range:t.stats.range,ramp:t.ramp,branch:t.branch,to,...extra})
}
function attack(s,t,dt){
 const a=t.stats,id=t.id,origin={x:t.cx,y:t.cy},A=t.branch==='A',B=t.branch==='B'
 if(!a.damage)return
 t.cd-=dt*(t.frozenUntil>s.clock?.6:1)*(t.surgeUntil>s.clock?1.5:1)
 if(t.lock&&t.cd>=.06){
  const tracked=s.units.find(u=>u.uid===t.lock.uid&&u.hp>0)
  if(tracked){
   t.lock.x=tracked.x;t.lock.y=tracked.y
   t.angle=Math.atan2(tracked.y-t.cy,tracked.x-t.cx)
  }
 }
 if(t.cd>0)return
 const live=s.units.filter(e=>e.hp>0)
 const candidates=live.filter(e=>dist(origin,e)<=a.range)
 const order=e=>[e.path.length-e.walk,-e.hp,e.hp,e.walk-e.path.length][t.mode]
 const first=candidates.sort((u,v)=>order(u)-order(v))[0]
 const focus=s.chests.find(c=>c.focus&&c.hp>0&&dist(origin,c)<=a.range)
 const chest=focus||(!first&&s.chests.filter(c=>c.hp>0&&dist(origin,c)<=a.range).sort((u,v)=>dist(origin,u)-dist(origin,v))[0])
 if(!t.lock&&chest){
  t.angle=Math.atan2(chest.y-t.cy,chest.x-t.cx);t.fire=s.clock;t.cd=a.cd
  shoot(s,t,[[chest.x,chest.y]])
  chest.hp-=a.damage*a.shots
  if(chest.hp<=0){
   chest.focus=false;s.grid[chest.y][chest.x]=0
   // Removing a blocker leaves all current paths legal. New spawns can take shortcuts.
   s.paths=solve(s,s.grid)
   const gold=has(s,'treasure_hunter')?100:60
   s.gold+=gold;emit(s,'treasure',chest.x,chest.y,{gold})
  }
  return
 }
 if(!first&&!t.lock){t.cd=0;t.ramp=1;t.volley=0;t.last=null;return}
 const aim=t.lock||first
 const dx=aim.x-origin.x,dy=aim.y-origin.y,len=Math.hypot(dx,dy)||1
 t.angle=Math.atan2(dy,dx)
 if(id==='railgun'&&!t.lock){
  t.lock={x:first.x,y:first.y,uid:first.uid};t.cd=.22
  emit(s,'lock',origin.x,origin.y,{angle:t.angle});return
 }
 t.lock=null;t.cd+=a.cd;t.fire=s.clock
 t.ramp=id==='prism'&&t.last===aim.uid?Math.min(A?3.6:2.4,t.ramp+.14):1;t.last=aim.uid
 let group=[aim]
 if(id==='spark'&&A){
  t.volley=(t.volley||0)+1
  if(t.volley<3)t.cd=.055
  else {t.volley=0;t.cd=Math.max(.02,a.cd-.11)}
 }
 if(id==='solar')group=B?candidates:candidates.filter(e=>(e.x-origin.x)*dx+(e.y-origin.y)*dy>=dist(origin,e)*len*(A?Math.cos(Math.acos(.72)*1.35):.72))
 if(id==='frost'&&!B||id==='cauldron')group=candidates
 if(id==='prism'&&B)group=candidates.slice(0,2)
 if(id==='arc'||id==='tempest'){
  const count=(id==='arc'?3+t.level+(A?4:0):A?11:7)+2*has(s,'arc_capacitor')
  while(group.length<count){
   const prev=group.at(-1)
   const n=live.filter(e=>!group.includes(e)&&dist(prev,e)<3.3).sort((x,y)=>dist(prev,x)-dist(prev,y))[0]
   if(!n)break
   group.push(n)
  }
  if(id==='tempest'&&A)for(const e of live)if(dist(e,aim)<2.4)stun(s,e,.5)
 }
 if(id==='blade'||id==='railgun'){
  group=live.filter(e=>{
   const x=e.x-origin.x,y=e.y-origin.y
   return (id!=='blade'||dist(origin,e)<=a.range)&&x*dx+y*dy>=0&&Math.abs(x*dy-y*dx)<len*(id==='blade'?.55:.9)
  }).sort((u,v)=>dist(origin,u)-dist(origin,v))
  if(id==='blade')for(let n=0;n<(A?3:1);n++){
   const last=group.at(-1)
   const bounce=live.filter(e=>!group.includes(e)&&dist(last,e)<=2.3&&
    Math.abs((e.x-origin.x)*dy-(e.y-origin.y)*dx)>=len*.55).sort((a,b)=>dist(last,a)-dist(last,b))[0]
   if(!bounce)break
   group.push(bounce)
  }
  if(id==='railgun'&&B)s.pools.push({t,...origin,angle:t.angle,line:true,r:.52,life:3,wait:0,pulse:0,lava:true})
 }
 if(id==='caldera'||id==='blight'){
  const lava=id==='caldera'
  for(let i=0;i<(lava&&A?2:1);i++){
   const dest=candidates[i]||aim,delay=i*.24
   s.pools.push({t,x:dest.x,y:dest.y,r:lava?(B?2.5:1.65):1.22*(A?1.45:1),life:lava?3:2.2,wait:(lava?.38:.24)+delay,pulse:0,lava})
   shoot(s,t,[[dest.x,dest.y]],{delay})
  }
  return
 }
 shoot(s,t,group.length?group.map(e=>[e.x,e.y]):[[aim.x,aim.y]],{heights:group.map(e=>e.id==='wisp'?1.62:.75)})
 for(const e of group){
  strike(s,t,e,a.damage*t.ramp,e===first)
  if(id==='spark'&&!A)hit(s,t,e,a.damage)
 }
}

const source=id=>({id,kills:0,damage:0,stats:{gold:1,crit:0,element:id==='meteor'?'PYRO':id==='surge'?'CRYO':'physical'}})
export function cast(s,id,x,y){
 if(s.phase!=='wave'||!['meteor','surge'].includes(id)||s.cooldowns[id]>0||
  !Number.isInteger(x)||!Number.isInteger(y)||x<0||x>8||y<0||y>12)return false
 const meteor=id==='meteor'
 s.cooldowns[id]=(meteor?22:24)*(has(s,'spellweaver')?.75:1)
 const r=meteor?2.15:2.8
 if(!meteor)for(const t of s.towers)if(Math.hypot(x-t.cx,y-t.cy)<=r)t.surgeUntil=s.clock+5
 for(let i=0;i<(meteor&&has(s,'twin_meteor')?2:1);i++){
  const delay=i*.38
  emit(s,id,x,y,{delay,r})
  const spell={x,y,r,id,wait:delay+(meteor?.32:0)}
  if(meteor)s.casts.push(spell)
  else detonate(s,spell)
 }
 return true
}
function detonate(s,c){
 const t=source(c.id),meteor=c.id==='meteor'
 for(const e of s.units)if(e.hp>0&&dist(e,c)<=c.r){
  strike(s,t,e,(meteor?135:14)*(1+.18*s.wave))
  stun(s,e,meteor?.8:2.2)
  if(!meteor)e.chill=2.2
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
   kind='rally';e.skillAt+=6.5
   const alive=s.units.filter(u=>u.rallied&&u.hp>0).length
   for(let n=alive;n<Math.min(4,alive+2);n++)spawn(s,e)
   for(const u of s.units)if(dist(e,u)<=3.2){u.immuneUntil=s.clock+2.5;u.stun=0}
 }
 emit(s,kind,e.x,e.y)
}
const airborne=e=>e.flying||e.id==='wisp'
function advance(s,e,dt){
 if(e.boss&&s.clock>=e.skillAt)bossSkill(s,e)
 for(let k of ['poison','burn','stun','chill','fragile','turn'])e[k]-=dt
 if(!airborne(e)){
  const spikes=cross(Math.round(e.x),Math.round(e.y)).slice(1).filter(p=>s.traits[p]==='SPIKED').length
  if(spikes)hit(s,s.thorns??=source('bleed'),e,14*Math.min(3,spikes)*dt*(has(s,'thorny_labyrinth')?1.5:1),true)
 }
 if(e.burn>0&&e.flame)hit(s,e.flame,e,(e.max*.029+3)*(e.flame.id==='solar'&&e.flame.branch==='A'?2:1)*dt*(s.chapter===3?1.25:1),true)
 if(e.poison<=0)e.stacks=0
 else if(e.acid)hit(s,e.acid,e,e.stacks*(3+e.max*(e.acid.id==='cauldron'?.014:.002))*dt,true)
 if(e.hp<=0)return
 if(e.id==='mender'&&(e.heal-=dt)<=0){
  for(let u of s.units)if(u.hp>0&&dist(e,u)<2&&!(u.healUntil>s.clock)){
   u.hp=Math.min(u.max,u.hp+u.max*(u.boss?.015:.06))
   if(u.boss)u.healUntil=s.clock+1.5
  }
  emit(s,'heal',e.x,e.y);e.heal=1.5
 }
 let prev=Math.floor(e.walk)
 if(e.stun<=0){
  const slow=e.id==='sapper'?1:e.chill>0?(e.deep?.42:.58):e.mudUntil>s.clock?.6:1
  e.walk+=dt*e.speed*(e.shieldUntil>s.clock?1.45:1)*slow*(protectedByBanner(s,e)?1.2:1)
  if(e.id==='phantom'&&!e.blinked&&e.hp<=e.max/2&&e.walk<e.path.length-3){
   e.blinked=true;e.walk=Math.min(e.walk+1.85,e.path.length-3);emit(s,'blink',e.x,e.y)
  }
 }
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
function award(s,n){const gain=Math.round(n*difficulties[s.difficulty].sparks);s.sparks+=gain;s.earned+=gain}
export function rerollDraft(s){
 if(s.phase!=='draft'||!s.draftRerolls)return false
 const pool=relics.filter(k=>!has(s,k)&&!s.choices.includes(k))
 if(pool.length<3)return false
 s.draftRerolls--;s.choices=[]
 while(s.choices.length<3)s.choices.push(pool.splice(Math.floor(random(s)*pool.length),1)[0])
 return true
}
const income=s=>34+8*s.vaults+beaconIncome(s)
function beaconIncome(s){
 return s.towers.reduce((n,t)=>n+(t.id==='beacon'?t.stats.income:0),0)
}
function finishWave(s){
 award(s,5)
 if(s.wave===s.waves)award(s,20)
 s.pools=[];s.casts=[]
 if(has(s,'gold_interest'))s.gold+=Math.min(40,Math.floor(s.gold*.1))
 s.gold+=income(s);s.beaconGold+=beaconIncome(s)
 if(s.wave>=s.waves){s.phase='win';s.choices=[];return}
 let pool=relics.filter(k=>!has(s,k))
 if(draftDue(s)&&pool.length>=3){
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
 s.clock+=dt;recharge(s,dt)
 for(const c of s.casts)if((c.wait-=dt)<=0)detonate(s,c)
 s.casts=s.casts.filter(c=>c.wait>0)
 const old=s.trailing
 if(old&&(old.timer-=dt)<=0){
  old.timer=spawn(s,null,old)==='swarm'?.13:.57
  if(++old.spawned===old.count)s.trailing=null
 }
 if(s.spawned<s.count&&(s.timer-=dt)<=0){
  s.timer=spawn(s)==='swarm'?.13:.57;s.spawned++
 }
 for(const e of s.units)if(e.hp>0)advance(s,e,dt)
 for(const p of s.pools){
  if((p.wait-=dt)>0)continue
  p.life-=dt
  if((p.pulse-=dt)<=0){
   if(!p.landed&&!p.line)emit(s,p.lava?'impact':'splash',p.x,p.y)
   for(const e of s.units)if(e.hp>0&&!airborne(e)){
    if(p.line){
     const x=e.x-p.x,y=e.y-p.y,c=Math.cos(p.angle),d=Math.sin(p.angle)
     if(x*c+y*d>=0&&x*c+y*d<=16&&Math.abs(x*d-y*c)<p.r){
      e.burn=2;e.flame=p.t;hit(s,p.t,e,p.t.stats.damage*.09,true)
     }
    }else if(dist(p,e)<p.r){
     if(p.lava&&p.t.branch==='B')e.mudUntil=s.clock+.55
     strike(s,p.t,e,p.t.stats.damage*(p.landed?.15:!p.lava&&p.t.branch==='B'?1.85:1))
    }
   }
   p.pulse=.5;p.landed=true
  }
 }
 s.pools=s.pools.filter(p=>p.life>0)
 for(let t of s.towers)attack(s,t,dt)
 s.units=s.units.filter(e=>e.hp>0)
 if(s.queuedIncome&&!s.trailing&&!s.units.some(e=>e.wave<s.wave)){
  award(s,5);s.gold+=s.queuedIncome;s.queuedIncome=0;s.beaconGold+=s.queuedBeacon;s.queuedBeacon=0
 }
 if(!s.hp)s.phase='loss'
 else if(!s.trailing&&s.spawned===s.count&&!s.units.length)finishWave(s)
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
   !s.grid.every(r=>r.length===9&&r.every(v=>[0,1,2,3].includes(v)))||
   !s.hand.every(c=>Object.hasOwn(shapes,c.id))||!s.towers.every(t=>Object.hasOwn(towers,t.id))||
   !s.choices.every(k=>relics.includes(k))||!s.relics.every(k=>relics.includes(k))||
   !Array.isArray(s.history)||s.units.length||s.pools.length||!s.floor||!s.inlays||
   !Number.isInteger(s.wave)||s.wave<0||!Number.isFinite(s.gold)||!(s.hp>0))return null
  if(s.mode==='endless')s.waves=Infinity
  const expected=create({stage:s.stage,mode:s.mode==='endless'?'endless':'campaign'})
  if(s.waves!==expected.waves||s.wave>s.waves||s.chapter!==expected.chapter||
   JSON.stringify(s.spawns)!==JSON.stringify(expected.spawns)||String(s.core)!==String(expected.core))return null
  if(!s.cooldowns)Object.assign(s,{cooldowns:{meteor:0,surge:0},energy:2,chests:[],vaults:0,traits:{},casts:[],retired:[],earned:0})
  s.totalKills??=[...s.towers,...s.retired].reduce((n,t)=>n+t.kills,0)+(s.thorns?.kills||0)
  s.beaconGold??=0;s.reactions??=0
  for(const c of s.chests)if(c.hp<=0&&s.grid[c.y][c.x]===2)s.grid[c.y][c.x]=0
  s.talents=ranks(s.talents)
  s.paths=solve(s,s.grid)
  return s.paths.every(path=>path.length)?s:null
 }catch{return null}
}
