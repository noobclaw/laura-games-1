/// <reference path="./.dy/dy.d.ts" />
import { createSession } from './session.js'
import { instruments } from './sound.js'
import { pointerToCanvasUV } from './pointer-coordinates.js'
import { resolveSafeRegions, isPointInteractive } from './safe-layout.js'
import { createPainter } from './paint.js'
import { createFeed } from './scenes/feed.js'

const ready = dy.deferFeedReady()
const canvas = document.createElement('canvas')
document.body.appendChild(canvas)
const viewport={left:0,top:0,right:720,bottom:1560}
let regions, snapshot, press, frameId=null, previous=0, version=0
let visible=false, wanted='feed', active=null, reported=false, retry=false
const game=createSession(()=>{ sound.mix(); paint.dirty(); invalidate() })
const sound=instruments(game)
const paint=createPainter(canvas,game)
const app={game,sound,paint,invalidate}
const feed=createFeed(app)
let detail=null

function onLayout() {
  const dpr=Math.min(2,window.devicePixelRatio || 1)
  const w=window.innerWidth,h=window.innerHeight
  const width=Math.round(w*dpr), height=Math.round(h*dpr)
  if(canvas.width!==width) canvas.width=width
  if(canvas.height!==height) canvas.height=height
  viewport.bottom=720*h/w; const transformRect=r=>({left:r.left*720/w,right:r.right*720/w,top:r.top*viewport.bottom/h,bottom:r.bottom*viewport.bottom/h})
  regions=resolveSafeRegions(viewport,snapshot,wanted,{transformRect})
  paint.layout(regions)
  paint.dirty()
  invalidate()
}
function invalidate(){
  if(visible && frameId===null) frameId=requestAnimationFrame(frame)
}
function frame(now){
  frameId=null
  if(!visible) return
  const dt=previous ? Math.min(50,Math.max(0,now-previous)) : 0
  previous=now
  paint.begin()
  if(!active) {
    if(retry) paint.failure(()=>switchTo(wanted))
    return
  }
  const moving=active.tick(dt)
  active.draw()
  if(!reported && paint.hits.length){
    reported=true
    ready()
    void game.load()
    const family=dy.loadFont?.('fonts/NotoSansSC-Subset.ttf')
    if(family){paint.font=JSON.stringify(family)+', sans-serif'; invalidate()}
  }
  if(moving) invalidate()
  else previous=0
}
async function switchTo(scene){
  const token=++version
  press=null
  wanted=scene
  active=null
  previous=0
  retry=false
  onLayout()
  try {
    await paint.load(['portrait','brass','vials','heads','icons','logo-cn'],'art')
    if(token!==version) return
    if(scene==='detail' && !detail){
      const mod=await import('./scenes/detail.js')
      if(token!==version) return
      await mod.prepareScene(paint)
      if(token!==version) return
      detail=mod.createDetail(app)
    }
    active=scene==='detail'?detail:feed
    paint.dirty()
    invalidate()
  } catch(error) {
    console.warn('酒馆资源加载失败',error)
    if(token===version){retry=true; invalidate()}
  }
}
let lastSample=-Infinity
function pointer(e){
  if(!visible) return
  const uv=pointerToCanvasUV(e,canvas)
  if(!uv || e.type==='pointercancel'){press=null;return}
  const point={x:uv.x*720,y:uv.y*viewport.bottom}
  const hit=isPointInteractive(point,regions) && paint.hits.find(b=>
    Math.abs(point.x-b.x)<=b.w/2 && Math.abs(point.y-b.y)<=b.h/2)
  const now=performance.now()
  if(e.type==='pointerdown'){
    if(press || !hit){press=null;return}
    press={...point,hit,time:now,id:e.pointerId}
    sound.mix()
    invalidate()
    return
  }
  const start=press
  if(!start) return
  if(start.id!==e.pointerId || Math.hypot(point.x-start.x,point.y-start.y)>18){press=null;return}
  if(e.type!=='pointerup') return
  press=null
  if(!hit || hit.key!==start.hit.key || (wanted==='feed' && now-start.time>550)) return
  if(wanted==='feed' && hit.key!=='entry'){
    if(now-lastSample<300) return
    lastSample=now
  }
  hit.tap()
  sound.mix()
  invalidate()
}
for(const type of ['pointerdown','pointermove','pointerup','pointercancel']) canvas.addEventListener(type,pointer)
const subscription=dy.watchSafeArea(next=>{snapshot=next;onLayout()})
function resize(){
  if(!subscription.supportsChanges) snapshot=dy.refreshSafeArea()
  onLayout()
}
window.addEventListener('resize',resize)
function lifecycle(state){
  visible=state.visible
  previous=0
  press=null
  sound.mix(visible)
  if(!visible){
    if(frameId!==null) cancelAnimationFrame(frameId)
    frameId=null
    game.flush()
    return
  }
  const scene=state.scene ?? 'feed'
  if(state.type==='init' || wanted!==scene || (!active&&!retry)) void switchTo(scene)
  else onLayout()
  if(state.type==='show' && reported) void game.load()
}
dy.onLifecycleChange(lifecycle)
window.addEventListener('pagehide',e=>{
  if(e.persisted) return
  subscription.unsubscribe()
  dy.offLifecycleChange(lifecycle)
  window.removeEventListener('resize',resize)
  sound.mix(false)
  game.flush()
})
