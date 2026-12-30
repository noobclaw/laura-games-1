import { T, PI, V, group, liveBatch, setLowPower, part, box, bevel, ring, gem, rock, glow, cyl } from './textures3d.js';
import { biome } from './biomes3d.js';
import { masonry } from './walls3d.js';
import { tower, tints, thumbnails } from './towers3d.js';
import { enemy, shades } from './enemies3d.js';
import { sample, trailFX, attack, burstFX, poolFX, link } from './vfx3d.js';
export {tints}
const canvas=document.querySelector('canvas'), labels=document.querySelector('#labels')
const ray=new T.Raycaster(), floor=new T.Plane(V(0,1,0),0)
const floorRing=new T.RingGeometry(.986,1,96)
const dome=new T.SphereGeometry(1,24,12)
const glass=new T.MeshBasicMaterial({transparent:true,opacity:.26,depthWrite:false})
const frost=new T.Color(0x6cebff)
let backgroundLayer,backdrop,skyScene
let root,scene,weather,layer,scenery,army,land,clock=0,chapter=0,title=true,owner
let lastPaint=0,lastKey='',jobs=[],mounts=new Map(),actors=new Map(),bursts=[],numbers=[],punch=0
const renderer = new T.WebGLRenderer({
  canvas: canvas, preserveDrawingBuffer:false,
  antialias: true,
  powerPreference: 'high-performance',
});
const gl=renderer.getContext(), debug=gl.getExtension('WEBGL_debug_renderer_info')
const software=debug&&/swiftshader|llvmpipe|software|basic render|warp/i.test(gl.getParameter(debug.UNMASKED_RENDERER_WEBGL))
renderer.toneMapping = T.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.12;
renderer.outputColorSpace = T.SRGBColorSpace;
renderer.shadowMap.enabled = !software;
renderer.shadowMap.type = T.PCFSoftShadowMap;
const camera=new T.PerspectiveCamera(34,1,.25,350)
setLowPower(software)
export const portraits=thumbnails(renderer)
export function measure(){
 const gl=renderer.getContext()
 return {zoom,yawOffset,portraits:Object.keys(portraits).length,draws:renderer.info.render.calls,geometries:renderer.info.memory.geometries,
  textures:renderer.info.memory.textures,dpr:renderer.getPixelRatio(),glError:gl.getError(),version:T.REVISION}
}
export function project(x,y,h=0){
 const p=V(x-4,h,y-6).project(camera)
 return [(1+p.x)*innerWidth/2,(1-p.y)*innerHeight/2]
}
export function pickCell(event,large){
 const b=canvas.getBoundingClientRect()
 ray.setFromCamera({x:2*(event.clientX-b.left)/b.width-1,y:1-2*(event.clientY-b.top)/b.height},camera)
 const p=ray.ray.intersectPlane(floor,V())
 if(!p)return [-1,-1]
 const x=Math.round(p.x)+4,y=Math.round(p.z)+6
 if(large&&x>=0&&x<9&&y>=0&&y<13)return [Math.min(7,x),Math.min(11,y)]
 return [x,y]
}
const wide=()=>innerWidth/innerHeight>=1.2
let top=0,bottom=0,slow=0,fast=0,frames=0
let zoom=1,yawOffset=0,zoomGoal=1,yawGoal=0
export function orbit(degrees=0,factor=1,reset=false){
 yawGoal=reset?0:Math.max(-25,Math.min(25,yawGoal+degrees))
 zoomGoal=reset?1:Math.max(.82,Math.min(1.35,zoomGoal*factor))
}
export function cycleAngle(){
 yawGoal=yawGoal>11?-22:yawGoal< -11?0:22
}
function frame(shake=0,photo=false){
 const w=photo?1000:innerWidth,h=photo?820:innerHeight,desktop=!photo&&wide()
 const pitch=photo?.77:title?.707:desktop?.817:.995,yaw=photo?.32:title?.43+clock*.091:(desktop?.317:.067)+yawOffset*PI/180
 const y0=photo?0:top+(title?Math.min(w*.39,h*.26):63)
 const y1=photo?h:h-bottom-(title?201:desktop?8:221)
 const scale=Math.max(6,Math.min((y1-y0)/(photo?20.5:title?16.7:desktop?17.46:15.85),w/(desktop?24:title?20.35:13.2)))
 const distance=h/(photo||title?1:zoom)/(2*Math.tan(camera.fov*PI/360)*scale)
 camera.position.set(Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),Math.cos(yaw)*Math.cos(pitch)).multiplyScalar(distance)
 camera.lookAt(0,0,0)
 camera.aspect=w/h
 const cx=desktop&&!title?w*.38:w*.5,cy=(y0+y1)/2-scale*(desktop?1.58:.51)
 camera.setViewOffset(w,h,w*.5-cx+shake*recoilX,h*.5-cy+shake*recoilY,w,h)
 camera.updateMatrixWorld()
}
export function sizeView(s){
 backdrop?.dispose();backdrop=null
 title=!s;lastKey=''
 const style=getComputedStyle(document.documentElement)
 top=parseFloat(style.getPropertyValue('--top'))||0
 bottom=parseFloat(style.getPropertyValue('--bottom'))||0
 const d=Math.min(software?1:2,devicePixelRatio)
 if(renderer.getPixelRatio()!==d)renderer.setPixelRatio(d)
 if(canvas.width!==Math.floor(innerWidth*d)||canvas.height!==Math.floor(innerHeight*d))
  renderer.setSize(innerWidth,innerHeight,false)
 frame()
}
function adapt(ms){
 slow=ms>27?slow+1:Math.max(0,slow-1)
 fast=ms<18?fast+1:0
 const d=renderer.getPixelRatio(),lo=wide()?.78:1
 if(slow>=6&&d>lo){renderer.setPixelRatio(Math.max(lo,d*.8));slow=0}
 if(!software&&fast>=120&&d<Math.min(2,devicePixelRatio)){renderer.setPixelRatio(Math.min(2,devicePixelRatio,d*1.1));fast=0}
}
function reset(s){
 layer?.dispose()
 backgroundLayer?.dispose()
 backdrop?.dispose()
 backgroundLayer=backdrop=null
 for(const old of [scene,skyScene])old?.traverse(m=>{
  if(m.isLight)m.shadow?.dispose()
  if(m.isMesh){m.geometry.dispose();m.material.dispose()}
 })
 owner=s;chapter=(s?.chapter??0)+1;title=!s
 scene=new T.Scene()
 root=new T.Group()
 // In a fixed overhead view software rasterizers can cache the terrain pass.
 // On a GPU all layers share one depth buffer and animate at display rate.
 const cached=software&&!title
 const landscape=cached?new T.Group():root
 skyScene=cached?new T.Scene():null
 land=group(landscape)
 weather=biome(skyScene||scene,land,group(root),chapter,s)
 if(cached)backgroundLayer=liveBatch(skyScene,landscape)
 scenery=group(root);army=group(root)
 layer=liveBatch(scene,root)
 mounts.clear();actors.clear();labels.replaceChildren()
 bursts=[];numbers=[];jobs=[];lastKey='';punch=hold=0
 pools.clear();rays.clear();freeNumbers.length=0
 for(let i=0;i<48;i++){const el=label('damage','');el.hidden=true;freeNumbers.push(el)}
 zoomGoal=zoom=1;yawGoal=yawOffset=0
 frame()
}
const baseCells = [
  [-4, -4],
  [-3, -4],
  [-2, -4],
  [-1, -4],
  [0, -4],
  [1, -4],
  [-3, -5],
  [-1, -2],
  [0, -2],
  [1, -2],
  [2, -2],
  [3, -2],
  [4, -2],
  [3, -1],
  [-4, 1],
  [-3, 1],
  [-2, 1],
  [-1, 1],
  [0, 1],
  [-3, 2],
  [-2, 2],
  [0, 4],
  [1, 4],
  [2, 4],
  [3, 4],
  [4, 4],
  [3, 5],
];
const center=([x,y])=>[x-4,y-6]
const types={PYRO:'fire',CRYO:'frost',VENOM:'venom',STORM:'storm',ARCANE:'arcane',GOLD:'gold'}
function medallion(parent,x,z,id,covered=false){
 const high=id==='HIGH',g=group(parent,x,high?.26:.038,z)

 const c={DMG:0xff6e43,SPD:0x63ffb6,RNG:0x72efff,CRIT:0xff74ff,GOLD:0xffcd32,HIGH:0xfff2c5}[id]
 if(covered){
  g.position.set(x,.864,z+.467)
  g.rotation.x=PI*.18;g.scale.setScalar(.48)
  glow(g,c,0,.15,0,.98)
 }else if(high){
  for(const [y,w,h,col] of [[-.2,.99,.12,0xc48231],[-.096,.87,.15,0x304757],[-.01,.97,.07,0xffcf54]])
   bevel(g,'brass',col,0,y,0,w,h,w,.16)
  for(const d of [-1,1])for(const i of [-1,1]){
   gem(g,'lit',0xffeb81,d*.34,.055,i*.34,.107,.19,.107)
   box(g,'brass',0xffc047,d*.27,-.12,i*.4,.062,.15,.08)
  }
  glow(g,0xffbb28,0,.13,0,1.3)
 }
 cyl(g,'brass',0xffc858,0,0,0,.417,.063)
 cyl(g,'stone',0x232040,0,.03,0,.35,.053)
 if(id==='RNG'||id==='GOLD'){
  ring(g,'lit',c,0,.073,0,.206).rotation.x=PI/2
  cyl(g,'lit',c,0,.08,0,id==='GOLD'?.13:.06,.03)
 }else if(id==='HIGH'||id==='SPD'){
  for(const d of [-1,1])for(const i of [-1,1])
   box(g,'lit',c,d*.091,.08,i*.1,.26,.042,.077).rotation.y=-d*.63
  if(id==='SPD')g.rotateY(-PI/2)
 }else for(let i=0;i<(id==='CRIT'?4:2);i++)
  box(g,'lit',c,0,.081,0,.072,.043,.54).rotation.y=PI/4+i*(id==='CRIT'?PI/4:PI/2)
}
function obstacle(air,x,z){
  const p = group(air, x, 0, z);
  for (let s = -1; s <= 1; s++) {
    const m = group(p, s * 0.256, 0, s * 0.143);
    m.rotation.z = -s * 0.37;
    const h = s === 0 ? 1.49 : 0.918;
    if (chapter === 2 || chapter === 4) {
      const c = chapter === 2 ? 0x53eaff : 0x432639;
      cyl(m, chapter === 2 ? 'ice' : 'lava', c, 0, h * 0.358, 0, 0.22, h * 0.716, 0.86, 5);
      cyl(
        m,
        chapter === 2 ? 'ice' : 'stone',
        chapter === 2 ? 0xc9ffff : c,
        0,
        h * 0.862,
        0,
        0.189,
        h * 0.29,
        0,
        5,
      );
      gem(m, 'lit', chapter === 2 ? 0xd2ffff : 0xff6000, 0, h * 0.528, 0.19, 0.092, h * 0.673, 0.081);
    } else {
      rock(m, 'stone', 0x736863, 0, h * 0.266, 0, 0.617, h * 0.642, 0.551);
      rock(m, 'moss', chapter === 3 ? 0x419470 : 0x729534, 0, h * 0.55, 0, 0.521, 0.231, 0.44);
    }
  }
}

function label(cls,text){
 const el=document.createElement('span')
 el.className=cls;el.textContent=text;labels.append(el)
 return el
}
function position(el,x,y,h,dy=0){
 const [a,b]=project(x,y,h)
 el.style.transform='translate(-50%,-50%) translate('+Math.round(a)+'px,'+Math.round(b+dy)+'px)'
}
function halo(parent,x,y,r,c,height=.075){
 const m=part(parent,floorRing,'lit',c,x-4,height,y-6,r,r,1)
 m.rotation.x=-PI/2
 return m
}
function rebuild(s,v){
 scenery.clear();mounts.clear();jobs=[]
 labels.querySelector('.steps')?.remove()
 const walls=[],marks={},obstacles=[],occupied=[]
 if(title){
  walls.push(...baseCells,[2,2])
  obstacles.push([-4,-1],[4,-5],[-3,5],[4,5])
 }else{
  s.grid.forEach((row,y)=>row.forEach((a,x)=>{
   const p=center([x,y])
   if(a===1){
    walls.push(p);marks[p]=types[s.inlays[[x,y]]]
    const trait=s.traits[[x,y]]
    if(trait)for(let i=-1;i<=1;i++){
     const spike=trait==='SPIKED'
     gem(scenery,'lit',spike?0xff5037:trait==='CONDUIT'?0x35ffff:0xffd83b,p[0]+.26*i,.77,p[1]+.4,.14,spike?.51:.18,.14)
    }
   }
   if(a===2){
    const chest=s.chests.find(q=>q.x===x&&q.y===y)
    if(!chest)obstacles.push(p)
    else if(chest.hp>0){
     if(chest.focus)halo(scenery,x,y,.62,0xffe465,.38)
     const g=group(scenery,p[0],.29,p[1])
     box(g,'wood',0xaf4227,0,0,0,.86,.54,.64)
     box(g,'brass',0xffba29,0,.13,0,.91,.08,.69)
     for(const d of [-1,1])box(g,'brass',0xffcb38,d*.31,0,0,.095,.59,.71)
     gem(g,'lit',0xffef80,0,.32,0,.27,.2,.29)
     glow(g,0xffb314,0,.31,0,.9)
    }
   }
   if(!a&&s.chests.some(q=>q.x===x&&q.y===y&&q.hp<=0)){
    for(let j=0;j<3;j++)cyl(scenery,'brass',0xd4a45e,p[0]+(j-1)*.15,.024,p[1]+(j%2?-.16:.1),.086,.027)
   }
   if(a<=1&&s.floor[[x,y]])medallion(scenery,...p,s.floor[[x,y]],a===1)
  }))
 }
 obstacles.forEach(p=>obstacle(scenery,...p))
 const towers=title?[['solar',2,-2],['frost',-2,-4],['arc',3,4],['railgun',-2.5,1.5],['spark',-3,-4],
  ['beacon',4,-2],['prism',1,4],['blade',0,1]].map(([id,x,y],i)=>({id,level:1+i%3,cx:x+4,cy:y+6,size:id==='railgun'?2:1})):s.towers
 for(const t of towers)occupied.push(center([t.cx,t.cy]))
 const ghost=v.preview?v.points.map(center):[]
 const masonryLayer=masonry(scenery,walls,ghost,v.preview?.valid,occupied,title?null:marks,v.theme)
 jobs.push(masonryLayer.update)
 if(!title){
  for(const path of v.preview?.valid?v.preview.pathsBySpawn:s.paths)jobs.push(trailFX(scenery,path.map(center)))
  if(ghost.length){
   const badge=label('steps',v.caption)
   jobs.push(t=>position(badge,...v.hover,2.1,-6+2*Math.sin(t*3)))
  }
  if(v.spell&&v.hover)halo(scenery,...v.hover,v.spell==='meteor'?2.15:2.8,v.spell==='meteor'?0xff7224:0x74fbff,.2)
  if(v.range){
   halo(scenery,v.range.cx,v.range.cy,v.radius,0x7ffff4)
   if(v.mount)for(const [x,y] of v.points)halo(scenery,x,y,.43,v.valid?0x5dffab:0xff4c20,1.36)
  }
 }
 towers.forEach((t,i)=>{
  const model=tower(scenery,t.id,t.level,t.branch)
  model.p.position.set(t.cx-4,t.size===2?1.282:.775,t.cy-6)
  const frozen=t.frozenUntil>s?.clock
  if(frozen){
   model.p.traverse(m=>{if(m.isMesh)m.userData.tint.lerp(frost,.67)})
   halo(scenery,t.cx,t.cy,.69,0x51eeff,1.08)
  }
  mounts.set(t,model)
  if(t.id==='beacon')for(const u of towers)if(u!==t&&Math.hypot(u.cx-t.cx,u.cy-t.cy)<=2.15)
   jobs.push(link(scenery,V(t.cx-4,1.76,t.cy-6),V(u.cx-4,1.31,u.cy-6)))
  if(s?.phase==='wave'&&t.surgeUntil>s.clock)halo(scenery,t.cx,t.cy,.64,0x75ffff,1.14)
  jobs.push(time=>{
   const age=title||s.phase!=='wave'?10:s.clock-t.fire
   model.update(time,title?-.56+.3*Math.sin(time+i):PI/2-t.angle,Math.max(0,1-age*4)**2)
  })
 })
 layer.invalidate()
 renderer.shadowMap.needsUpdate=true
}
function updateArmy(s,time){
 const alive=new Set(s.units)
 for(const [u,m] of actors)if(!alive.has(u)){
  m.p.removeFromParent();m.bar?.remove();actors.delete(u);layer.invalidate()
 }
 for(const u of s.units){
  let model=actors.get(u)
  if(!model){
   model=enemy(army,u.id,chapter===4)
   if(u.mini)model.p.scale.multiplyScalar(.71)
   if(!u.boss){
    model.bar=label('hp','')
    model.bar.append(document.createElement('i'))
   }
   if(u.id==='juggernaut')model.shield=part(model.p,dome,glass,0xffcf40,0,.6,0,.84,.92,.84)
   actors.set(u,model);layer.invalidate()
  }
  const [,,angle]=sample(u.path,u.walk)
  const lane=u.mini?(u.uid%2?.19:-.19):0
  model.update(time+u.uid,u.x-4+lane*Math.cos(angle),u.y-6-lane*Math.sin(angle),angle,u,s.clock)
  if(model.shield)model.shield.visible=u.shieldUntil>s.clock
  if(model.bar){
   model.bar.hidden=u.hp>=u.max
   model.bar.firstChild.style.width=(100*u.hp/u.max)+'%'
   position(model.bar,u.x,u.y,u.id==='wisp'?2.45:1.63)
  }
 }
}
const pools=new Map(),freeNumbers=[],rays=new Map()
let recoilX=0,recoilY=0,hold=0
export function hitStop(dt,reduced){
 if(reduced){hold=0;return dt}
 if(!hold)return dt
 const stop=Math.min(hold,dt);hold-=stop;return dt-stop
}
function floatText(e,text,cls){
 const call=!!text
 let n=!call&&numbers.find(n=>!n.call&&n.uid===e.uid&&n.age<.26)
 if(call)n=numbers.find(n=>n.text===text&&n.age<.3&&Math.hypot(e.x-n.x,e.y-n.y)<1.6)
 if(!n){
  if(!freeNumbers.length){
   const old=numbers.reduce((a,b)=>a.age>b.age?a:b)
   numbers.splice(numbers.indexOf(old),1);freeNumbers.push(old.el)
  }
  const el=freeNumbers.pop()
  n={...e,v:0,crit:false,el,age:0,call,text,offset:.38*(numbers.length%3-1)}
  numbers.push(n);el.hidden=false
 }
 n.x=e.x;n.y=e.y;n.v+=e.v||0;n.crit||=e.crit
 n.el.className='damage '+(cls||(n.crit?'crit':''))
 n.el.textContent=text||((n.crit?e.critical+'! ':'')+Math.max(1,Math.round(n.v)))
}
export function effect(e){
 const k=e.kind
 if(k==='number')return floatText(e)
 if(k==='reaction')floatText(e,e.caption,'reaction '+e.type)
 if(k==='treasure')floatText(e,'+'+e.gold,'crit')
 const shot=k==='lock'||tints[k]&&k!=='beacon'
 let p,update,duration=.6
 if(shot){
  const found=[...mounts].find(([t])=>t.cx===e.x&&t.cy===e.y)
  const a=V(e.x-4,1.7,e.y-6)
  if(found){
   const [t,m]=found
   m.update(clock,PI/2-t.angle)
   m.muzzle.updateWorldMatrix(true,false)
   a.setFromMatrixPosition(m.muzzle.matrixWorld)
  }
  if(k==='lock'&&found)e.track=found[0]
  if(k==='lock'||k==='railgun'&&e.branch==='B')e.to=[[e.x+Math.cos(e.angle)*16,e.y+Math.sin(e.angle)*16]]
  if(!e.to?.length)return
  p=group(root)
  duration=({spark:.22,solar:.18,blade:.41,caldera:.38,blight:.24,prism:.16,lock:.22,railgun:.34,arc:.24,tempest:.33})[k]||.37
  if(k==='blade'){
   let last=a,length=0
   e.to.forEach(([x,y],i)=>{
    const end=V(x-4,e.heights?.[i]??.75,y-6)
    length+=last.distanceTo(end);last=end
   })
   duration=Math.max(.12,length/14)
  }
  if(k==='cauldron')duration=.66
  if(k==='prism'||k==='solar'&&e.branch!=='B'){
   const key=[k,e.x,e.y].join()
   const old=rays.get(key)
   if(old)old.expired=true
   const effect={p,age:0,duration,update:attack(p,e,a)}
   rays.set(key,effect);bursts.push(effect);layer.invalidate();return
  }
  update=attack(p,e,a)
 }else{
  if(!['charge','fission','pulse','rally','impact','splash','death','drop','heal','burst','meteor','surge','reaction','treasure','blink'].includes(k))return
  p=group(root,e.x-4,.14,e.y-6)
  if(k==='meteor')duration=1
  if(k==='death'||k==='drop')duration=e.boss?1.13:.46
  update=burstFX(p,e,k==='death'?shades[e.id]:null)
 }
 if(['railgun','reaction','impact','charge','pulse','rally','surge','fission','tempest'].includes(k)||e.boss||e.fusion){
  punch=.24;hold=e.boss?.046:.021
  const theta=e.angle??Math.atan2(e.y-6,e.x-4)
  recoilX=4*Math.cos(theta);recoilY=3*Math.sin(theta)
 }
 bursts.push({p,age:-(e.delay||0),duration,update})
 layer.invalidate()
}
function hazards(s){
 for(const [q,m] of pools)if(!s.pools.includes(q)){
  m.g.removeFromParent();pools.delete(q);layer.invalidate()
 }
 for(const q of s.pools)if(q.landed){
  if(!pools.has(q)){pools.set(q,poolFX(root,q));layer.invalidate()}
  pools.get(q).update(clock)
 }
}
function terrainPass(photo=false){
 if(!backgroundLayer)return
 const w=canvas.width,h=canvas.height
 if(!photo&&backdrop)return
 const target=new T.WebGLRenderTarget(w,h)
 target.texture.colorSpace=T.SRGBColorSpace
 backgroundLayer.sync(camera)
 renderer.setRenderTarget(target)
 renderer.render(skyScene,camera)
 renderer.setRenderTarget(null)
 scene.background=target.texture
 if(photo)return target
 backdrop=target
}
export function draw(s,v,dt,ms){
 const changed=s!==owner
 if(changed)reset(s)
 for(const n of numbers)n.age+=dt
 for(const b of bursts)b.age+=dt
 const moving=Math.abs(zoom-zoomGoal)+Math.abs(yawGoal-yawOffset)>.0005
 if(moving){
  const blend=v.reduced?1:1-Math.exp(-Math.max(.01,ms*.001)*13)
  zoom+=(zoomGoal-zoom)*blend;yawOffset+=(yawGoal-yawOffset)*blend
  backdrop?.dispose();backdrop=null
 }
 const delta=v.reduced?0:dt
 clock+=delta
 punch=Math.max(0,punch-dt)

 const key=title?'title':[v.theme,s.phase,s.chests.map(q=>q.hp>0?q.focus?2:1:0),v.spell,v.hover&&v.spell?v.hover:null,s.history.length,s.hand.length,s.phase==='build'?v.hover:null,v.range?.cx,v.range?.cy,v.points.flat(),v.valid,v.caption,v.radius,
  ...s.towers.map(t=>[t.id,t.cx,t.cy,t.level,t.branch,t.surgeUntil>s.clock,t.frozenUntil>s.clock])].join('|')
 // A paused scene needs no new GPU work. Software rasterizers also pace idle animation.
 const interval=s?.phase==='wave'||numbers.length||bursts.length?105:title?250:320
 if(!moving&&!changed&&key===lastKey&&(!dt||software&&performance.now()-lastPaint<interval))return
 // A framebuffer size change discards its pixels, so always paint in the same frame.
 if(++frames>3&&dt)adapt(ms)
 lastPaint=performance.now()
 const elapsed=.24-punch
 const shake=v.reduced||!punch?0:Math.exp(-elapsed*17)*Math.sin(elapsed*23)
 frame(shake)
 if(backdrop)backdrop.texture.offset.set(shake*recoilX/innerWidth,-shake*recoilY/innerHeight)
 if(lastKey!==key){rebuild(s,v);lastKey=key}
 weather(clock)
 terrainPass()
 for(const update of jobs)update(clock)
 if(s)updateArmy(s,clock)
 if(s)hazards(s)
 const placed=[]
 numbers=numbers.filter(n=>{
  const life=n.call?.94:.7
  if(n.age>life){n.el.hidden=true;freeNumbers.push(n.el);return false}
  // Group simultaneous ticks by actor, then separate nearby labels in screen pixels.
  const [px,py]=project(n.x+n.offset,n.y,(n.call?2.5:1.2)+n.age*1.7)
  const half=Math.max(12,Array.from(n.el.textContent).reduce((w,c)=>w+(c.charCodeAt(0)>255?9:n.call||n.crit?6:4.5),0))
  const x=Math.max(half+5,Math.min(innerWidth-half-5,px))
  let y=py
  for(let i=0;i<placed.length+1;i++){
   const clash=placed.find(q=>Math.abs(q.x-x)<q.half+half+6&&Math.abs(q.y-y)<25)
   if(!clash)break
   y=clash.y-26
  }
  const ceiling=top+(s?.units.some(u=>u.boss)?112:68)
  if(y<ceiling){
   y=ceiling
   for(let i=0;i<placed.length+1;i++){
    const clash=placed.find(q=>Math.abs(q.x-x)<q.half+half+6&&Math.abs(q.y-y)<25)
    if(!clash)break
    y=clash.y+26
   }
  }
  placed.push({x,y,half})
  n.el.style.transform='translate(-50%,-50%) translate('+Math.round(x)+'px,'+Math.round(y)+'px)'
  n.el.style.opacity=Math.min(1,(life-n.age)*5)
  return true
 })
 bursts=bursts.filter(b=>{
  if(b.expired||b.age>=b.duration&&b.shown){b.p.removeFromParent();layer.invalidate();return false}
  b.p.scale.setScalar(b.age<0?.00001:1)
  if(b.age>=0){b.update(Math.min(b.age/b.duration,b.shown?1:.34));b.shown=true}
  return true
 })
 layer.sync(camera)
 renderer.shadowMap.autoUpdate=false
 if((title||s?.phase==='wave')&&frames%3===0)renderer.shadowMap.needsUpdate=true
 renderer.render(scene,camera)
}
export function snapshot(ctx){
 const d=renderer.getPixelRatio()
 renderer.setPixelRatio(1)
 renderer.setSize(1000,820,false)
 frame(0,true)
 const photo=terrainPass(true)
 layer.sync(camera)
 renderer.render(scene,camera)
 ctx.drawImage(canvas,40,179,1000,820)
 if(photo){scene.background=backdrop.texture;photo.dispose()}
 renderer.setPixelRatio(d);renderer.setSize(innerWidth,innerHeight,false)
 frame();layer.sync(camera);renderer.render(scene,camera)
}
