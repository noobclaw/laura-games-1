import { ITEMS, available } from '../core/game.js'
import { choose } from '../core/ai.js'
import { zh } from '../data.js'
import { gold, ivory, mint, violet } from '../paint.js'
import { cloths } from './catalog.js'
import { createPages } from './pages.js'

export function prepareScene(paint){
  return paint.load(['title','hall','victory','icon-1024'],'detail/assets')
}

const times={REVEAL_RACK:2300,SHUFFLING:550,RESOLVING:690,RIVAL_TURN:820}
export function createDetail({game,paint:d,sound}){
  let age=0, selected=-1, speech='', hint='', effect=null
  const pages=createPages({game,d,sound,act,reset})
  function reset(){
    age=0;selected=-1;speech='';hint='';effect=null
  }
  const duration=()=> (times[game.run.phase]||Infinity)*(game.p.motion?.48:1)
  function act(type,fields={}){
    const prev=game.run
    const events=game.act({type,...fields})
    if(!events){hint='现在无法使用';sound.cue('seal');return}
    selected=-1;age=0;hint=''
    if(['SHUFFLE','FORCE','DRINK'].includes(type)) sound.cue('glass')
    if(type==='PICK') speech=''
    const s=game.run
    for(const e of events){
      if(e.type==='ITEM'){
        sound.cue('item')
        const info=e.kind?zh[e.kind.toLowerCase()]:e.delta?(e.delta>0?'+':'')+e.delta:''
        effect={age:0,duration:560,side:e.side,color:mint,
          text:(e.side?'对手用了':'使用')+zh[e.id]+(info?' · '+info:'')}
      }
      if(e.type==='IMPACT'){
        sound.cue(e.kind.toLowerCase())
        const low=s.p[e.target].hp<=2&&prev.p[e.target].hp>2
        const cue=low?(e.target?'low':'taunt'):e.damage?(e.target?'hit':'smug'):prev.turn?'smug':'intro'
        speech=zh[cue+(s.act-1)]
        effect={age:0,duration:900,side:e.target,color:e.damage?violet:gold,
          text:(e.target?'对手':'你')+(e.damage?'失去 '+e.damage+' 颗宝石':e.block?'的护符挡住了紫焰':'喝到甘露')}
      }
      if(e.type==='SOUL_LOCK' && effect){effect.text+=' · 心火禁锢';effect.duration=1420}
      if(e.type==='EXTRA_TURN') effect.text+=' · 继续行动'
      if(e.type==='SKIP') effect.text+=' · 锁链生效'
      if(e.type==='FULL'&&!e.side) hint=zh.full
      if(e.type==='TUTORIAL_DONE') hint=zh.tutDone
    }
    if(!effect && result()) sound.cue(s.winner===1?'lose':'win')
  }
  function result(){return ['RELIC_PICK','STAKE','END'].includes(game.run.phase)}
  function tick(dt){
    if(pages.current) return pages.tick(dt)
    const s=game.run
    if(effect){
      effect.age+=dt
      if(effect.age>=effect.duration){
        effect=null
        if(s.practice&&!s.tutorial) pages.finishPractice()
        else if(result()) sound.cue(s.winner===1?'lose':'win')
      }
      return true
    }
    if(result() || s.phase==='PLAYER_TURN' || s.tutorial===1) return false
    age+=dt
    if(age>=duration()){
      if(s.phase==='RIVAL_TURN'){
        const a=choose(s)
        act(a.type,a)
      } else act({REVEAL_RACK:'SHUFFLE',SHUFFLING:'DEAL',RESOLVING:'IMPACT'}[s.phase])
    }
    return true
  }
  function health(side,x,y,w){
    const p=game.run.p[side]
    const marks=[p.ward?'盾'+p.ward:'',p.frozen?'冻':'',p.locked?'禁锢':'',p.weak?'易伤':''].filter(Boolean).join(' ')
    const info=marks?Math.min(w*.51,marks.length*29+10):0
    const size=Math.min(46,(w-info)/p.max)
    const start=x-(size*p.max+info)/2
    for(let i=0;i<p.max;i++){
      d.c.globalAlpha=i>=p.hp?.23:1
      d.icon(side?'heartGreen':'heart',start+size*(i+.5),y,size)
    }
    d.c.globalAlpha=1
    if(marks) d.text(marks,start+size*p.max+info/2,y,28,p.locked?'#ffa9ac':mint,info,2)
  }
  function items(side,y){
    const s=game.run,bag=s.p[side].bag,mine=!side
    if(!mine && !bag.length) return
    const count=mine?Math.max(4,bag.length):bag.length
    const rows=Math.ceil(count/4)
    const height=rows===1 && mine?130:90
    const glove=s.p[0].bag[selected]==='GLOVE'
    for(let j=0;j<rows;j++){
      const n=Math.min(4,count-4*j)
      const buttons=d.row(y+(j-(rows-1)/2)*98,height,Math.min(660,n*(mine?168:109)),n,8)
      buttons.forEach((b,i)=>{
        const index=i+4*j,id=bag[index],active=mine && selected===index
        const take=!mine && glove && id!=='GLOVE' && available(s,0,id)
        const {x,y,w,h}=b
        d.box(x,y,w-2,h-2,16,take?'#095442':active?'#634121':'#0d111b',active?gold:take?mint:'#b88047',active?5:3)
        if(!id){d.text('◇',x,y,36,'#96724d');return}
        const showName=mine && rows===1 && zh[id].length*36<=w-3
        d.icon('item'+ITEMS.indexOf(id),x,y-(showName?20:0),Math.min(78,w-8))
        if(showName) d.text(zh[id],x,y+38,36,ivory,w)
        if(effect || s.phase!=='PLAYER_TURN') return
        d.hit(b,(mine?'own':'foe')+index,()=>{
          if(mine){
            if(s.tutorial && (![2,4].includes(s.tutorial)||index!==0)){
              sound.cue('seal');hint='请先完成当前教学';return
            }
            selected=active?-1:index;hint='';sound.cue('click')
          } else if(take) act('USE',{slot:selected,take:index})
          else if(glove){hint='这件道具暂不可用';sound.cue('seal')}
          else pages.open('inspect',id)
        })
      })
    }
  }
  function cue(){
    const s=game.run
    if(effect) return effect.text
    if(s.phase==='SHUFFLING') return '正在洗牌…'
    if(s.phase==='RESOLVING') return '揭晓药性…'
    if(hint) return hint
    if(selected>=0) return zh[s.p[0].bag[selected]]
    if(s.tutorial) return ['','记住数量，点瓶阵洗牌','点验真镜，查看第一瓶','甘露安全，点自己干杯','点浓缩剂，让紫焰伤害翻倍','紫焰占两瓶，点强喂对手'][s.tutorial]
    if(s.phase==='RIVAL_TURN'){
      const a=choose(s)
      return '对手准备 · '+(a.type==='USE'?zh[s.p[1].bag[a.slot]]:zh[a.type.toLowerCase()])
    }
    return {REVEAL_RACK:'记住数量，点瓶阵洗牌',SHUFFLING:'正在洗牌…',RESOLVING:'揭晓药性…',
      PLAYER_TURN:'从最左瓶开始 · 道具不耗回合'}[s.phase]
  }
  function draw(){
    if(pages.current) return pages.draw()
    if(result() && !effect) return pages.result()
    const s=game.run, i=s.act-1
    const top=d.safe.top+10, bottom=d.safe.bottom-14, h=bottom-top
    const y=f=>top+h*f
    const reveal=s.phase==='REVEAL_RACK', can=s.phase==='PLAYER_TURN'&&!effect
    d.background('portrait',s.act,game.p.skin?cloths[game.p.skin][1]:'')
    // Short viewports reserve space for two rows of items on both sides.
    const compact=h<1200
    const headY=top+(compact?54:78)
    const w=d.band(headY,156,684)
    const face=Math.min(compact?104:146,w*.215)
    const faceX=360-w/2+face/2
    d.portrait(i,faceX,headY,face)
    const infoX=360+(face-94)/2,iw=w-face-106
    d.panel(infoX,headY,iw,compact?106:154,'#102327')
    d.text((iw<420?'':'第'+s.act+'幕 · ')+zh['b'+i],infoX,headY-(compact?22:46),36,gold,iw-16)
    if(!compact) d.text(speech||zh['intro'+i],infoX,headY,28,ivory,iw-14)
    health(1,infoX,headY+(compact?22:46),iw-16)
    const menuX=360+w/2-45
    d.panel(menuX,headY,88,88,'#0b1921',44)
    d.icon('settings',menuX,headY,56)
    d.hit({x:menuX,y:headY,w:88,h:88},'tavern',()=>pages.open('home'))
    const tall=s.p[1].bag.length>4
    const countsY=compact ? top+(tall?352:258) : Math.max(y(.276),top+(tall?399:312))
    items(1,(top+(compact?115:165)+countsY-45)/2)
    if(!s.p[1].bag.length){
      const noteY=(top+156+countsY-43)/2
      d.text(zh['rule'+i]+'  ·  第 '+s.round+' 盘',360,noteY,32,gold,d.band(noteY,46))
    }
    const n=s.q.filter(v=>v==='HEX').length
    const cw=d.band(countsY,78,510)
    d.panel(360,countsY,cw,76,'#161021',38)
    for(let j=0;j<2;j++){
      const x=360+(j?1:-1)*cw*.23
      d.icon(j?'elixir':'hex',x-64,countsY,42)
      d.text(j?(s.q.length-n)+' 甘露':n+' 紫焰'+(s.power===2?'×2':''),x+24,countsY,34,j?gold:violet,cw*.35)
    }
    const total=s.q.length+s.history.length
    for(let j=0;j<total;j++){
      const x=360+(j-(total-1)/2)*36
      d.box(x,countsY+61,23,23,12,'#15101a','#d29f5b')
      if(s.history[j]) d.icon(s.history[j].toLowerCase(),x,countsY+61,21)
    }
    const controlsY=bottom-(compact?52:68)
    const trayY=controlsY-(compact?(s.p[0].bag.length>4?154:125):186)
    const hpY=trayY-(s.p[0].bag.length>4?148:118)
    const cueY=hpY-99
    const free=cueY-countsY-123
    const width=Math.min(706,Math.max(230,free*1.84))
    const ry=countsY+79+free*.49
    const flight=s.phase==='RESOLVING'?Math.min(1,age/duration()):0
    const kinds=s.q.map((k,j)=>reveal || (!j && flight>.22)?k:s.p[0].known[j])
    d.rack(ry,width,kinds,{marks:s.marks,focus:reveal?game.preview:-1,
      mix:s.phase==='SHUFFLING'?age/duration():0,next:!reveal && !flight && s.phase!=='SHUFFLING',
      flight,targetX:s.target?faceX:360,targetY:s.target?headY:hpY})
    if(reveal&&!effect) d.hit(d.row(ry,Math.max(100,free*.9),width)[0],'shuffle',()=>act('SHUFFLE'))
    const id=s.p[0].bag[selected]
    const msgW=d.band(cueY,90,610)
    if(id){
      const [use]=d.row(cueY,94,634)
      const ok=available(s,0,id)
      const x=use.x+use.w/2-82
      d.panel(use.x-85,cueY,use.w-174,90,'#102327')
      d.text(zh[id]+' · '+zh['e'+ITEMS.indexOf(id)],use.x-85,cueY,28,ivory,use.w-200,2)
      d.button({...use,w:160,x},ok?id==='GLOVE'?'偷取':zh.use:'不可用',ok?()=>{
        if(id==='GLOVE') pages.open('steal',selected)
        else act('USE',{slot:selected})
      }:null,'green')
    } else {
      d.panel(360,cueY,msgW,86,effect?.color===violet?'#541d41':'#102327',24)
      d.text(cue(),360,cueY,31,effect?.color||gold,msgW-22,2)
    }
    const [bar]=d.row(hpY,88,640)
    const bx=360+bar.w/2-44
    d.icon('bell',bx,hpY,84)
    d.hit({x:bx,y:hpY,w:88,h:88},'bell',()=>{speech=zh['q'+i];if(compact) hint=speech;sound.cue('bell')})
    d.text('你',720-bx,hpY,36,gold,70)
    health(0,360,hpY,bar.w-178)
    items(0,trayY)
    const actions=d.row(controlsY,compact?104:136,540,2,12)
    if(reveal && s.tutorial===1){
      d.button(actions[0],zh.skipTut,()=>skip())
      d.button(actions[1],zh.mixNow,()=>act('SHUFFLE'),'primary')
    } else {
      actions.forEach((b,j)=>{
        const enabled=can && (!s.tutorial || s.tutorial===(j?5:3))
        d.c.globalAlpha=enabled?1:.65
        d.icon('gameplay'+j,b.x,b.y,b.w,b.h)
        if(b.w>=276) d.icon(j?'rival':'goblet',b.x-b.w*.33,b.y-4,54)
        const x=b.x+(b.w>=276?24:0)
        d.text(j?zh.force:zh.drink,x,b.y-19,38,ivory,b.w-54)
        d.text(j?'紫焰扣血':'甘露再行动',x,b.y+25,28,j?violet:mint,b.w-54)
        d.c.globalAlpha=1
        if(!can) return
        d.hit(b,j?'force':'drink',()=>{
          if(enabled) act(j?'FORCE':'DRINK')
          else if(can){hint='按教学使用第一件道具';sound.cue('seal')}
        })
      })
    }
    if(effect) d.burst(effect.side?faceX:360,effect.side?headY:hpY,effect.age/effect.duration,effect.color)
  }
  function skip(){
    sound.cue('click')
    if(game.run.practice) pages.finishPractice()
    else act('SKIP_TUTORIAL')
  }
  return {tick,draw}
}
