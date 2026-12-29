function titleScene(){
  backdrop('title')
  const t=time()
  for(const x of [30,350,178])glow(x,510,97,'#ff982b',.29+.09*Math.sin(t/300+x))
  for(let i=0;i<36;i++){
    const x=(i*79)%390+Math.sin(i+t/920)*9,y=821-(i*41+t*.019)%752
    glow(x,y,6,'#ffd06e',.56);box(x,y,1.8,1.8,1,'#ffe49a')
  }
  image('logo-cn',14,119,362,125)
  round('tutorial',38,121,()=>openPanel('help'))
  round('settings',352,121,()=>openPanel('settings'))
  button(profile.day<day()?'每日签到':'已签到',20,573,108,42,()=>openPanel('check'))
  if(profile.day<day())box(111,571,14,14,7,'#e12c28',gold)
  if(profile.unlocked)button(zh.level+'  '+profile.level+'  ›',260,573,110,42,()=>{
    profile.level=(profile.level+1)%(profile.unlocked+1);save()
  })
  glow(195,667,177,'#ffbe3b',.25)
  button(profile.run?zh.resume:zh.play,52,631,286,72,()=>profile.run?enter(profile.run):launch('story'),'primary')
  for(const x of [114,276])icon('crest0',x,666,19)
  panel(15,720,360,82,14,gradient(720,82,'#192d30','#0a1017'))
  ;['daily','relics','endless','rival'].forEach((key,i)=>{
    const x=60+90*i
    if(i)box(x-45,734,1,54,0,'#906d3e')
    icon(key,x,748,36)
    label(i===3?'好友排行':zh[key],x,782,15,gold)
    hit(x-44,723,88,76,()=>i===2?launch('endless'):openPanel(['daily','relics','','rank'][i]))
  })
}
function contract(){
  backdrop('hall');shade('rgba(9,4,17,.53)')
  button(zh.skipPact+' ›',280,101,91,43,()=>enter(pact))
  paper(29,184,332,512)
  icon('crest1',195,234,55)
  label(zh.pact,195,285,30,ink)
  lines(zh.oath,65,334,244,17,ink,27)
  label('─  '+zh.chooseSeal+'  ─',195,408,16,'#673214')
  for(let i=0;i<4;i++){
    const x=87+i*72
    panel(x-32,435,64,94,10,i===seal?'#0c5651':'#492721')
    if(i===seal)glow(x,469,53,'#ffc83a',.5)
    icon('crest'+i,x,468,42)
    label(zh['seal'+i],x,507,14)
    hit(x-32,435,64,94,()=>{seal=i})
  }
  const y=588+(stamp?Math.sin(stamp/580*Math.PI)*6:0)
  for(let i=0;i<16;i++){
    const a=i*tau/16
    box(182+31*Math.cos(a),y-13+31*Math.sin(a),26,26,13,'#87211a','#650f08')
  }
  box(155,y-40,80,80,40,gradient(y-40,80,'#ff6952','#a01312','#5f0b0b'),'#6b1214',2)
  box(162,y-33,66,66,33,null,'#ff8867',2)
  icon('crest'+seal,195,y,46)
  c.save();c.translate(248,y+33);c.scale(.84,.84)
  c.beginPath();c.moveTo(2,0);c.quadraticCurveTo(13,-78,80,-107)
  for(const pair of [[71,-75],[54,-65],[68,-68],[39,-37],[45,-34],[2,0]])c.lineTo(...pair)
  c.fillStyle='#145163';c.fill();c.strokeStyle='#ad7d32';c.stroke()
  c.beginPath();c.moveTo(0,0);c.quadraticCurveTo(23,-52,71,-96);c.strokeStyle='#ffe9a9';c.stroke();c.restore()
  label(zh.sealPact,195,653,19,'#81170e')
  hit(104,539,182,131,()=>{
    profile.signed=true;profile.seal=seal;save()
    stamp=580;sound.play('seal')
  })
  if(stamp)burst(195,y,1-stamp/580,'#ffae32')
}
function health(p,x,y,rival){
  const w=Math.min(28,176/p.max)
  for(let i=0;i<p.max;i++){
    c.save()
    if(i>=p.hp)c.globalAlpha=.22
    icon(rival?'heartGreen':'heart',x+w*(i+.5),y,w)
    c.restore()
  }
  const marks=(p.ward?'护符×'+p.ward+' ':'')+(p.frozen?'冰冻 ':'')+(p.locked?'禁锢 ':'')+(p.weak?'易伤':'')
  if(marks)label(marks,x+w*p.max+5,y,13,p.locked?'#ff938f':mint,rival?345-x-w*p.max:310-x-w*p.max,'left')
}
function items(side){
  const using=fx&&fx.item&&fx.side===side
  const bag=(using?fx.old:run).p[side].bag
  const mine=!side, n=Math.max(mine?4:1,bag.length)
  if(!mine&&!bag.length)return
  const w=Math.min(mine?86:44,344/n),h=mine?76:38
  const left=195-w*n/2,y=mine?610:237,pad=mine?5:3
  const stealing=run.p[0].bag[selected]==='GLOVE'
  panel(left-6,y-pad,n*w+12,h+2*pad,12,'#281810')
  for(let i=0;i<n;i++){
    const x=left+i*w, id=bag[i]
    const canSteal=!mine&&stealing&&id&&id!=='GLOVE'&&available(run,0,id)
    const active=mine&&selected===i||using&&i===fx.pos
    box(x+2,y,w-4,h,8,canSteal?'#086243':active?'#614123':'#0d111b',canSteal?mint:active?gold:'#9e6d37',active||canSteal?2.5:1)
    if(!id){label('◇',x+w/2,y+h/2,23,'#775538');continue}
    if(active)glow(x+w/2,y+h/2,w,'#ffc751',.48+.16*Math.cos(time()/70))
    icon('item'+ITEMS.indexOf(id),x+w/2,y+(mine?28:h/2),Math.min(w-5,mine?51:37))
    if(mine)label(zh[id],x+w/2,y+62,14,ivory,w-6)
    const tag=mine?'item'+i:'foe'+i
    hit(x,mine?y:y-pad,w,mine?h:h+2*pad,()=>{
      if(mine){
        if(run.phase!=='PLAYER_TURN')return notice('请稍候')
        selected=selected===i?-1:i
      } else if(canSteal)act('USE',{slot:selected,take:i})
      else if(stealing)notice('这件道具暂不可用')
      else openPanel('inspect',{item:id})
    },tag)
  }
}
function rackScene(){
  const s=run, len=s.q.length, n=s.q.filter(k=>k==='HEX').length
  panel(65,285,260,42,21,'#161021')
  icon('hex',99,306,24)
  label(n+' 紫焰',144,307,18,'#f7ceff')
  icon('elixir',208,306,24)
  label(len-n+' 甘露',255,307,18,gold)
  if(s.power===2){box(304,278,49,31,13,'#a62d24',gold,2);label('×2',329,294,20)}
  const total=len+s.history.length
  for(let i=0;i<total;i++){
    const x=195+(i-(total-1)/2)*20
    box(x-6,335,12,12,6,'#15101a','#d29f5b')
    if(s.history[i])icon(s.history[i].toLowerCase(),x,341,11)
  }
  if(profile.skin){
    const col=cloths[profile.skin][1]
    box(1,445,388,157,16,gradient(445,157,'rgba(0,0,0,0)',col,'rgba(0,0,0,0)'))
    for(let i=0;i<12;i++)label('◇',16+i*33,523,18,'#b49160')
  }
  image('brass',3,355,384,192)
  const width=Math.min(94,370/Math.max(1,len))
  for(let i=len-1;i>=0;i--){
    let x=195+width*(i-(len-1)/2),y=490-width*.62
    const reveal=s.phase==='REVEAL_RACK'
    const flight=i===0&&s.phase==='RESOLVING'
    const k=flight?Math.min(1,age/span()):0
    if(s.phase==='SHUFFLING'&&!reduced()){
      const a=age/span()*Math.PI*2
      x=195+(x-195)*Math.cos(a);y+=Math.sin(a+i)*23*Math.sin(a/2)
    }
    if(i===0&&!reveal&&!flight&&s.phase!=='SHUFFLING'){
      label('◆',x,y-width*.75-11,19,gold)
    }
    c.save()
    if(flight&&!reduced()){
      const ease=k*k
      x+=(s.target?81-x:164-x)*ease;y+=(s.target?164-y:563-y)*ease-100*Math.sin(k*Math.PI)
      c.translate(x,y);c.rotate(-1.25*k);c.scale(1+.38*Math.sin(k*Math.PI),1+.38*Math.sin(k*Math.PI))
      x=0;y=0
    }
    vial(reveal||k>.22?s.q[i]:s.p[0].known[i],x,y,width*.98,s.marks[i])
    c.restore()
  }
  if(s.phase==='REVEAL_RACK')hit(12,350,366,184,()=>act('SHUFFLE'),'mix')
}
function duel(){
  const s=run,i=s.act-1,b=s.p[1],p=s.p[0]
  backdrop('portrait')
  shade(['rgba(33,10,6,.16)','rgba(28,58,156,.49)','rgba(155,34,5,.43)','rgba(90,18,134,.45)'][i])
  if(p.locked){
    const g=c.createRadialGradient(195,427,120,195,427,435)
    g.addColorStop(0,'rgba(126,0,0,0)');g.addColorStop(1,'rgba(236,0,16,'+(.55+.19*Math.sin(time()/190))+')')
    shade(g)
  }
  const hurt=fx&&fx.hit&&fx.hit.target&&fx.hit.damage
  portrait(i,68,149,46,hurt?'hit':fx&&fx.smug?'smug':b.hp<=2?'low':'')
  label('第 '+s.act+' 幕 · '+zh['b'+i],130,111,17,gold,178,'left')
  panel(125,126,192,33,11,'#102327')
  label(speech||zh['intro'+i],221,142,14,ivory,179)
  health(b,126,177,true)
  box(26,204,84,20,10,'rgba(17,12,21,.88)',gradient(204,20,'#ffe8a5','#b67b38','#efc675'),1.3)
  label(zh['p'+i],68,214,12,gold,64)
  round('settings',352,121,()=>openPanel('settings'),44)
  button(zh['rule'+i],289,195,90,33,()=>openPanel('rule'))
  items(1)
  rackScene()
  label('你',34,569,18,gold)
  health(p,53,568,false)
  icon('bell',346,562,61)
  hit(315,531,61,61,()=>{speech=zh['q'+i];sound.play('bell')})
  items(0)
  ;['drink','force'].forEach((key,j)=>{
    const x=103+j*184
    icon('gameplay'+j,x,760,177,85)
    icon(j?'rival':'goblet',x-54,757,36)
    label(zh[key],x+17,750,21,ivory,108)
    label(j?'紫焰 → 扣血':'甘露 → +1 回合',x+17,777,14,j?'#f7caff':mint,117)
    hit(x-88,718,176,84,()=>s.phase==='PLAYER_TURN'?act(key.toUpperCase()):notice('请稍候'),key)
  })
  const id=p.bag[selected]
  if(id){
    panel(15,481,360,57,11)
    label(zh[id]+'  ·  '+zh['e'+ITEMS.indexOf(id)],31,510,15,ivory,223,'left')
    const ok=available(s,0,id)
    button(ok?id==='GLOVE'?'选择偷取':zh.use:'不可用',261,488,104,43,()=>{
      if(!ok)return notice('当前条件不满足')
      if(id==='GLOVE')openPanel('steal')
      else act('USE',{slot:selected})
    },ok?'green':'','use')
  } else if(!fx&&!s.tutorial&&['RIVAL_TURN','REVEAL_RACK','SHUFFLING'].includes(s.phase)){
    const plan=s.phase==='RIVAL_TURN'?choose(s):null
    const action=plan&&(plan.type==='USE'?zh[b.bag[plan.slot]]:zh[plan.type.toLowerCase()])
    panel(77,489,236,40,18)
    label(plan?'对手准备 · '+action:s.phase==='SHUFFLING'?'正在洗牌…':'记住数量 · 点瓶阵洗牌',195,510,16,gold)
  }
  if(fx)impactFX()
  else if(s.tutorial&&['PLAYER_TURN','REVEAL_RACK'].includes(s.phase))coach(s.tutorial)
}
function impactFX(){
  const t=Math.max(0,fx.elapsed-(fx.freeze||0))/(fx.duration-(fx.freeze||0))
  if(fx.item){
    panel(77,480,236,45,20)
    label(fx.text,195,503,18,mint)
    burst(195,503,t,mint)
    return
  }
  const e=fx.hit,color=e.damage?'#e698ff':gold
  burst(e.target?69:144,e.target?157:570,t,color)
  const text=fx.lock&&t>.47?'心火禁锢！':e.damage?(e.damage>=2?'⚡ ':'')+'−'+e.damage+' ♥'+(e.block?' · 护符':''):
    e.block?'◈ 护符！':fx.extra?'✦ 再来一回合！':fx.skip?'寒冰锁链！':'甘露 · 安全'
  c.save()
  c.translate(195,e.target?290:480)
  if(!reduced()){
    c.rotate(-.13)
    const k=1+.36*Math.max(0,1-t*6)
    c.scale(k,k)
  }
  const w=text.length<=6?179:266
  box(-w/2,-34,w,68,9,e.damage?'#550f29':'#123329',color,4)
  box(4-w/2,-29,w-8,58,5,null,color)
  label(text,0,0,34,ivory,w-18)
  c.restore()
}
function coach(step){
  const tag=step===1?'mixNow':step===3?'drink':step===5?'force':selected===0?'use':'item0'
  if(step===1)button(zh.mixNow,80,620,230,60,()=>act('SHUFFLE'),'primary',tag)
  const focus=hits.find(b=>b.tag===tag)
  if(!focus)throw Error('教学目标缺失')
  hits=[focus]
  const {x,y,w,h}=focus
  const top=step===1?275:y-7,bottom=y+h+7
  c.fillStyle='rgba(5,4,16,.74)'
  c.fillRect(-500,-500,1400,top+500);c.fillRect(-500,bottom,1400,1000)
  if(step!==1){
    c.fillRect(-500,top,x+494,bottom-top)
    c.fillRect(x+w+6,top,900,bottom-top)
  }
  c.save()
  c.shadowColor='#ffcd57';c.shadowBlur=18
  box(x-3,y-3,w+6,h+6,12,null,gold,3)
  label('▼',x+w/2,y-27+5*Math.sin(time()/170),31,gold)
  c.restore()
  panel(16,104,358,step===1?160:147,13,gradient(104,155,'#144039','#09181d'))
  label('✦  '+step+' / 5',66,132,16,gold)
  label(step===1?zh.tip1:'炼金教学',185,132,18,gold)
  button(zh.skipTut,261,114,103,37,()=>run.practice?home():act('SKIP_TUTORIAL'))
  if(step===1){
    ;['hex','elixir'].forEach((key,i)=>{
      vial(key.toUpperCase(),52,182+i*51,32)
      label(zh[key]+'  ·  '+zh[key+'Rule'],82,182+i*51,16,i?gold:'#edc2ff',268,'left')
    })
  }else lines(zh['tip'+step],39,176,314,17,ivory,26)
}
const relicDetails=[
  '每两次自饮甘露，恢复一颗宝石','每盘看清最后一瓶','每幕首次用紫焰击中对手时伤害加一',
  '无尽挑战的暂存金币增至一点五倍','用浓缩剂后获得一件道具','倒掉紫焰后，对手下次受伤加一',
  '宝石上限增加一颗','每幕开始获得一层护符','每幕首盘看清第一瓶','每幕开始获得寒冰锁链',
  '验真镜能看清两瓶','蜂蜜露恢复两颗宝石','逆转后看清下一瓶','每盘获得三枚金币',
  '每幕开始获得浓缩剂','每幕换盘时恢复一颗宝石','每盘增加一层护符','自饮甘露额外获得两枚金币',
  '每次使用护符获得两层保护','倒掉甘露恢复一颗宝石','每幕首次交出回合时额外行动一次',
  '每盘获得星象卷轴','每幕开始获得妙手套','每盘多抽一件道具'
]
function relicCard(id,y,chosen){
  const i=RELICS.indexOf(id)
  icon(chosen?'victory1':'victory0',195,y+45,338,90)
  icon(['relic0','relic1','relic2','goblet','item2','item4','heart','item3','item8','item1','relics','item7',
    'item5','daily','item2','item9','item3','lucky','item3','item4','endless','item8','item6','relics'][i],72,y+44,54)
  label(zh[id],112,y+30,19,gold,195,'left')
  label(relicDetails[i],112,y+58,14,ivory,225,'left')
}
function farewell(y){
  panel(25,y,340,94,14,'#1d1320')
  portrait(run.act-1,74,y+47,38)
  label(zh['b'+(run.act-1)],126,y+22,16,gold,217,'left')
  lines('“'+zh['defeat'+(run.act-1)]+'”',126,y+48,215,14,ivory,21)
}
function result(){
  backdrop('victory');shade('rgba(10,5,18,.47)')
  const s=run,won=s.winner===0, finale=won&&s.mode!=='endless'&&s.phase==='END'
  const stats=s.turns+' 回合   ·   '+s.wins+' 连胜   ·   '+s.gold+' 金币'
  if(finale){
    paper(30,124,330,367)
    label('✦   真结局   ✦',195,174,21,ink)
    label(zh.grand,195,219,35,ink)
    for(let i=0;i<4;i++)portrait(i,88+71*i,282,32)
    lines(zh.epilogue,63,351,270,16,ink,26)
    label(zh['seal'+profile.seal]+'   ·   '+stats,195,449,15,ink,277)
    farewell(508)
    panel(36,620,318,48,20,'#104539')
    label(s.level===10?zh.secret:zh.unlockedTier.replace('#',s.level+1),195,645,21,gold)
  } else {
    const win=won||s.phase!=='END'
    panel(42,119,306,93,20,'rgba(16,14,28,.93)')
    label('第 '+s.act+' 幕  ·  '+(s.phase==='STAKE'&&s.p[1].hp?'本盘结束':win?zh.win:zh.lose),195,152,27,gold)
    label(stats,195,187,16)
    if(!s.p[1].hp)farewell(226)
    if(s.phase==='RELIC_PICK'){
      label(s.offers.length?'✦  选择一件遗物  ✦':'遗物已集齐',195,348,20,gold)
      s.offers.forEach((id,i)=>{
        relicCard(id,370+i*94,pick===i)
        hit(26,370+i*94,338,90,()=>{pick=i})
      })
      if(ads.adsAvailable&&!s.rerolled&&s.offers.length)button('观看视频 · 重选',88,661,214,43,()=>reward(()=>act('REROLL')))
      button(zh.claim,65,722,260,65,()=>act('PICK',{id:s.offers[pick]}),'primary')
      return
    }
    if(s.phase==='STAKE'){
      panel(34,364,322,150)
      label('无尽 · 本轮金币',195,403,18)
      label(s.stake+' 金币',195,448,31,gold)
      label('继续挑战，落败将失去本轮暂存金币',195,487,14)
      button(zh.stake,56,561,278,69,()=>act('STAKE'),'primary')
      button(zh.cash,86,656,218,51,()=>act('CASH'))
      return
    }
    panel(44,368,302,126)
    label('最高连胜  ·  '+profile.best,195,407,24,gold)
    label('金币余额  '+profile.gold,195,453,19)
    if(!won&&s.mode==='endless'&&!s.revived&&ads.adsAvailable)
      button('观看视频 · 复活',76,546,238,53,()=>reward(()=>act('REVIVE')),'green')
  }
  button(zh.home,21,718,195,63,home,'primary')
  button('分享战绩',230,725,137,49,()=>openPanel('share'))
}
