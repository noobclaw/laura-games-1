function resize(){
  view=readViewport()
  canvas.width=Math.round(view.width*view.dpr)
  canvas.height=Math.round(view.height*view.dpr)
  social.gameClub(false)
}
function paint(){
  hits=[]
  const v=view,k=v.scale*v.dpr
  c.setTransform(k,0,0,k,v.x*v.dpr,v.y*v.dpr)
  c.save()
  if(fx&&fx.hit&&fx.hit.damage&&!reduced()){
    const t=fx.elapsed-fx.freeze
    if(t>0&&t<320)c.translate(Math.sin(t*.11)*6*(1-t/320),Math.cos(t*.13)*4*(1-t/320))
  }
  if(pact)contract()
  else if(!run)titleScene()
  else if(!fx&&['END','RELIC_PICK','STAKE'].includes(run.phase))result()
  else duel()
  c.restore()
  if(modal())drawPanel()
  if(clock<until){
    const y=modal()?118:run?377:535
    panel(41,y-21,308,42,19)
    label(toast,195,y,16,gold,287)
  }
  if(ripple&&clock-ripple.at<200){
    const t=(clock-ripple.at)/200,r=reduced()?9:9+t*17
    c.save();c.globalAlpha=1-t
    box(ripple.x-r,ripple.y-r,2*r,2*r,r,null,gold,2);c.restore()
  }
  social.gameClub(isHome(),view.box(333,252,37))
}
function locate(p){
  for(let i=hits.length-1;i>=0;i--){
    const b=hits[i]
    if(!b||p.x<b.x||p.y<b.y||p.x>b.x+b.w||p.y>b.y+b.h)continue
    return b
  }
}
function blocked(){return ads.busy||stamp>0||(!modal()&&fx)}
wx.onTouchStart(e=>{
  if(blocked()||touch||!e.touches.length)return
  const p=view.point(e.touches[0]),b=locate(p)
  touch={p,b,prev:p.y,id:e.touches[0].identifier}
  if(b&&b.slide)b.slide(p.x)
})
wx.onTouchMove(e=>{
  if(!touch||blocked())return
  const t=e.touches.find(t=>t.identifier===touch.id)
  if(!t)return
  const p=view.point(t),m=modal(),delta=touch.prev-p.y
  touch.prev=p.y
  if(Math.hypot(p.x-touch.p.x,p.y-touch.p.y)>7)touch.drag=true
  if(touch.b&&touch.b.slide)touch.b.slide(p.x)
  else if(m&&touch.p.y>277&&touch.p.y<720&&touch.b&&touch.b.tag!=='outside'){
    if(m.id==='rank')social.post({type:'scroll',delta})
    else m.scroll=clamp(m.scroll+delta,0,m.max)
  }
})
wx.onTouchEnd(e=>{
  if(!touch)return
  const t=e.changedTouches.find(t=>t.identifier===touch.id)
  if(!t)return
  const p=view.point(t),b=touch.b,drag=touch.drag||Math.hypot(p.x-touch.p.x,p.y-touch.p.y)>10
  touch=null
  if(blocked())return
  if(b&&b.slide){b.slide(p.x);save()}
  else if(drag)return
  ripple={x:p.x,y:p.y,at:clock}
  sound.play('click')
  if(b&&!b.slide&&p.x>=b.x&&p.x<=b.x+b.w&&p.y>=b.y&&p.y<=b.y+b.h)b.action()
  if(ready)paint()
})
if(wx.onTouchCancel)wx.onTouchCancel(()=>{touch=null})
let frameId=null, last=null, hidden=false, ready=false
function frame(now){
  frameId=null
  if(hidden||!ready)return
  if(!Number.isFinite(now))now=Date.now()
  const dt=last===null?0:clamp(now-last,0,100)
  last=now
  tick(dt)
  paint()
  frameId=requestAnimationFrame(frame)
}
wx.onHide(()=>{
  touch=null;hidden=true
  if(frameId!==null)cancelAnimationFrame(frameId)
  frameId=null;last=null
})
wx.onShow(()=>{
  hidden=false
  if(ready&&frameId===null)frameId=requestAnimationFrame(frame)
})
if(wx.onWindowResize)wx.onWindowResize(resize)
resize()
c.setTransform(view.dpr,0,0,view.dpr,0,0)
box(0,0,view.width,view.height,0,'#0e111b')
label('正在点亮酒馆…',view.width/2,view.height/2,17,gold)
const assets=['title','portrait','victory','hall','share-banner','boss0','boss1','boss2','boss3','brass','vials','icons','logo-cn']
let remaining=assets.length
for(const id of assets){
  const img=images[id]=wx.createImage()
  img.onload=()=>{
    if(--remaining)return
    ready=true
    paint()
    if(!hidden)frameId=requestAnimationFrame(frame)
    requestAnimationFrame(()=>ads.preload())
  }
  img.onerror=()=>{label('素材加载失败，请重新进入',view.width/2,view.height/2+40,16,gold)}
  img.src='art/'+id+(assets.indexOf(id)<5?'.jpg':'.png')
}
