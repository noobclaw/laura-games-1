const host=window.xhs||{}, mt=host.miniTool||{}, key='hexvial.xhs.v1',collection='hexvial'
let version=0, launchInfo=host.launchOptions||{}, screenOn=false, windowSeq=0
const supports=(name,min)=>version>=min && typeof mt[name]==='function'
const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms))
async function timed(p,ms){
  let timer
  try{
    return await Promise.race([p,new Promise((ok,fail)=>{timer=setTimeout(()=>fail(new Error('timeout')),ms)})])
  }finally{clearTimeout(timer)}
}
async function call(name,args,ms=2500){
  const result=await timed(mt[name](args),ms)
  if(result && (Number(result.errCode)>0 || /:fail/i.test(result.errMsg)))throw result
  return result
}
function optional(name,min,args){
  if(supports(name,min))call(name,args).catch(()=>{})
}
function keep(on){
  if(screenOn===on)return
  screenOn=on
  optional('setKeepScreenOn',9550,{keepScreenOn:on})
}
async function measureWindow(){
  const seq=++windowSeq
  let capsule=null,bar=0
  if(typeof mt.getWindowInfo==='function')try{
    const info=await call('getWindowInfo',undefined,1200)
    if(seq!==windowSeq)return
    const safe=info.safeArea||{}, m=info.menuButtons||{}
    const visible=r=>r && r.width>0 && r.height>0
    if(visible(m.capsule) && Number.isFinite(m.capsule.left) && Number.isFinite(m.capsule.top))capsule=m.capsule
    bar=Math.max(safe.top||0,info.statusBarHeight||0)
    const controls=visible(m.capsule)?[m.capsule]:[m.back,m.me,m.share].filter(visible)
    const top=Math.max(safe.top||0,info.statusBarHeight||0,...controls.map(r=>(r.bottom||r.top+r.height)+5))
    const w=info.windowWidth||innerWidth,h=info.windowHeight||innerHeight
    const edges={top,left:safe.left||0,right:w-(safe.right||w),bottom:h-(safe.bottom||h)}
    for(const k of Object.keys(edges))document.body.style.setProperty('--'+k,Math.max(0,edges[k])+'px')
  }catch(_){}
  if(seq!==windowSeq)return
  const style=document.body.style
  style.setProperty('--bar',bar+'px')
  style.setProperty('--dot-x',capsule?(capsule.left+capsule.width*.27)+'px':'calc(100vw - 68px - env(safe-area-inset-right))')
  style.setProperty('--dot-y',capsule?(capsule.top+capsule.height*.5)+'px':'calc(var(--dock-y) + 19px)')
  style.setProperty('--cap-start',(capsule?capsule.left:innerWidth-100)+'px')
  if(profile)resize()
}
window.addEventListener('resize',measureWindow)
const date=()=>{
  const d=new Date()
  return [d.getFullYear(),('0'+(d.getMonth()+1)).slice(-2),('0'+d.getDate()).slice(-2)].join('-')
}
let writable=false, writes=Promise.resolve(),cloud=false,cloudID='',cloudTimer,cloudNext=0,cloudData
function decode(raw){
  if(raw==null || raw==='')return null
  const value=JSON.parse(raw)
  if(!value || value.version!==1)throw new Error('version')
  return value
}
async function loadProfile(){
  if(!(launchInfo.miniToolEnv||{}).buildVersion && typeof mt.getLaunchOptions==='function'){
    try{launchInfo=await call('getLaunchOptions',undefined,1200)||launchInfo}catch(_){}
  }
  version=Math.floor(Number((launchInfo.miniToolEnv||{}).buildVersion)/1000)||0
  let source=null
  if(supports('getStorage',9460))try{
    const read=await call('getStorage',{key},1500)
    if(!read || !('data' in read) && read.errMsg!=='getStorage:ok')throw new Error('missing data')
    source=decode(read.data)
    writable=supports('setStorage',9460)
  }catch(e){
    if(/key not found|data not found|key does not exist/i.test(e && e.errMsg))writable=supports('setStorage',9460)
  }
  const local=source
  let other=null,remote=null
  if(writable && supports('queryCloudStorage',9510))try{
    const page=await call('queryCloudStorage',{collection,limit:1},1500)
    const record=page.items[0]
    if(record){
      const data=decode(JSON.stringify(record.content))
      if(!record.id || !data)throw new Error('cloud')
      cloudID=record.id
      remote=data
      if(!source || data.stamp>(source.stamp||0)){other=source;source=data}
      else other=data
    }
    cloud=true
  }catch(_){cloud=false}
  const p=restore(JSON.stringify(source),Date.now())
  source=source||{}
  for(const k of ['glow','brass','hapticOff'])p[k]=source[k]===true
  for(const k of ['supply','rare','life','score','stamp'])p[k]=Number.isSafeInteger(source[k])?Math.max(0,source[k]):0
  // Device timestamps select the balance, never the number of remaining rewards.
  p.shareDay=date()
  // Rolling the clock back must not reopen a previously exhausted day.
  for(const v of [local,remote]){
    if(v && /^\d{4}-\d\d-\d\d$/.test(v.shareDay) && v.shareDay>p.shareDay && v.count>0)p.shareDay=v.shareDay
  }
  const dayCount=v=>v && v.shareDay===p.shareDay && [1,2,3].includes(v.count)?v.count:0
  p.count=Math.max(dayCount(local),dayCount(remote))
  p.motion=p.motion===undefined?matchMedia('(prefers-reduced-motion: reduce)').matches:p.motion
  restoreBenefits(p,source,other)
  if(writable && !p.followGiftClaimed)try{
    const receipt=await call('getStorage',{key:giftKey},1000)
    p.followGiftClaimed=p[giftKey]=receipt.data==='1'
  }catch(e){
    if(!/key not found|data not found|key does not exist/i.test(e && e.errMsg))giftReadFailed=true
  }
  if(writable && !p[guideKey])try{
    const seen=await call('getStorage',{key:guideKey},1000)
    p[guideKey]=seen.data==='1'
  }catch(_){}
  // Repair missing replicas without replaying the reward or advancing the save timestamp.
  const missing=v=>(p.followGiftClaimed && !hasGift(v)) || dayCount(v)<p.count
  if(writable && missing(local)){
    const data=JSON.stringify(p)
    writes=writes.then(()=>call('setStorage',{key,data})).catch(()=>hint('本机未能保存云端进度'))
    if(p.followGiftClaimed)call('setStorage',{key:giftKey,data:'1'}).catch(()=>{})
  }
  if(cloud && missing(remote))backup(JSON.stringify(p),true)
  return p
}
let sending=false,priority=false
function backup(raw,urgent=false){
  if(!cloud || raw.length>15000)return
  cloudData=raw
  priority=priority||urgent
  if(sending)return
  if(cloudTimer && !priority)return
  clearTimeout(cloudTimer)
  cloudTimer=setTimeout(async()=>{
    priority=false
    sending=true
    const entry={content:JSON.parse(cloudData)}
    if(cloudID)entry.id=cloudID
    cloudNext=Date.now()+60000
    try{
      const response=await call(cloudID?'updateCloudStorage':'addCloudStorage',{collection,items:[entry]})
      const row=response.data[0]
      if(row.status!=='SUCCESS' || !row.id)throw new Error('unconfirmed')
      cloudID=row.id
    }catch(_){cloud=false}
    sending=false
    cloudTimer=null
    if(cloudData!==JSON.stringify(entry.content))backup(cloudData)
  },priority?0:Math.max(500,cloudNext-Date.now()))
}
function save(urgent=false,credit=null){
  if(run && !run.practice)profile.run=run
  if(!writable)return Promise.resolve(false)
  // Snapshot inside the queue so a later save includes all confirmed grants.
  writes=writes.then(async()=>{
    try{
      const next=JSON.parse(JSON.stringify(profile))
      next.stamp=Math.max(Date.now(),profile.stamp+1)
      if(credit)credit(next)
      const data=JSON.stringify(next)
      const reply=await call('setStorage',{key,data})
      if(reply && reply.success===false)throw new Error('save failed')
      profile.stamp=next.stamp
      if(credit)credit(profile)
      if(credit===creditGift)call('setStorage',{key:giftKey,data:'1'}).catch(()=>{})
      backup(data,urgent)
      return true
    }catch(_){hint('存档未写入，请稍后重试');return false}
  })
  return writes
}
let ranked=true,rankPause=0,rankSeq=0
const cache={}
function rankFailure(e){
  if(e && e.errCode===1005){
    ranked=false
    document.querySelectorAll('[data-do="ranks"]').forEach(el=>el.remove())
    if(modal==='ranks')popup('')
  }
  if(e && e.errCode===2009)rankPause=Date.now()+60000
}
const boardEnabled=()=>ranked && supports('getRankList',9510)
const points=s=>Math.max(0,Math.min(1000000,Math.floor(s.wins*500+s.gold+10*s.relics.length)))
function submit(s){
  profile.score=Math.max(profile.score,points(s))
  if(!ranked || !supports('submitScore',9510) || Date.now()<rankPause)return
  for(const board of [1,2]){
    const score=board===1?Math.min(1000000,s.wins):points(s)
    if(Number.isFinite(score))call('submitScore',{board,score}).catch(rankFailure)
  }
}
async function getRank(name,args){
  for(let i=0;;i++){
    try{return await call(name,args)}
    catch(e){
      if(!e || e.errCode!==2002 || i>=4)throw e
      await wait(500*Math.pow(2,i))
      if(!ranked || Date.now()<rankPause)throw e
    }
  }
}
let board=1,period='all'
async function showRanks(){
  const seq=++rankSeq, node=overlay.querySelector('.ranking'),id=board+period,args={board,period}
  node.textContent='正在翻阅酒馆名册…'
  try{
    if(!cache[id] || cache[id].until<Date.now()){
      if(Date.now()<rankPause)throw new Error()
      const list=await getRank('getRankList',args)
      if(!Array.isArray(list.data))throw new Error()
      const mine=supports('getMyRank',9510)?await getRank('getMyRank',args):{}
      const info={EXACT:'第 '+mine.rank+' 名',OVER_LIMIT:'500+',NO_SCORE:'本期暂无成绩',NOT_PARTICIPATING:'未参与'}
      cache[id]={until:Date.now()+45000,text:(info[mine.status]||'')+'\n'+
        (list.data.length?list.data.map(r=>r.rank+'　'+String(r.nickname||'炼金师').slice(0,10)+'　'+r.score).join('\n'):'暂时无人上榜')}
    }
    if(seq===rankSeq)node.textContent=cache[id].text
  }catch(e){rankFailure(e);node.textContent='名册暂不可用，稍后点榜名重试'}
}
