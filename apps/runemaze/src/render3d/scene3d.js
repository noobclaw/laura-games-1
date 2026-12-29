import { T, PI, V, group, liveBatch, setLowPower, part, ring, gem, rock, glow, cyl } from './textures3d.js';
import { biome } from './biomes3d.js';
import { masonry, emblem } from './walls3d.js';
import { tower, tints, thumbnails } from './towers3d.js';
import { enemy } from './enemies3d.js';
import { sample, trailFX, attack } from './vfx3d.js';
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
 return {draws:renderer.info.render.calls,geometries:renderer.info.memory.geometries,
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
function frame(shake=0,photo=false){
 const w=photo?1000:innerWidth,h=photo?820:innerHeight,desktop=!photo&&wide()
 const pitch=photo?.77:title?.707:desktop?.817:.995,yaw=photo?.32:title?.43+clock*.091:desktop?.317:.067
 const y0=photo?0:top+(title?Math.min(w*.39,h*.26):63)
 const y1=photo?h:h-bottom-(title?201:desktop?8:221)
 const scale=Math.max(6,Math.min((y1-y0)/(photo?20.5:title?16.7:desktop?17.46:15.85),w/(desktop?24:title?20.35:13.2)))
 const distance=h/(2*Math.tan(camera.fov*PI/360)*scale)
 camera.position.set(Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),Math.cos(yaw)*Math.cos(pitch)).multiplyScalar(distance)
 camera.lookAt(0,0,0)
 camera.aspect=w/h
 const cx=desktop&&!title?w*.38:w*.5,cy=(y0+y1)/2-scale*(desktop?1.58:.51)
 camera.setViewOffset(w,h,w*.5-cx+shake,h*.5-cy-shake,w,h)
 camera.updateMatrixWorld()
}
export function sizeView(s){
 backdrop?.dispose();backdrop=null
 title=!s;lastKey=''
 const style=getComputedStyle(document.documentElement)
 top=parseFloat(style.getPropertyValue('--top'))||0
 bottom=parseFloat(style.getPropertyValue('--bottom'))||0
 const d=Math.min(2,devicePixelRatio)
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
 if(fast>=120&&d<Math.min(2,devicePixelRatio)){renderer.setPixelRatio(Math.min(2,devicePixelRatio,d*1.1));fast=0}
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
 weather=biome(skyScene||scene,land,group(root),chapter)
 if(cached)backgroundLayer=liveBatch(skyScene,landscape)
 scenery=group(root);army=group(root)
 layer=liveBatch(scene,root)
 mounts.clear();actors.clear();labels.replaceChildren()
 bursts=[];numbers=[];jobs=[];lastKey='';punch=0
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
const types={PYRO:'fire',CRYO:'frost',VENOM:'venom',STORM:'storm',ARCANE:'arcane',GOLD:'gold',
 DMG:'fire',SPD:'storm',RNG:'frost',CRIT:'arcane'}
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
   if(a===1){walls.push(p);marks[p]=types[s.inlays[[x,y]]||s.floor[[x,y]]]}
   if(a===2)obstacles.push(p)
   if(!a&&s.floor[[x,y]]){
    const socket=group(scenery,...[p[0],-.57,p[1]])
    socket.scale.setScalar(.8)
    emblem(socket,types[s.floor[[x,y]]])
   }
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
  if(v.range){
   halo(scenery,v.range.cx,v.range.cy,v.radius,0x7ffff4)
   if(v.mount)for(const [x,y] of v.points)halo(scenery,x,y,.43,v.valid?0x5dffab:0xff4c20,1.36)
  }
 }
 towers.forEach((t,i)=>{
  const model=tower(scenery,t.id,t.level)
  model.p.position.set(t.cx-4,t.size===2?1.282:.775,t.cy-6)
  const frozen=t.frozenUntil>s?.clock
  if(frozen){
   model.p.traverse(m=>{if(m.isMesh)m.userData.tint.lerp(frost,.67)})
   halo(scenery,t.cx,t.cy,.69,0x51eeff,1.08)
  }
  mounts.set(t,model)
  const fire=s?.phase==='wave'&&t.id!=='beacon'?attack(scenery,t.id):null
  jobs.push(time=>{
   const age=title||s.phase!=='wave'?10:s.clock-t.fire
   model.update(time,title?-.56+.3*Math.sin(time+i):PI/2-t.angle,Math.max(0,1-age*4)**2)
   if(!fire)return
   const phase=age/(t.id==='caldera'?.52:t.id==='solar'?.19:.34)
   if(!model.target||phase>1)return fire(2)
   model.muzzle.updateWorldMatrix(true,false)
   fire(phase,V().setFromMatrixPosition(model.muzzle.matrixWorld),model.target)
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
  model.update(time+u.uid,u.x-4+lane*Math.cos(angle),u.y-6-lane*Math.sin(angle),angle)
  if(model.shield)model.shield.visible=u.shieldUntil>s.clock
  if(model.bar){
   model.bar.hidden=u.hp>=u.max
   model.bar.firstChild.style.width=(100*u.hp/u.max)+'%'
   position(model.bar,u.x,u.y,1.63)
  }
 }
}
const colors={charge:0xffde50,pulse:0x77eaff,fission:0x39ff93,rally:0xff6813,death:0xffcc77,impact:0xff6413,
 heal:0x8eff98,burst:0xff9525,drop:0xffdd83,lock:0xff51d7}
export function effect(e){
 if(e.to){
  for(const [t,m] of mounts)if(t.cx===e.x&&t.cy===e.y){
   const [x,y]=e.kind==='railgun'?e.to.reduce((a,b)=>Math.hypot(a[0]-e.x,a[1]-e.y)>Math.hypot(b[0]-e.x,b[1]-e.y)?a:b):e.to[0]
   m.target=V(x-4,.7,y-6)
   if(t.size===2)punch=.14
  }
 }
 if(e.kind==='number'&&numbers.length<24){
  const el=label(e.crit?'damage crit':'damage',e.v+(e.crit?'!':''))
  const offset=.36*(numbers.length%3-1)
  position(el,e.x+offset,e.y,1.1)
  numbers.push({...e,offset,age:0,el})
 }
 if(!colors[e.kind]||bursts.length>=20)return
 const big=['charge','fission','pulse','rally','impact'].includes(e.kind)||e.boss
 if(big)punch=.2
 const p=group(root,e.x-4,.14,e.y-6),c=colors[e.kind]
 halo(p,4,6,1,c)
 glow(p,c,0,.5,0,1.9)
 for(let i=0;i<12;i++)gem(p,'lit',c,Math.sin(i*2.4),.1+(i%5)*.13,Math.cos(i*2.4),.073,.21,.073)
 bursts.push({p,age:0,big});layer.invalidate()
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
 for(const b of bursts)b.age+=dt/(b.big?.65:.29)
 const delta=v.reduced?0:dt
 clock+=delta
 punch=Math.max(0,punch-dt)

 const key=title?'title':[v.theme,s.phase,s.history.length,s.hand.length,s.phase==='build'?v.hover:null,v.range?.cx,v.range?.cy,v.points.flat(),v.valid,v.caption,v.radius,
  ...s.towers.map(t=>[t.id,t.cx,t.cy,t.level,t.frozenUntil>s.clock])].join('|')
 // A paused scene needs no new GPU work. Software rasterizers also pace idle animation.
 const interval=s?.phase==='wave'||numbers.length||bursts.length?105:title?250:320
 if(!changed&&key===lastKey&&(!dt||software&&performance.now()-lastPaint<interval))return
 // A framebuffer size change discards its pixels, so always paint in the same frame.
 if(++frames>3&&dt)adapt(ms)
 lastPaint=performance.now()
 const shake=v.reduced?0:punch*12*Math.sin(clock*99)
 frame(shake)
 if(backdrop)backdrop.texture.offset.set(shake/innerWidth,shake/innerHeight)
 if(lastKey!==key){rebuild(s,v);lastKey=key}
 weather(clock)
 terrainPass()
 for(const update of jobs)update(clock)
 if(s)updateArmy(s,clock)
 numbers=numbers.filter(n=>{
  if(n.age>.72||s?.phase!=='wave'){n.el.remove();return false}
  position(n.el,n.x+n.offset,n.y,1.1+n.age*1.9)
  n.el.style.opacity=Math.min(1,(.72-n.age)*4)
  return true
 })
 bursts=bursts.filter(b=>{
  if(b.age>1){b.p.removeFromParent();layer.invalidate();return false}
  b.p.scale.setScalar(.12+b.age*(b.big?3.1:.79));return true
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
