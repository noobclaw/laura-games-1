const gold='#ffda87', ivory='#fff0ca', mint='#91ffd1', ink='#321b14'
const cloths=[['胡桃木','#492419'],['孔雀绒','#00504e'],['月光蓝','#203986'],
  ['石榴红','#781531'],['紫水晶','#552475'],['翡翠缎','#145639'],
  ['赤铜纹','#984e1d'],['深海绸','#0b3648'],['黑曜石','#161323']]
const tau=Math.PI*2
function rectPath(x,y,w,h,r){
  r=Math.min(w/2,h/2,r)
  c.beginPath()
  c.moveTo(x+r,y);c.arcTo(x+w,y,x+w,y+h,r);c.arcTo(x+w,y+h,x,y+h,r)
  c.arcTo(x,y+h,x,y,r);c.arcTo(x,y,x+w,y,r);c.closePath()
}
function box(x,y,w,h,r,fill,line,weight=1){
  rectPath(x,y,w,h,r)
  if(fill){c.fillStyle=fill;c.fill()}
  if(line){c.lineWidth=weight;c.strokeStyle=line;c.stroke()}
}
function gradient(y,h,...colors){
  const g=c.createLinearGradient(0,y,0,y+h)
  colors.forEach((s,i)=>g.addColorStop(i/(colors.length-1),s))
  return g
}
function panel(x,y,w,h,r=14,base='#0b1921'){
  box(x,y,w,h,r,base,'#371b10',5)
  box(x,y,w,h,r,null,gradient(y,h,'#fff0ae','#af682b','#ffe599'),2)
  box(x+4,y+4,w-8,h-8,r-3,null,'#a27442')
}
function glow(x,y,r,color,amount=1){
  c.save()
  c.globalAlpha*=amount
  const g=c.createRadialGradient(x,y,0,x,y,r)
  g.addColorStop(0,color);g.addColorStop(1,'rgba(0,0,0,0)')
  c.fillStyle=g;c.fillRect(x-r,y-r,2*r,2*r)
  c.restore()
}
function label(s,x,y,size=16,color=ivory,max=340,align='center',bold=true){
  c.font=(bold?'bold ':'')+size+'px sans-serif'
  c.textBaseline='middle';c.textAlign=align
  c.fillStyle=color;c.fillText(String(s),x,y,max)
}
function lines(s,x,y,width,size=15,color=ivory,step=24){
  c.font='bold '+size+'px sans-serif'
  let row=''
  for(const ch of s){
    if(ch==='\n'||c.measureText(row+ch).width>width){
      label(row,x,y,size,color,width,'left');row='';y+=step
    }
    if(ch!=='\n')row+=ch
  }
  if(row)label(row,x,y,size,color,width,'left')
  return y+step
}
function image(id,x,y,w,h){c.drawImage(images[id],x,y,w,h)}
function icon(id,x,y,w,h=w){
  c.drawImage(images.icons,...atlas[id],x-w/2,y-h/2,w,h)
}
function hit(x,y,w,h,action,tag='',slide){
  hits.push({x,y,w,h,action,tag,slide})
}
function button(text,x,y,w,h,fn,kind='',tag=''){
  if(kind==='primary')icon('title0',x+w/2,y+h/2,w,h)
  else panel(x,y,w,h,Math.min(20,h/2),gradient(y,h,...(kind==='green'?['#146056','#062320']:['#293338','#100f1a'])))
  label(text,x+w/2,y+h/2+1,kind==='primary'?Math.min(26,h*.38):Math.min(17,h*.41),kind==='green'?mint:ivory,w-20)
  hit(x,y,w,h,fn,tag)
}
function round(id,x,y,fn,size=46){
  panel(x-size/2,y-size/2,size,size,size/2)
  icon(id,x,y,size*.59)
  hit(x-size/2,y-size/2,size,size,fn)
}
function backdrop(id){
  const im=images[id], k=Math.max(view.width/im.width,view.height/im.height)/view.scale
  const w=im.width*k,h=im.height*k
  image(id,195-w/2,(view.height/2-view.y)/view.scale-h/2,w,h)
}
function shade(color){
  c.fillStyle=color;c.fillRect(-view.x/view.scale,-view.y/view.scale,view.width/view.scale,view.height/view.scale)
}
function portrait(i,x,y,r,state){
  c.save()
  if(state==='low'&&!reduced())x+=1.7*Math.sin(time()*.047)
  glow(x,y,r*1.7,state==='smug'?'#fff897':'#f9a62c',state==='smug'?1:.54)
  panel(x-r,y-r,2*r,2*r,r)
  c.beginPath();c.arc(x,y,r-4,0,tau);c.clip()
  const d=r*(.97+.026*Math.sin(time()/520))
  image('boss'+i,x-d,y-d,2*d,2*d)
  if(state==='hit'){
    box(x-r,y-r,r*2,r*2,0,'rgba(255,98,106,.33)')
    c.beginPath();c.moveTo(x-r*.3,y-r);c.lineTo(x+7,y-9);c.lineTo(x-6,y+7);c.lineTo(x+10,y+r)
    c.strokeStyle='#fff8cb';c.lineWidth=2;c.stroke()
  }
  c.restore()
}
function burst(x,y,t,color){
  if(reduced())return
  c.save()
  c.globalAlpha=1-t
  c.strokeStyle=color;c.lineWidth=4*(1-t)
  c.beginPath();c.arc(x,y,20+t*130,0,tau);c.stroke()
  for(let i=0;i<48;i++){
    const a=i*2.4, d=(14+Math.sqrt(t)*(60+i%7*20))
    const dx=x+d*Math.cos(a),dy=y+d*Math.sin(a)+45*t*t
    box(dx,dy,3+i%4,3+i%4,3,i%2?color:'#fff5bb')
    if(i%4===0)icon('spark',dx,dy,12)
  }
  c.restore()
}
function paper(x,y,w,h){
  box(x,y,w,h,4,gradient(y,h,'#a15a29','#f5d493','#ffe6af','#eaba71','#975223'),'#422018',3)
  box(x+10,y+15,w-20,h-30,2,null,'#935628',2)
  for(const b of [y,y+h-12]){
    box(x-8,b,w+16,15,7,gradient(b,15,'#7d3e19','#ffe8a4','#925523','#431e15'),'#502119')
    for(const a of [x-12,x+w+3])box(a,b-3,10,21,3,'#c18a46','#592d1a',2)
  }
}
function vial(kind,x,y,w,mark){
  const index=kind==='HEX'?0:kind==='ELIXIR'?1:2
  const color=['#b444ff','#ffbb22','#81c5ff'][index]
  const im=images.vials, sw=im.width/3
  glow(x,y,w,color,.57)
  c.drawImage(im,index*sw,0,sw,im.height,x-w/2,y-w*.75,w,w*1.5)
  if(profile.icons||index===2){
    const r=w*.22
    box(x-r,y+w*.1-r,r*2,r*2,r,'#211324','#ffd784',1.6)
    if(index===2)label('？',x+1,y+w*.11,w*.33,gold)
    else icon(index?'elixir':'hex',x,y+w*.1,w*.32)
  }
  if(mark){
    box(x-13,y-w*.57-13,26,26,13,mark==='STAR'?'#074965':'#9e2609',gold,2)
    icon(mark==='STAR'?'crest0':'crest2',x,y-w*.57,20)
  }
}
