// Single instance per game, with separate preload and presentation lifetimes.
export function adService(units,pause) {
  let video, inter, task, timer, last=-Infinity, interBusy=false, interTimer
  const invoke=fn=>Promise.resolve().then(fn)
  function finish(t,earned) {
    if(!t || task!==t) return
    clearTimeout(timer)
    task=null
    pause(false)
    t.done(earned)
  }
  function failed(t,attempt,error) {
    if(task!==t || t.state!==attempt) return
    const code=error && (error.errCode !== undefined ? error.errCode : error.errno)
    t.error=code==null?'':String(code)
    if(attempt!=='show1') return finish(t,false)
    t.state='retry'
    invoke(()=>task===t && video.load()).then(()=>{
      if(task===t && t.state==='retry') present(t,'retry')
    },e=>failed(t,'retry',e))
  }
  function present(t,attempt) {
    t.state=attempt
    invoke(()=>task===t && t.state===attempt && video.show()).then(()=>{
      if(task===t && t.state===attempt) t.state='showing'
    },e=>failed(t,attempt,e))
  }
  function closeInter(){
    if(!interBusy) return
    clearTimeout(interTimer)
    interBusy=false
    pause(false)
  }
  function preload() {
    if(units.rewardedVideo && wx.createRewardedVideoAd && !video) {
      try {
        video=wx.createRewardedVideoAd({adUnitId:units.rewardedVideo})
        video.onClose(res=>{
          // iOS may deliver onClose before the show() promise settles.
          if(task) finish(task,!!res && res.isEnded===true)
        })
        video.onError(e=>{
          const t=task
          if(t) failed(t,t.state,e)
        })
        invoke(()=>video.load()).catch(()=>{})
      } catch (_) {video=null}
    }
    if(units.interstitial && wx.createInterstitialAd && !inter) {
      try {
        inter=wx.createInterstitialAd({adUnitId:units.interstitial})
        inter.onError(closeInter)
        inter.onClose(closeInter)
      } catch (_) {inter=null}
    }
  }
  return {
    preload,
    get adsAvailable(){return !!video},
    get busy(){return !!task||interBusy},
    reward(done) {
      if(!video||task||interBusy) return
      const t=task={done,state:'show1'}
      pause(true)
      timer=setTimeout(()=>finish(t,false),120000)
      present(t,'show1')
    },
    interval(act,tutorial) {
      if(!inter||task||interBusy||act<3||tutorial||Date.now()-last<180000) return
      last=Date.now()
      interBusy=true
      pause(true)
      interTimer=setTimeout(closeInter,90000)
      invoke(()=>inter.show()).catch(closeInter)
    }
  }
}
