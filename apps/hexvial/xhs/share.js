const gifts=['学徒补给','续命甘露','大炼金师秘宝']
let sharing=false, tall=false, challenge=null
function refreshDay(){
  if(!profile || profile.shareDay>=date())return
  profile.shareDay=date()
  profile.count=0
  save()
  render()
  if(modal)popup(modal)
}
function ladder(){
  const n=profile.count
  return button('ladder','今日分享 '+n+'/3 · '+(n===3?'福利已领完':(n?'再':'')+'分享领'+gifts[n]+'！'),'ladder')
}
function giftsView(){
  const desc=['下局开场多一件随机道具','落败后满血复活一次','下局多一件稀有遗物，永久解锁星辉黄铜牌桌']
  return '<p>今日分享 '+profile.count+'/3　·　每日零点刷新</p>'+
    gifts.map((name,i)=>'<div class="gift '+(i===profile.count?'next':'')+'">'+
      (i<profile.count?'✓':(i+1)+'/3')+'　'+name+'<small>'+desc[i]+'</small></div>').join('')+
    '<p>待用　补给 ×'+profile.supply+'　甘露 ×'+profile.life+'　秘宝 ×'+profile.rare+'</p>'+
    '<p>评论、笔记和好友分享共用次数，保存图片不计次。</p>'+
    button('friend','分享好友','cta',sharing || !supports('share',9530))+
    button('note','分享笔记','',sharing)
}
async function grant(){
  refreshDay()
  if(profile.shareDay>date())return hint('请检查系统日期后重试')
  if(profile.count>=3)return hint('今日福利已领完')
  if(!writable)return hint('无法保存奖励，请重新打开后再试')
  const i=profile.count,day=profile.shareDay
  const stored=await save(true,p=>{
    if(p.shareDay===day)p.count=i+1
    if(i===0)p.supply++
    if(i===1)p.life++
    if(i===2){p.rare++;p.glow=true;p.brass=true;p.night=false}
  })
  if(!stored)return
  render()
  hint('已领「'+gifts[i]+'」 · 今日 '+(i+1)+'/3')
}
function poster(s,vertical=tall){
  const canvas=document.createElement('canvas')
  canvas.width=1080
  const H=canvas.height=vertical?1440:1350, g=canvas.getContext('2d')
  g.fillStyle='#081b1c'
  g.fillRect(0,0,1080,H)
  const art=document.getElementById('trophy')
  if(art.naturalWidth)g.drawImage(art,0,0,1080,1080*art.naturalHeight/art.naturalWidth)
  const fade=g.createLinearGradient(0,370,0,840)
  fade.addColorStop(0,'#081b1c00')
  fade.addColorStop(1,'#081b1c')
  g.fillStyle=fade
  g.fillRect(0,370,1080,H)
  g.textAlign='center'
  g.shadowColor='#140d09'
  g.shadowBlur=14
  function line(txt,y,size,color='#ffdf91'){
    g.font='bold '+size+'px Georgia, serif'
    g.fillStyle=color
    g.fillText(txt,540,y,962)
  }
  g.strokeStyle='#dba351'
  for(const n of [23,37]){g.lineWidth=n===23?6:2;g.strokeRect(n,n,1080-2*n,H-2*n)}
  line('炼金魔药轮盘',675,106)
  line('✦　'+(s?t(s.mode==='story'?'pact':s.mode):'今夜酒馆，等你来战')+'　✦',758,45)
  const wins=s?s.wins:0
  line(wins?'已击败 '+t('b'+((wins-1)%4))+(wins>1?' · 累计 '+wins+' 胜':''):s?'对决 · '+t('b'+(s.act-1)):'四幕决斗，谁能笑到最后？',868,53,'#fff5db')
  line(s?'剩余生命 '+s.p[0].hp+'/'+s.p[0].max+'　·　连胜 '+wins+'　·　积分 '+points(s):'酒馆最高连胜　'+profile.best,969,48)
  const items=s?s.relics.slice(-6):[]
  if(!items.length)line('✧　'+(s?'尚未收集遗物':'一杯甘露，一瓶紫焰')+'　✧',1110,45,'#a6eacb')
  items.forEach((r,i)=>{
    const x=540+(i-(items.length-1)/2)*156
    g.beginPath();g.arc(x,1068,45,0,Math.PI*2);g.stroke()
    g.font='52px serif';g.fillStyle='#ffe495'
    g.fillText(Array.from('⚗◉◇♛⚒✷♥☀✦⚿◈✿☽◐♨♒♢★♧♦◴✧♠⚡')[RELICS.indexOf(r)],x,1087)
    g.font='bold 25px serif';g.fillText(t(r),x,1154,150)
  })
  line(s?'同种子挑战　·　'+s.origin:'今日挑战　·　'+date(),H-93,38,'#97dfcf')
  return canvas
}
function snapshot(s){
  if(!s){
    const day=date()
    return JSON.stringify({mode:'daily',seed:seedFor(day),date:day,level:0,tutorial:false})
  }
  return JSON.stringify({mode:s.mode,seed:s.origin,date:s.date,level:s.level,tutorial:s.guided===true})
}
function parseSnapshot(info){
  try{
    const raw=info.miniToolSnapshotInfo || (info.query||{}).miniToolSnapshotInfo || (info.miniToolEnv||{}).miniToolSnapshotInfo
    if(typeof raw!=='string' || raw.length>2048)return null
    const v=JSON.parse(raw)
    if(!['story','daily','endless'].includes(v.mode) || !Number.isInteger(v.seed) || v.seed<1 || v.seed>4294967295 ||
       !Number.isInteger(v.level) || v.level<0 || v.level>10 || !/^\d{4}-\d\d-\d\d$/.test(v.date) ||
       new Date(v.date).toISOString().slice(0,10)!==v.date || (v.mode==='daily' && v.seed!==seedFor(v.date)))return null
    return v
  }catch(_){return null}
}
function confirmed(r,kind){
  if(!r || typeof r!=='object')return false
  const data=r.data && typeof r.data==='object'?r.data:{}
  for(const v of [r,data]){
    if(v.cancel || v.canceled || v.cancelled || v.isCancel || v.isCancelled || v.isCanceled ||
       v.draft || v.opened || v.dismissed || v.aborted || v.success===false || v.shared===false || v.published===false ||
       v.routed===false || (v.errCode!=null && Number(v.errCode)!==0) ||
       [v.status,v.result,v.errMsg,v.message,v.data].some(value=>typeof value==='string' &&
         /cancel|fail|draft|\bopen(ed)?\b|dismiss|abort|error|取消|草稿|失败/i.test(value)))return false
  }
  if(kind==='comment'||kind==='note'){
    const method=kind==='comment'?'interactionOpenApi':'postNote'
    return r.errMsg===method+':ok' || [r,data].some(v=>v.success===true || v.published===true ||
      v.status==='success' || (kind==='comment' && v.routed===true))
  }
  // A share:ok envelope alone can also mean dismissal.
  return [r,data].some(v=>v.shared===true || v.status==='shared' ||
    v.cancelled===false || v.canceled===false || v.cancel===false || v.isCancel===false || v.isCanceled===false || v.isCancelled===false)
}
async function fallbackImage(k,filePath,data){
  const next=k==='comment'?'去评论区贴图晒战绩':'去发图片笔记'
  try{
    if(typeof mt.saveImageToPhotosAlbum==='function'){
      const reply=await call('saveImageToPhotosAlbum',{filePath},15000)
      if(reply && (reply.success===false || reply.cancelled || reply.canceled || /cancel/i.test(reply.errMsg)))throw new Error()
    }else if(typeof mt.saveMediaToPhotosAlbum==='function'){
      const reply=await call('saveMediaToPhotosAlbum',{items:[{type:'image',filePath}]},15000)
      if(reply.results[0].errCode!==0)throw new Error()
    }else throw new Error()
    hint('战报已存相册，'+next)
  }catch(_){
    popup('preview')
    overlay.querySelector('.previewPanel img').src=data
    overlay.querySelector('.previewPanel p').textContent='可截图保存战报，'+next
  }
}
async function distribute(k){
  if(sharing)return
  sharing=true
  const s=run
  try{
    if(k==='tip'){
      if(supports('rewardAuthor',9533))await call('rewardAuthor',undefined,30000)
      return
    }
    const card=k==='friend' && !s
    const comment=k==='comment',note=k==='note'
    const canWrite=typeof mt.writeTempFile==='function'
    const fallback=(comment && (!canWrite || !supports('interactionOpenApi',9490))) ||
      (note && (!canWrite || typeof mt.postNote!=='function'))
    let filePath
    if(!card){
      const art=document.getElementById('trophy')
      if(!art.complete && art.decode)await timed(art.decode(),2000)
      const data=poster(s,!fallback && modal==='poster' && tall).toDataURL('image/png')
      try{
        filePath=canWrite?(await call('writeTempFile',{data},6000)).filePath:data
        if(!filePath)throw new Error()
      }catch(e){
        if(!fallback)throw e
        filePath=data
      }
      if(fallback)return await fallbackImage(k,filePath,data)
    }
    if(k==='album'){
      if(typeof mt.saveMediaToPhotosAlbum==='function'){
        try{
          const out=await call('saveMediaToPhotosAlbum',{items:[{type:'image',filePath}]},15000)
          if(out.results[0].errCode!==0)throw out.results[0]
        }catch(e){
          if(!e || e.errCode!==10002)throw e
          await call('saveImageToPhotosAlbum',{filePath},15000)
        }
      }else await call('saveImageToPhotosAlbum',{filePath},15000)
      return hint('战绩已保存')
    }
    const content=(s?'我在第 '+s.act+' 幕拿到 '+points(s)+' 分。':'我的酒馆最高连胜是 '+profile.best+'。')+'同一盘魔药，你能赢几幕？'
    let reply
    if(comment){
      // The host may close this view before returning the comment route result.
      await writes
      reply=await call('interactionOpenApi',{payload:{action:'post_comment',content,
        media_bean:[{media_type:'image',cover_image_url:filePath}],miniToolSnapshotInfo:snapshot(s)},saveToAlbum:false},30000)
    }else if(note){
      reply=await call('postNote',{title:'炼金魔药轮盘 · 我的战报',content,pageType:'photo_publish',
        mediaInfo:{image_resources:[{url:filePath}]}},60000)
    }else reply=await call('share',card?{type:'card'}:{type:'image',image_resource:filePath},20000)
    if(confirmed(reply,k))await grant()
    else hint('未确认分享，不计次')
  }catch(_){hint(k==='album'?'未保存，请检查相册权限':'操作未完成')}
  finally{
    sharing=false
    if(modal==='ladder'||modal==='poster')popup(modal)
  }
}
let verdict='',judged=null
function judge(s){
  if(judged===s)return
  judged=s
  verdict=s.winner===0?'今晚算你手稳，明早可别拿甘露刷牙。':'又把紫焰当果汁？下次先问问验真镜。'
  if(!host.AI || typeof host.AI.createModel!=='function')return
  const content='你是炼金酒馆庄家。用一两句俏皮毒舌的中文点评，限38字。第'+s.act+'幕，连胜'+s.wins+'，生命'+s.p[0].hp+'，'+(s.winner?'败北':'获胜')
  try{
    timed(host.AI.createModel('DeepSeek-V4.1-Flash-1017').generateText({messages:[{role:'user',content}]}),3500)
      .then(r=>{
        const value=r.choices?r.choices[0].message.content:r.text
        if(typeof value!=='string'||!value.trim()||judged!==s || run!==s)return
        verdict=Array.from(value.trim()).slice(0,46).join('')
        const el=main.querySelector('.verdict')
        if(el)el.textContent=verdict
      }).catch(()=>{})
  }catch(_){}
}
