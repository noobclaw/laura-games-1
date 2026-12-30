import { gold, mint, violet } from '../paint.js'
import { zh } from '../data.js'

const revealMs=780, clearMs=1000, defeatMs=1100

// Deal before the first tap. Neither the order nor the score belongs to the duel save.
function deal(poisons){
  const slots=Array.from({length:4},(_,i)=>({
    kind:i<poisons?'HEX':'ELIXIR', age:null
  }))
  for(let i=slots.length-1;i>0;i--){
    const j=Math.floor(Math.random()*(i+1))
    const swap=slots[i]
    slots[i]=slots[j]
    slots[j]=swap
  }
  return slots
}

export function createFeed({game,paint:d,sound,invalidate}){
  const c=d.c
  let slots=deal(2), hp=3, streak=0, best=0, last=null
  let entering=false, failed=false

  function cleared(){
    return !slots.some(b=>b.age===null && b.kind==='ELIXIR')
  }
  function taste(b){
    if(b.age!==null || !hp || cleared() || !slots.includes(b)) return
    last=b
    b.openedAt=performance.now()
    b.age=0
    if(b.kind==='HEX'){
      hp--
      streak=0
    } else {
      streak+=cleared()?2:1
      best=Math.max(best,streak)
    }
    sound.cue(b.kind.toLowerCase())
  }
  function tick(){
    if(!last) return false
    // The main loop caps dt and pauses Feed in detail. Catch up on return.
    const now=performance.now()
    for(const b of slots) if(b.age!==null) b.age=now-b.openedAt
    // Even with reduced effects the reveal and automatic redeal must finish.
    const delay=!hp?defeatMs:cleared()?clearMs:0
    if(delay && last.age>=delay){
      if(!hp) hp=3
      slots=deal(1+Math.floor(Math.random()*3))
      last=null
      return false
    }
    return last.age<(delay || revealMs)
  }
  async function enter(){
    if(entering) return
    entering=true
    failed=false
    sound.cue('glass')
    try { await dy.enterDetail() }
    catch(error){failed=true;console.warn('未能入场',error)}
    finally {entering=false;invalidate()}
  }

  function boss(y,room){
    const face=Math.min(140,room*.17)
    const w=d.band(y,face+10,550)
    const x=360+face/2+8, panelW=w-face-16
    d.portrait(0,360-w/2+face/2,y,face)
    d.panel(x,y,panelW,Math.min(116,face),'#102327')
    const offset=Math.min(24,face*.205)
    d.text(zh.b0,x,y-offset,face<96?28:35,gold,panelW-24)
    const size=Math.min(42,panelW*.13,face*.36)
    for(let i=0;i<3;i++){
      c.globalAlpha=i<hp?1:.19
      d.icon('heartGreen',x-panelW*.22+size*(i-1),y+offset,size)
    }
    c.globalAlpha=1
    d.text('连胜 ×'+streak,x+panelW*.21,y+offset,32,mint,panelW*.46)
  }
  function odds(y,h){
    const left=slots.filter(b=>b.age===null)
    const hex=left.filter(b=>b.kind==='HEX').length
    const rate=left.length?Math.round(100*hex/left.length):0
    const w=d.band(y,h+8,544)
    d.panel(360,y,w,h,!last?'#161021':last.kind==='HEX'?'#481640':'#103532',h/2)
    const label=last?'剩余':'本桌'
    const wide=w>=510
    d.text(label+' '+hex+(wide?' 紫毒':' 毒'),360-w*.302,y,31,violet,w*.34)
    d.text((left.length-hex)+(wide?' 金露':' 露'),360-w*.026,y,31,gold,w*.2)
    d.box(360+w*.09,y,2,h*.49,1,'#996434')
    const risk=(wide?'中招率 ':'中招 ')+rate+'%'
    d.text(left.length?risk:'已饮尽',360+w*.28,y,30,rate>=50?violet:mint,w*.35)
  }

  function spent(b,x,y,w){
    const hex=b.kind==='HEX', ink=hex?violet:mint
    c.globalAlpha=hex?.38:.2
    d.vial(b.kind,x,y,w)
    c.globalAlpha=1
    // Stroke the symbols directly so they also work with the subset font.
    c.save()
    c.translate(x,y+w*.1)
    c.scale(w/100,w/100)
    if(hex){
      c.strokeStyle='#dc8aff';c.lineWidth=3
      c.beginPath()
      c.moveTo(-34,-17);c.lineTo(-20,-11);c.lineTo(-25,-3);c.lineTo(29,5);c.lineTo(23,14);c.lineTo(35,21)
      c.stroke()
    }
    d.box(0,0,48,48,24,hex?'#49144d':'#073931',ink,3)
    c.strokeStyle=ink;c.lineWidth=6;c.lineCap='round';c.lineJoin='round'
    c.beginPath()
    if(hex){
      c.moveTo(-10,-10);c.lineTo(10,10);c.moveTo(10,-10);c.lineTo(-10,10)
    } else {
      c.moveTo(-12,0);c.lineTo(-4,9);c.lineTo(13,-10)
    }
    c.stroke()
    c.restore()
  }
  function flare(x,y,w,t,hex){
    if(game.p.motion || t>=1) return
    c.save()
    c.globalAlpha=1-t
    for(let j=0;j<16;j++){
      const a=j*2.4,r=w*(.22+Math.sqrt(t)*(.32+j%4*.067))
      const px=x+Math.cos(a)*r,py=y+Math.sin(a)*r-t*w*.33
      if(hex){
        const h=w*(.18+.16*t), drift=Math.sin(j+t*7)*w*.08
        c.beginPath()
        c.moveTo(px,py+4)
        c.quadraticCurveTo(px-w*.11,py-h*.38,px+drift,py-h)
        c.quadraticCurveTo(px+w*.09,py-h*.25,px,py+4)
        c.fillStyle=j%2?'#c655ff':violet
        c.fill()
      } else if(j%3===0) d.icon('spark',px,py,24)
      else d.box(px,py,6+j%4,8,4,j%2?gold:mint)
    }
    c.restore()
  }
  function rack(y,room){
    const width=Math.min(660,room*.6,d.band(y+room*.034,room*.38)-10)
    const taps=d.row(y,Math.max(88,width*.38),Math.max(352,width),4,0)
    const w=Math.min(width/4,taps[0].w)*.98
    const win=cleared(), active=hp && !win
    const shake=last?.kind==='HEX' && !game.p.motion && last.age<220
      ?Math.sin(last.age*.105)*5*(1-last.age/220):0
    c.save()
    c.translate(shake,0)
    c.drawImage(d.images.brass,360-width/2,y-width*.145,width,width/2)
    for(let i=0;i<4;i++){
      const b=slots[i],tap=taps[i],x=tap.x
      if(b.age===null){
        // All seals use the same atlas cell, regardless of the hidden liquid.
        d.vial(null,x,y,w)
        const rune=Math.max(35,w*.43)
        d.box(x,y+w*.1,rune+5,rune+5,rune,null,'rgba(255,195,80,.32)',6)
        d.icon('spark',x+rune*.4,y+w*.1-rune*.38,w*.21)
        if(active) d.hit(tap,'taste'+i,()=>taste(b))
      } else if(b.age<revealMs){
        const t=Math.min(1,b.age/480)
        const lift=game.p.motion?0:Math.sin(t*Math.PI)*w*.1
        d.vial(b.kind,x,y-lift,w)
        flare(x,y-lift,w,t,b.kind==='HEX')
      } else spent(b,x,y,w)
    }
    if(win && !game.p.motion){
      const t=last.age/clearMs
      c.globalAlpha=Math.sin(t*Math.PI)
      for(let i=0;i<14;i++){
        d.icon('spark',360+width*((i+.5)/14-.5)*.92,y+w*(.75-t*(1+i%4*.27)),17+i%3*7)
      }
    }
    c.restore()
  }
  function draw(){
    d.background('portrait',1)
    const entryH=d.safe.bottom-d.safe.top<840?96:128
    const entry=d.row(d.safe.bottom-36-entryH/2,entryH,550,1,0,36)[0]
    const top=d.safe.top+8,room=entry.y-entry.h/2-top
    const y=f=>top+room*f
    d.logo(y(.11),Math.min(650,room*.61))
    boss(y(.302),room)
    odds(y(.455),Math.min(76,room*.083))
    rack(y(.655),room)
    const hex=last?.kind==='HEX', win=cleared()
    const line=!hp?'毒发倒地！1 秒重开新桌':win?'清桌大胜！连胜 +2':
      hex?'紫焰灼心！-1 宝石':last?'金色甘露！连胜 +1':'点一瓶开喝！最高 ×'+best
    const h=Math.min(78,room*.092),tw=d.band(y(.927),h+8,510)
    d.panel(360,y(.927),tw,h,hex?'#541753':win?'#693507':last?'#0a5148':'#161021',h/2)
    d.text(line,360,y(.927),33,hex?violet:win||!last?gold:mint,tw-26)
    const title=failed?'再次入场':entering?'酒馆开门中':game.run.phase==='REVEAL_RACK'?'踏入酒馆 · 立即对决':'回到酒馆 · 继续对决'
    d.button(entry,entry.w<390?'立即对决':title,enter,'primary','entry')
    if(entry.w>482) for(const sign of [-1,1]) d.icon('crest0',entry.x+sign*(entry.w/2-54),entry.y,32)
  }
  return {draw,tick}
}
