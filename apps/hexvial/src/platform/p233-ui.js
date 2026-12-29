// All durable rewards share the same atomic localStorage record as the run.
function p233Restore(raw){
  let stored
  try{stored=JSON.parse(raw)}catch(_){}
  const data=restore(raw,Date.now())
  for(const k of ['propsIds','requestIds']) data[k]=Array.isArray(stored?.[k])?stored[k].filter(v=>typeof v==='string'):[]
  data.adDay=typeof stored?.adDay==='string'?stored.adDay:''
  data.lang='zh-Hans'
  return data
}
function p233Notice(text){
  document.querySelector('.feedback')?.remove()
  const note=document.createElement('div')
  note.className='feedback'
  note.setAttribute('role','status')
  note.textContent=text
  document.body.appendChild(note)
  setTimeout(()=>note.remove(),2000)
}
let p233Last
function p233Commit(next){
  if(!Number.isSafeInteger(next.gold) || next.gold<0) return false
  try{
    const previous=localStorage.getItem(key)
    if(p233Last!==undefined && previous!==p233Last){
      p233Notice('进度已在其他页面更新，请重新加载')
      return false
    }
    const raw=JSON.stringify(next)
    localStorage.setItem(key,raw)
    p233Last=raw
    profile=next
    return true
  }catch(_){p233Notice('存储空间不足，进度未保存');return false}
}
function p233Social(home){
  return '<div class="community">'+(home?button('day','签到',profile.day<date()?'due':''):'')+
    button('rank','🏆 排行榜')+button('share','📤 分享战绩')+'</div>'
}
function p233Home(){
  main.className='title'
  main.innerHTML=round('tutorial','help')+round('settings','gear')+
    button('account','<img alt=""><span></span>','identity')+
    '<h1 class="logo">魔药酒馆对决<small>✦　四幕炼金奇谭　✦</small></h1>'+
    '<div class="partners">'+(platform.canOpenCreatorInfo()?button('creator','创作者'):'')+
    (platform.hasActivity()?button('activity','🎁 发行人活动'):'')+'</div>'+
    (profile.unlocked && !profile.run?button('level',t('level')+' '+profile.level,'pill level'):'')+
    button('play',template('primary')+fit(profile.run?'继续游戏':'开始游戏'),'framed play')+p233Social(true)+
    '<nav>'+['daily','relics','endless'].map(k=>button(k,icon(k)+fit(t(k)))).join('')+'</nav>'
  main.querySelector('.identity span').textContent=platform.nickname
  const pic=main.querySelector('.identity img')
  pic.onerror=()=>{pic.onerror=null;pic.src=imageURL('boss0')}
  pic.src=platform.avatar || imageURL('boss0')
}
function p233Day(){
  const today=date(),done=profile.day>=today,index=(profile.checks+(done?6:0))%7
  return '<p>累计签到 '+profile.checks+' 天　·　金币 '+profile.gold+'</p><div class="calendar">'+
    Array.from({length:7},(_,i)=>{
      const claimed=i<index || (done && i===index)
      return '<div class="'+(i===index?'today ':'')+(claimed?'claimed':'')+'">第 '+(i+1)+' 天<b>◉ '+5*(i+1)+'</b>'+
        (claimed?'✓ 已领':i===index?'今日':i===index+1 && done?'明日':'待领')+'</div>'
    }).join('')+'</div>'+button('collect',done?'今日已签到':'签到领取 '+5*(index+1)+' 金币','cta',done)+
    (profile.day===today && profile.double!==today?video('double','双倍奖励 · 再得 '+5*(index+1)+' 金币'):'')
}
function p233Themes(){
  return '<p>金币 '+profile.gold+'　·　每款桌布 50 金币</p><div class="grid">'+
    ['暗夜','枫糖','蜜橙','青柠','翠玉','薄荷','冰蓝','暮紫','蔷薇'].map((label,i)=>{
      const owned=profile.skins.includes(i)
      const name='<span style="color:hsl('+i*38+',75%,70%)">◆</span> '+label
      return '<div>'+button('skin'+i,name+(owned?' ✓':' · 50 ◉'),i===profile.skin?'on':'',!owned && profile.gold<50)+
        (!owned && platform.ads()?button('unlockSkin'+i,'▷ 看视频解锁','cta'):'')+'</div>'
    }).join('')+'</div>'
}
function p233Popup(id,content){
  modal=id
  overlay.innerHTML='<section role="dialog" class="panel"><h2>'+id+'</h2>'+content+button('close','关闭')+'</section>'
}
function p233Panel(id){
  overlay.dataset.view=id
  switch(id){
    case 'account':
      p233Popup('炼金身份','<p>'+platform.authHint+'</p>'+button('sync','同步 233 资料','cta'))
      modal=id
      return true
    case 'day':p233Popup('每日签到',p233Day());modal=id;return true
    case 'skin':p233Popup('酒馆桌布',p233Themes());modal=id;return true
    case 'share':{
      const wins=run?run.wins:profile.best
      p233Popup('分享战绩','<p class="manual">我在《魔药酒馆对决》已连胜 '+wins+' 场！敢来一局魔药轮盘心理博弈吗？</p>'+button('send','📤 分享战绩','cta'))
      modal=id
      const stats=run && run.winner===0?run:{act:0,turns:run?run.turns:profile.lastTurns}
      overlay.querySelector('h2').after(shareCard(t,actLabel,stats,wins))
      return true
    }
    default:return false
  }
}
async function p233Reward(k){
  busy=true
  try{
    const requestId=await platform.reward()
    if(platform.restricted) return
    if(!requestId || !platform.ads() || profile.requestIds.includes(requestId)) return p233Notice(t('noReward'))
    const today=date()
    const next={...profile,adDay:today,requestIds:(profile.adDay===today?profile.requestIds:[]).concat(requestId)}
    if(k==='double'){
      if(profile.day!==today || profile.double===today) return
      next.double=today
      next.gold+=5*(1+(profile.checks-1)%7)
    }else if(k.startsWith('unlockSkin')){
      const n=Number(k.slice(10))
      if(!Number.isInteger(n) || n<1 || n>8 || profile.skins.includes(n)) return
      next.skin=n
      next.skins=profile.skins.concat(n)
    }else{
      const updated=apply(run,{type:k.toUpperCase()}).state
      if(updated===run) return
      next.run=updated
      if(k==='revive') next.gold-=run.gold
    }
    if(!p233Commit(next)) return
    if(k==='reroll' || k==='revive') enter(next.run)
    else platform.refresh()
    sound('win')
  }finally{busy=false}
}
function p233Click(k){
  if(['double','reroll','revive'].includes(k) || k.startsWith('unlockSkin')){
    if(platform.ads()) p233Reward(k)
    return true
  }
  if(/^skin[0-8]/.test(k)){
    const skin=Number(k.slice(4)),owned=profile.skins.includes(skin)
    if(owned || profile.gold>=50){
      p233Commit({...profile,skin,skins:owned?profile.skins:profile.skins.concat(skin),gold:profile.gold-(owned?0:50)})
      platform.refresh()
    }
    return true
  }
  switch(k){
    case 'collect':
      if(date()>profile.day && p233Commit(checkIn(profile,date()))){sound('win');platform.refresh()}
      break
    case 'rank':
      p233Popup('酒馆连胜榜','<p>正在查询排名…</p>')
      modal='rank'
      platform.rank().then(rows=>{
        if(modal!=='rank' || platform.restricted) return
        if(rows===true) return popup('')
        p233Popup('酒馆连胜榜','<p>本机最高连胜 '+profile.best+' 场</p><section></section>')
        modal='rank'
        const list=overlay.querySelector('section section')
        if(!rows?.length) list.textContent=rows?'暂无上榜记录':'暂时无法获取排名'
        else for(const row of rows){
          const p=document.createElement('p')
          const score=row.displayScore || (Number.isSafeInteger(row.score)?row.score+' 分':'待结算')
          p.textContent=(row.rank||'—')+'　'+(row.nickname||row.userName||'炼金客')+'　'+score
          list.appendChild(p)
        }
      })
      break
    case 'sync':platform.login(true).then(ok=>p233Notice(ok?'同步成功':'暂时无法同步'));break
    case 'creator':platform.openCreator();break
    case 'activity':platform.openActivity();break
    case 'send':platform.share().then(ok=>{if(!ok && modal==='share') p233Notice('长按战绩文字即可复制')});break
    default:return false
  }
  return true
}
