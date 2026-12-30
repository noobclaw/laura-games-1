import { ITEMS, RELICS, available } from '../core/game.js'
import { day } from '../session.js'
import { zh } from '../data.js'
import { gold, ivory, mint } from '../paint.js'
import { cloths, relicDetails } from './catalog.js'

const emblems=['relic0','relic1','relic2','goblet','item2','item4','heart','item3','item8','item1','relics','item7',
  'item5','daily','item2','item9','item3','lucky','item3','item4','endless','item8','item6','relics']
const titles={daily:'每日挑战',settings:'酒馆设置',check:'七日签到',cloth:'桌布',relics:'遗物图鉴',
  help:'玩法说明',rule:'本幕规则',inspect:'对手道具',steal:'妙手套',contract:zh.pact,replace:'开启挑战'}
export function createPages({game,d,sound,act,reset}){
  let page='',arg=null,pick=0,index=0,feedback='',stamp=0,seal=0
  const y=f=>d.safe.top+14+(d.safe.bottom-d.safe.top-28)*f
  function open(name,value){
    page=name;arg=value;index=0;feedback='';seal=game.p.seal
    sound.cue('click')
  }
  function finishPractice(){
    game.leavePractice()
    reset()
    open('home')
    feedback=zh.practiceDone
  }
  function launch(mode){
    reset();pick=0
    game.launch(mode)
    open('')
  }
  function request(mode){
    if(game.p.run && game.p.run.phase!=='END') open('replace',mode)
    else launch(mode)
  }
  function line(str,f,size=32,color=ivory,lines=1){
    const h=size*1.23*lines+28
    const w=d.band(y(f),h,638)
    d.panel(360,y(f),w,h,'#121822',22)
    d.text(str,360,y(f),size,color,w-34,lines)
  }
  function primary(label,f,fn){
    d.button(d.row(y(f),112,508)[0],label,fn,'primary')
  }
  function pair(f,labels,actions){
    d.row(y(f),96,f>.9?540:628,2,16).forEach((b,i)=>d.button(b,labels[i],actions[i]))
  }
  function nextPage(total){
    pair(.79,['上一页','下一页'],[-1,1].map(step=>()=>{
      index=(index+step+total)%total;sound.cue('click')
    }))
  }
  function card(id,f,selected,onPick){
    const i=RELICS.indexOf(id)
    const height=Math.max(112,Math.min(146,(y(1)-y(0))*.138-9))
    const b=d.row(y(f),height,654)[0]
    d.icon(selected?'victory1':'victory0',360,b.y,b.w,b.h)
    d.icon(emblems[i],360-b.w/2+70,b.y,86)
    d.text(zh[id],406,b.y-32,36,gold,b.w-144)
    d.text(relicDetails[i],406,b.y+25,28,ivory,b.w-156,2)
    d.hit(b,'relic'+id,onPick)
  }
  function home(){
    const p=game.p,s=game.run,got=p.day>=day()
    d.background('title')
    d.logo(y(.107),654)
    line(feedback || ('金币 '+p.gold+'   ·   最高连胜 '+p.best+'   ·   第 '+(p.maxAct||1)+' 幕'),.255,30,gold)
    primary(s.phase==='END'?'查看战绩':zh.resume,.39,()=>open(''))
    const rows=[
      [zh.daily,zh.endless,()=>open('daily'),()=>request('endless')],
      [got?'已签到':'签到领金币',zh.skin,()=>open('check'),()=>open('cloth')],
      ['遗物图鉴',zh.settings,()=>open('relics'),()=>open('settings')],
      [zh.tutorial,zh['rule'+(s.act-1)],()=>open('help'),()=>open('rule')],
      ['新对局','酒馆契约',()=>request('story'),()=>open('contract')]
    ]
    rows.forEach(([a,b,fa,fb],i)=>pair(.51+i*.11,[a,b],[fa,fb]))
    if(!got) d.box(321,y(.62)-31,20,20,10,'#cd322c',gold)
  }
  function draw(){
    if(page==='home') return home()
    const p=game.p,s=game.run,i=s.act-1
    d.background('hall')
    line(titles[page],.066,44,gold)
    const back=()=>open(['inspect','steal'].includes(page)?'':'home')
    d.button(d.row(y(.945),96,394)[0],['inspect','steal'].includes(page)?'继续对局':zh.home,back)
    switch(page){
      case 'settings':
        for(const [j,key] of ['music','sfx'].entries()){
          const off=key+'Off'
          const boxes=d.row(y(.2+j*.125),94,632,3,12)
          const adjust=delta=>()=>{
            game.set(key,Math.max(0,Math.min(100,p[key]+delta)))
            sound.mix();sound.cue('click')
          }
          d.button(boxes[0],'－',adjust(-10))
          d.button(boxes[1],zh[key]+(p[off]?'关':p[key]),()=>{
            game.set(off,!p[off]);sound.mix();sound.cue('click')
          },p[off]?'':'green')
          d.button(boxes[2],'＋',adjust(10))
        }
        for(const [j,key] of ['icons','motion'].entries()){
          d.button(d.row(y(.45+j*.125),94,556)[0],zh[key]+' · '+(p[key]?'开':'关'),()=>{
            game.set(key,!p[key]);sound.cue('click')
          },p[key]?'green':'')
        }
        line('通关解锁下一进阶，最高十级',.70,29)
        d.button(d.row(y(.808),94,488)[0],'进阶 '+p.level+' / '+p.unlocked+' · 切换',()=>{
          game.set('level',(p.level+1)%(p.unlocked+1));sound.cue('click')
        })
        break
      case 'contract':
        line(zh.oath,.235,31,ivory,3)
        line(zh.chooseSeal,.39,30,gold)
        d.row(y(.527),142,652,4).forEach((b,j)=>{
          d.panel(b.x,b.y,b.w,b.h,seal===j?'#075145':'#44221a')
          d.icon('crest'+j,b.x,b.y-24,66)
          d.text(zh['seal'+j],b.x,b.y+36,36,ivory,b.w-8)
          d.hit(b,'seal'+j,()=>{seal=j;sound.cue('click')})
        })
        d.box(360,y(.689),130,130,65,'#8d1b13',gold,5)
        d.icon('crest'+seal,360,y(.689),88)
        primary(p.signed?'重签契约':zh.sealPact,.824,()=>{
          game.set('seal',seal);game.set('signed',true);stamp=600;sound.cue('seal')
        })
        if(stamp) d.burst(360,y(.689),1-stamp/600,gold)
        break
      case 'daily':
        d.icon('daily',360,y(.232),146)
        line(day()+'  ·  连胜 '+p.streak+' 天',.382,36,gold)
        line('同日同题，四幕全胜计入连胜',.502,30)
        primary(p.daily===day()?'再次挑战':'开始挑战',.67,()=>request('daily'))
        d.button(d.row(y(.815),94,418)[0],'七日签到',()=>open('check'))
        break
      case 'replace':
        d.icon('rival',360,y(.25),184)
        line(zh.replace,.43,32,gold,2)
        primary('确认开始',.61,()=>launch(arg))
        d.button(d.row(y(.77),94,424)[0],'保留原局',()=>open(''))
        break
      case 'check':{
        const got=p.day>=day(),n=(p.checks-(got?1:0))%7
        line('金币余额  '+p.gold,.202,36,gold)
        for(let j=0;j<7;j++){
          const b=d.row(y(j<4?.357:.535),166,Math.min(632,j<4?632:472),j<4?4:3)[j%4]
          const done=j<n||got&&j===n
          d.panel(b.x,b.y,b.w,b.h,j===n?'#075145':'#271b25')
          d.text('第'+(j+1)+'天',b.x,b.y-48,28,ivory,b.w)
          d.icon('daily',b.x,b.y,50)
          d.text((done?'已领':'+')+5*(j+1),b.x,b.y+49,28,done?mint:gold,b.w)
        }
        line('北京时间零点更新 · 七天循环',.685,28)
        primary(got?'今日已领取':'领取金币',.814,got?null:()=>{game.claim();sound.cue('elixir')})
        break
      }
      case 'cloth':
        line(feedback||('每款 50 金币 · 余额 '+p.gold),.205,31,gold)
        for(let j=0;j<3;j++){
          d.row(y(.37+j*.172),166,646,3,14).forEach((b,k)=>{
            const id=3*j+k
            d.panel(b.x,b.y,b.w,b.h,cloths[id][1],22,id===p.skin?mint:gold)
            d.text(cloths[id][0],b.x,b.y-28,36,ivory,b.w-8)
            d.text(id===p.skin?'已铺上':p.skins.includes(id)?'换上':'50 金币',b.x,b.y+32,28,gold,b.w-8)
            d.hit(b,'cloth'+id,()=>{
              const ok=game.equip(id)
              feedback=ok?'已铺上'+cloths[id][0]+' · 余额 '+p.gold:'还差 '+(50-p.gold)+' 金币'
              sound.cue(ok?'item':'seal')
            })
          })
        }
        break
      case 'relics':
        line('收藏 '+p.seen.length+'/24   ·   第 '+(index+1)+'/8 页',.19,30,gold)
        RELICS.slice(index*3,index*3+3).forEach((id,j)=>card(id,.339+j*.15,p.seen.includes(id)))
        nextPage(8)
        break
      case 'help':
        for(const [j,key] of ['hex','elixir'].entries()){
          d.vial(key.toUpperCase(),360,y(.213+j*.229),94)
          line(zh[key]+' · '+zh[key+'Rule'],.317+j*.229,28,gold)
        }
        line(zh.rules+zh.freeItems,.68,28,ivory,3)
        primary('手把手教学',.82,()=>launch('practice'))
        break
      case 'rule':
        d.portrait(i,360,y(.24),200)
        line(zh['b'+i]+' · '+zh['p'+i],.405,34,gold)
        line(zh['law'+i].replace('🔥','焰印').replace('✦','星印')+'。'+[
          '双方按普通规则对决。','对手每盘额外获得一张星象卷轴。','对手濒危时紫焰伤害再加一。','对手开局带护符，濒危时获得浓缩剂。每三回合双方获得道具。'
        ][i],.572,28,ivory,5)
        line('第三幕起及无尽模式，剩两颗宝石时心火禁锢，无法回血。',.775,29,gold,3)
        break
      case 'inspect':
        d.icon('item'+ITEMS.indexOf(arg),360,y(.32),198)
        line(zh[arg],.505,42,gold)
        line(zh['e'+ITEMS.indexOf(arg)],.66,32,ivory,2)
        break
      case 'steal':
        line('选择对手的一件道具，立即使用',.194,30)
        s.p[1].bag.forEach((id,j)=>{
          const b=d.row(y(.337+Math.floor(j/2)*.15),140,618,2)[j%2]
          const ok=id!=='GLOVE'&&available(s,0,id)
          d.panel(b.x,b.y,b.w,b.h,ok?'#125545':'#281a26')
          d.icon('item'+ITEMS.indexOf(id),b.x,b.y-22,70)
          d.text(ok?zh[id]:'不可用',b.x,b.y+37,36,ivory,b.w-12)
          if(ok) d.hit(b,'take'+j,()=>{page='';act('USE',{slot:arg,take:j})})
        })
        break
    }
  }
  function result(){
    const s=game.run,p=game.p,i=s.act-1,won=s.winner===0
    d.background('victory')
    const finale=won&&s.mode!=='endless'&&s.phase==='END'
    const title=finale?zh.grand:s.phase==='STAKE'?'本盘结束':won?zh.win:zh.lose
    line('第 '+s.act+' 幕 · '+title,.072,44,gold)
    line(s.turns+' 回合   ·   '+s.wins+' 连胜   ·   '+s.gold+' 金币',.18,30)
    if(!s.p[1].hp) line(zh['defeat'+i],.296,28,gold,2)
    if(s.phase==='RELIC_PICK'){
      line(s.offers.length?zh.select:'遗物已集齐',.404,36)
      s.offers.forEach((id,j)=>card(id,.526+j*.138,pick===j,()=>{pick=j;sound.cue('click')}))
      primary(zh.claim,.938,()=>{act('PICK',{id:s.offers[pick]});pick=0;sound.cue('item')})
    } else if(s.phase==='STAKE'){
      line('暂存 '+s.stake+' 金币',.455,40,gold)
      line('继续挑战，落败将失去暂存金币',.57,30)
      primary(zh.stake,.724,()=>{sound.cue('glass');act('STAKE')})
      d.button(d.row(y(.876),96,430)[0],zh.cash,()=>act('CASH'))
    } else {
      if(finale){
        for(let j=0;j<4;j++) d.portrait(j,360+(j-1.5)*120,y(.426),106)
        line(zh.epilogue,.56,29,ivory,3)
        line(s.level===10?zh.secret:zh.unlockedTier.replace('#',s.level+1),.70,36,mint)
      } else {
        d.portrait(i,360,y(.424),194)
        line('最高连胜 '+p.best+'  ·  余额 '+p.gold,.62,36,gold)
      }
      primary('再来一局',.818,()=>launch(s.mode))
      d.button(d.row(y(.944),92,382)[0],zh.home,()=>open('home'))
    }
  }
  return {get current(){return page},open,draw,result,finishPractice,tick(dt){
    if(stamp>0){
      stamp-=dt
      if(stamp<=0) open('home')
      return true
    }
    return false
  }}
}
