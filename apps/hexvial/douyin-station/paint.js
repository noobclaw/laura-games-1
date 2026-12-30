import { createLayerCache } from './layer-cache.js'
import { centeredBand, placeCenteredHitbox, drawFittedText } from './safe-layout.js'
import { atlas } from './data.js'

export const gold='#ffda87', ivory='#fff0ca', mint='#91ffd1', violet='#f7caff'
export function createPainter(canvas,game){
  const c=canvas.getContext('2d'), images={}, hits=[]
  const layer=createLayerCache()
  let regions, backdropKey=''
  function load(ids,folder){
    return Promise.all(ids.map(id=>images[id] || new Promise((resolve,reject)=>{
      const im=new Image()
      im.onload=()=>{images[id]=im;resolve(im)}
      im.onerror=()=>reject(new Error(id))
      im.src=folder+'/'+id+'.png'
    })))
  }
  function layout(r){
    regions=r
    const h=Math.min(2048,r.viewport.bottom); layer.resize(720,h,Math.min(2048/h,canvas.height/h))
  }
  function begin(){
    hits.length=0
    c.setTransform(canvas.width/720,0,0,canvas.height/regions.viewport.bottom,0,0)
  }
  function background(id,act=0,cloth=''){
    const key=id+act+cloth
    if(layer.dirty || key!==backdropKey){
      backdropKey=key
      const b=layer.ctx, im=images[id], w=layer.canvas.width,h=layer.canvas.height
      const k=Math.max(w/im.width,h/im.height)
      b.setTransform(1,0,0,1,0,0)
      b.drawImage(im,(w-im.width*k)/2,(h-im.height*k)/2,im.width*k,im.height*k)
      if(act || id==='victory' || id==='hall'){
        b.fillStyle=act?['#210a0629','#1c3a9c7d','#9b22056e','#5a128673'][act-1]:
          id==='victory'?'rgba(10,5,18,.47)':'rgba(9,4,17,.53)'
        b.fillRect(0,0,w,h)
      }
      if(cloth){
        const g=b.createLinearGradient(0,h*.51,0,h*.75)
        g.addColorStop(0,'rgba(0,0,0,0)');g.addColorStop(.52,cloth);g.addColorStop(1,'rgba(0,0,0,0)')
        b.fillStyle=g
        b.fillRect(0,h*.51,w,h*.24)
      }
      // Use the layer cache's dirty flag; scale its bitmap separately from the screen DPR.
      layer.render(c)
      begin()
    }
    c.drawImage(layer.canvas,0,0,720,regions.viewport.bottom)
  }
  function band(y,h,max=696){
    const area=centeredBand(y-h/2,y+h/2,regions,null,'feed',{gap:8})
    return Math.min(max,area.width-8)
  }
  function row(y,h=96,w=660,n=1,gap=10,bottomGap=0){
    const place=placeCenteredHitbox({width:w,height:h,preferredY:y,minHeight:88,
      hardMinWidth:n*88+(n-1)*gap,bottomGap},regions)
    const width=(place.width-(n-1)*gap)/n
    return Array.from({length:n},(_,i)=>({x:place.x+width/2+i*(width+gap),y:place.cy,w:width,h:place.height}))
  }
  function hit(b,key,tap){
    if(tap) hits.push({...b,key,tap})
  }
  function box(x,y,w,h,r,fill,line,weight=2){
    const l=x-w/2,t=y-h/2,u=x+w/2,b=y+h/2
    r=Math.min(r,w/2,h/2)
    c.beginPath()
    c.moveTo(l+r,t);c.arcTo(u,t,u,b,r);c.arcTo(u,b,l,b,r)
    c.arcTo(l,b,l,t,r);c.arcTo(l,t,u,t,r);c.closePath()
    if(fill){c.fillStyle=fill;c.fill()}
    if(line){c.lineWidth=weight;c.strokeStyle=line;c.stroke()}
  }
  function panel(x,y,w,h,base='#101722',r=22,line=gold){
    box(x,y,w,h,r,base,'#321a10',7)
    box(x,y,w,h,r,null,line,3)
    box(x,y,w-11,h-11,r-4,null,'#996434',2)
  }
  function text(str,x,y,size=30,color=ivory,w=620,lines=1){
    c.fillStyle=color
    return drawFittedText(c,str,x,y,w,lines*size*1.25,{
      fontSize:size,minFontSize:size>=36?36:28,fontFamily:api.font,fontWeight:'bold',maxLines:lines})
  }
  function icon(id,x,y,w,h=w){
    c.drawImage(images.icons,...atlas[id],x-w/2,y-h/2,w,h)
  }
  function logo(y,width){
    const w=Math.min(width,band(y,width*.345))
    c.drawImage(images['logo-cn'],360-w/2,y-w*.1722,w,w*.3444)
  }
  function button(b,label,tap,style='',key=label){
    const {x,y,w,h}=b
    if(style==='primary') icon('title0',x,y,w,h)
    else panel(x,y,w-4,h-5,style==='green'?'#0a5148':'#14222a',Math.min(h/2,28))
    text(label,x,y,style==='primary'?41:36,tap?ivory:'#bdac97',w-24)
    hit(b,key,tap)
  }
  function portrait(i,x,y,d){
    panel(x,y,d,d,'#24120c',d/2)
    c.drawImage(images.heads,i*320,0,320,320,x-d/2+7,y-d/2+7,d-14,d-14)
  }
  function vial(kind,x,y,w,mark){
    const i=kind==='HEX'?0:kind==='ELIXIR'?1:2
    const im=images.vials,sw=im.width/3
    c.drawImage(im,i*sw,0,sw,im.height,x-w/2,y-w*.75,w,w*1.5)
    if(game.p.icons || i===2){
      const d=Math.max(35,w*.43)
      box(x,y+w*.1,d,d,d/2,'#211324',gold,2)
      if(i===2) text('？',x+2,y+w*.1,Math.max(28,Math.round(w*.32)),gold,d)
      else icon(i?'elixir':'hex',x,y+w*.1,d*.74)
    }
    if(mark){
      box(x,y-w*.55,42,42,21,mark==='STAR'?'#074965':'#9e2609',gold)
      icon(mark==='STAR'?'crest0':'crest2',x,y-w*.55,32)
    }
  }
  function burst(x,y,t,color){
    if(game.p.motion || t<0 || t>=1) return
    c.save();c.globalAlpha=1-t
    c.strokeStyle=color;c.lineWidth=6*(1-t)
    c.beginPath();c.arc(x,y,28+t*142,0,Math.PI*2);c.stroke()
    for(let i=0;i<34;i++){
      const a=i*2.4,d=18+Math.sqrt(t)*(65+i%7*23)
      const dx=x+d*Math.cos(a),dy=y+d*Math.sin(a)+45*t*t
      if(i%4===0) icon('spark',dx,dy,22)
      else box(dx,dy,6+i%4,6+i%4,4,i%2?color:'#fff5bb')
    }
    c.restore()
  }
  function rack(y,width,kinds,opts={}){
    const w=Math.min(166,width*.32,(width-14)/Math.max(1,kinds.length))
    c.drawImage(images.brass,360-width/2,y-width*.20,width,width/2)
    for(let i=kinds.length-1;i>=0;i--){
      let x=360+w*(i-(kinds.length-1)/2),cy=y+width*.10-w*.62
      const focused=opts.focus===i
      if(focused){
        cy-=24
        box(x,cy+6,w,w*1.5,w*.5,'rgba(255,193,52,.2)',gold,4)
      }
      if(opts.mix && !game.p.motion){
        const a=opts.mix*Math.PI*2
        x=360+(x-360)*Math.cos(a);cy+=Math.sin(a+i)*42*Math.sin(a/2)
      }
      c.save()
      if(i===0 && opts.flight && !game.p.motion){
        const k=opts.flight
        c.translate(x+(opts.targetX-x)*k*k,cy+(opts.targetY-cy)*k*k-150*Math.sin(k*Math.PI))
        c.rotate(-1.25*k);c.scale(1+.38*Math.sin(k*Math.PI),1+.38*Math.sin(k*Math.PI))
        x=0;cy=0
      } else if(i===0 && opts.next) icon('crest0',x,cy-w*.75-15,36)
      vial(kinds[i],x,cy,w*.98,opts.marks?.[i])
      c.restore()
      if(focused) burst(x,cy,opts.pulse,gold)
    }
  }
  function failure(retry){
    c.fillStyle='#211322';c.fillRect(0,0,720,regions.viewport.bottom)
    button(row(780,110,420)[0],'重新点亮酒馆',retry)
  }
  const api={c,images,hits,load,layout,begin,background,dirty:layer.invalidate,band,row,hit,box,panel,
    text,icon,logo,button,portrait,vial,burst,rack,failure,font:'sans-serif',get safe(){return regions.safe}}
  return api
}
