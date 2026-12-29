// Compiled into the 233 entry only. Never persist an SDK session or account details.
const platform = (() => {
  const {gameId, appKey, cpId, gamePackageName, leaderboardId} = window.game233
  const stops = new Map([
    ['REAL_NAME_REQUIRED','请先在 233 乐园完成实名认证。'],
    ['PLAY_TIME_LIMIT','当前已到游戏时间限制，请稍后再来。'],
    ['PLAY_TIME_CHECK_PENDING','正在确认剩余游戏时间，请稍候…'],
    ['PLAY_TIME_CHECK_FAILED','暂时无法确认游戏时间，请检查网络，等待恢复。']
  ])
  let sdk, initPromise, signing, inside=false, authenticated=false, allowed=false
  let revision=0, epoch=0, blocked=false, pausedAt=0, autoPending=false
  let activity=null, claims=Promise.resolve(), nickname='', avatar='', hint='当前使用本地进度'
  let supported=false, pendingAd=null
  const active=id=>id===epoch && !blocked
  const eligible=id=>active(id) && authenticated && allowed
  const publisher=id=>eligible(id) && inside
  const refresh=()=>{
    if(blocked) return
    if(!pact && (!run || main.classList.contains('victory'))) render()
    if(['account','day','skin','relics'].includes(modal)) popup(modal)
  }
  function timed(value,ms=15000){
    let timer
    return Promise.race([value,new Promise((_,reject)=>{
      timer=setTimeout(()=>reject(Error('服务超时')),ms)
    })]).finally(()=>clearTimeout(timer))
  }
  function failure(error){
    const code=error && (error.reason||error.code||error)
    if(stops.has(code)) status({reason:code})
    if(code==='SESSION_EXPIRED'){
      allowed=false
      epoch++
      authenticated=false
      activity=null
      nickname=avatar=''
      hint='登录已过期，请重新同步'
      refresh()
    }
  }
  function status(value){
    revision++
    const reason=value && (value.reason || value.code || value)
    if(reason==='SESSION_EXPIRED') return failure(value)
    const stop=stops.has(reason)
    if(!stop && value?.allowed!==true){
      if(value?.allowed===false) allowed=false
      return
    }
    allowed=!stop
    const panel=document.getElementById('playLimit')
    panel.hidden=!stop
    panel.querySelector('p').textContent=stops.get(reason)||''
    if(blocked===stop) return
    blocked=stop
    epoch++
    document.body.classList.toggle('paused',blocked)
    liftClock=0
    if(blocked){
      pausedAt=performance.now()
      activity=null
      supported=false
      if(pendingAd) pendingAd(null)
    } else {
      if(stamping) stamping+=Math.sign(stamping)*(performance.now()-pausedAt)
      last=performance.now()
      refresh()
      window.dispatchEvent(new Event('p233allowed'))
      if(sdk) sync()
      probe()
    }
  }
  // A synchronous event during the query always wins over its return value.
  function check(){
    if(!sdk || blocked) return false
    const before=revision
    try{
      const value=sdk.getPlayStatus()
      if(before===revision){
        allowed=value?.allowed===true
        status(value)
      }
    }catch(error){
      failure(error)
      if(inside && !blocked) status({reason:'PLAY_TIME_CHECK_FAILED'})
      return false
    }
    return allowed && !blocked
  }
  function identify(info,authorization){
    const extra=authorization?.userInfo
    if(extra) info={userName:info?.userName||extra.nickname,userIcon:info?.userIcon||extra.portrait}
    if(typeof info?.userName==='string' && info.userName.trim()) nickname=Array.from(info.userName.trim()).slice(0,16).join('')
    if(typeof info?.userIcon==='string' && /^https?:\/\//i.test(info.userIcon)) avatar=info.userIcon.replace(/^http:/i,'https:')
    hint='已同步 233 资料，进度保存在本机'
    refresh()
  }
  async function supplement(id){
    if(!eligible(id) || !sdk.fetchUserInfo) return
    try{
      const result=await timed(sdk.fetchUserInfo(['user_info']))
      if(!eligible(id)) return
      if(result?.status==='success') identify(result.userInfo,result.authorization)
      else failure(result)
    }catch(error){if(active(id)) failure(error)}
  }
  async function authenticate(id,manual){
    if(!await initPromise || !active(id)) return false
    if(authenticated && check() && eligible(id)){
      if(manual) await supplement(id)
      return eligible(id)
    }
    if(!active(id)) return false
    try{
      const result=await timed(sdk.login(),30000)
      if(!active(id)) return false
      if(result?.status!=='success'){failure(result);return false}
      if(!check() || !active(id)) return false
      authenticated=true
      identify(result.userInfo,result.authorization)
      if(inside || manual) await supplement(id)
      if(!eligible(id)) return false
      queryPublisher(id)
      return true
    }catch(error){if(active(id)) failure(error);return false}
  }
  function login(manual=false){
    if(!signing) signing=authenticate(epoch,manual).finally(()=>{signing=null;refresh()})
    return signing
  }
  function sync(){
    if(!check() && (blocked || inside)) return
    const id=epoch
    if(authenticated) return queryPublisher(id)
    try{
      const existing=sdk.getUserInfo?.()
      if(existing?.uid && allowed && active(id)){
        authenticated=true
        identify(existing)
        if(inside && (!nickname || !avatar)) supplement(id)
        queryPublisher(id)
        return
      }
    }catch(error){failure(error)}
    if(active(id) && autoPending && allowed){autoPending=false;login()}
  }
  async function initialize(){
    if(!Number.isSafeInteger(+gameId) || +gameId<1 || !appKey || !cpId || !gamePackageName) return false
    hint='正在连接 233 乐园…'
    try{
      if(!window['233DS'] && document.readyState!=='complete'){
        await timed(new Promise(resolve=>{
          const tag=document.getElementById('ds233')
          for(const type of ['load','error']) tag.addEventListener(type,resolve,{once:true})
          window.addEventListener('load',resolve,{once:true})
        }))
      }
      const client=window['233DS']
      client.onPlayStatusChange(status)
      if(blocked) await new Promise(resolve=>window.addEventListener('p233allowed',resolve,{once:true}))
      if(blocked) return false
      const info=await timed(client.init({gameId:+gameId,appKey,cpId,gamePackageName}),18000)
      sdk=client
      inside=info.platform==='inside'
      autoPending=inside && info.canAutoLogin===true
      hint='点击同步 233 头像和昵称'
      return true
    }catch(error){failure(error);hint='账号服务暂不可用，可继续本地游戏';return false}
  }
  function startServices(){
    initPromise=initialize()
    initPromise.then(ok=>{if(ok && !blocked) sync();refresh()})
    document.getElementById('ad233').addEventListener('load',probe,{once:true})
    probe()
    document.addEventListener('visibilitychange',()=>{
      if(!document.hidden && sdk && !blocked && check()) queueClaims(epoch)
    })
    for(const type of ['click','keydown','pointerdown','pointermove','touchstart']){
      window.addEventListener(type,e=>{
        if(blocked || pendingAd){e.preventDefault();e.stopImmediatePropagation()}
      },{capture:true,passive:false})
    }
  }
  async function rank(){
    const id=epoch
    if(!await login() || !eligible(id) || !leaderboardId) return null
    try{
      if(sdk.openLeaderboard){await sdk.openLeaderboard(leaderboardId);return true}
      const page=await timed(sdk.getLeaderboardData({leaderboardId,scope:1,pageSize:20}))
      return eligible(id)?page.items:null
    }catch(error){failure(error);return null}
  }
  async function submit(game){
    if(!game.wins || !leaderboardId || !authenticated || !check() || !authenticated) return
    const score=game.wins*100+Math.max(0,99-Math.min(99,game.turns))
    if(Number.isSafeInteger(score) && score>0){
      try{await sdk.submitScore({leaderboardId,score})}catch(error){failure(error)}
    }
  }
  async function share(){
    const id=epoch
    if(await initPromise && active(id)){
      try{
        const result=await sdk.openSharePopup({copyToClipboard:true})
        if(inside && result===undefined) return true
        if(result?.copied) return true
      }catch(error){failure(error)}
    }
    return false
  }
  function canOpenCreatorInfo(){
    return !blocked && typeof sdk?.openCreatorInfo==='function'
  }
  async function openCreator(){
    if(canOpenCreatorInfo()) try{await sdk.openCreatorInfo()}catch(error){failure(error);p233Notice('暂时无法打开创作者主页')}
  }
  async function queryPublisher(id){
    if(!publisher(id)) return
    queueClaims(id)
    try{
      const info=await timed(sdk.getParticipableInfo())
      if(publisher(id) && (Number.isSafeInteger(info?.jumpType) || nonempty(info?.jumpType)) &&
          nonempty(info.jumpUrl) && typeof sdk.openActivity==='function'){activity=info;refresh()}
    }catch(error){if(active(id)) failure(error)}
  }
  async function openActivity(){
    const id=epoch
    if(!activity || !publisher(id)) return
    try{await sdk.openActivity(activity);queueClaims(id)}catch(error){failure(error)}
  }
  const nonempty=s=>typeof s==='string' && !!s.trim()
  async function claim(id,reward){
    const {propsId,propsCode,quantity,status}=reward
    const numeric=(typeof propsCode==='number' || (nonempty(propsCode) && !/[^0-9]/.test(propsCode))) && Number.isSafeInteger(+propsCode) && +propsCode>0
    if(!nonempty(propsId) || !(propsCode==='gold_coin' || numeric) ||
       !Number.isSafeInteger(quantity) || quantity<=0 || !['PENDING','CLAIMING'].includes(status)) return
    if(!profile.propsIds.includes(propsId)){
      if(!Number.isSafeInteger(profile.gold+quantity)) return
      const locked=await timed(status==='PENDING'?sdk.updatePropsStatus(propsId,'CLAIMING'):sdk.checkPropsClaiming(propsId))
      if(locked!==true || !publisher(id) || !Number.isSafeInteger(profile.gold+quantity)) return
      if(!p233Commit({...profile,gold:profile.gold+quantity,propsIds:profile.propsIds.concat(propsId)})) return
      refresh()
      p233Notice('发行人活动 · 金币 +'+quantity)
    }
    if(publisher(id)) await timed(sdk.updatePropsStatus(propsId,'GRANTED'))
  }
  function queueClaims(id){
    if(!publisher(id)) return
    claims=claims.then(async()=>{
      if(!publisher(id)) return
      const rewards=await timed(sdk.getPendingRewards())
      const seen=new Set()
      if(Array.isArray(rewards)) for(const reward of rewards){
        if(!publisher(id)) break
        if(!reward || seen.has(reward.propsId)) continue
        seen.add(reward.propsId)
        try{await claim(id,reward)}catch(error){if(active(id)) failure(error)}
      }
    }).catch(error=>{if(active(id)) failure(error)})
  }
  let probeEpoch=-1
  function probe(){
    if(!window.MetaH5Ad || blocked || probeEpoch===epoch) return
    probeEpoch=epoch
    const id=epoch
    try{
      window.MetaH5Ad.isAdSupport(1,result=>{
        if(!active(id)) return
        supported=result?.code===0 && result.data===1
        refresh()
      })
    }catch(error){probeEpoch=-1;failure(error)}
  }
  function ads(){
    return supported && !blocked && (profile.adDay!==date() || profile.requestIds.length<30)
  }
  function reward(){
    if(!ads() || pendingAd) return Promise.resolve(null)
    const requestId=crypto.randomUUID()
    return new Promise(resolve=>{
      const finish=value=>{
        if(pendingAd!==finish) return
        pendingAd=null
        clearTimeout(timer)
        resolve(value)
      }
      pendingAd=finish
      const timer=setTimeout(()=>finish(null),90000)
      try{
        window.MetaH5Ad.showAd(1,result=>{
          if(pendingAd!==finish) return
          if(result?.code!==0 || result.adType!==1 || blocked) return finish(null)
          const state=result.data?.status
          if(state!==0 && state!==3) finish(state===4?requestId:null)
        })
      }catch(error){finish(null);failure(error)}
    })
  }
  return {p233:true,cn:false,startServices,login,rank,submit,share,canOpenCreatorInfo,openCreator,
    hasActivity:()=>!!activity && publisher(epoch),openActivity,ads,reward,refresh,
    get restricted(){return blocked},get nickname(){return nickname||'炼金客'},get avatar(){return avatar},
    get authHint(){return signing?'正在同步资料…':hint}}
})()
