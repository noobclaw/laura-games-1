const bgm=document.getElementById('bgm')
const channels={}
let sleeping=document.hidden, started=false, resumed=false, lastBuzz=-Infinity
for(const name of ['click','glass','elixir','hex','item','win','lose']){
  channels[name]=[0,1].map(()=>{
    const a=new Audio('./audio/'+name+'.wav')
    a.setAttribute('playsinline','')
    a.preload='auto'
    a.volume=.58
    return a
  })
}
function playTrack(a,done){
  try{
    const pending=a.play()
    if(pending && pending.then) pending.then(done,()=>{})
  }catch(_){}
}
function unlock(){
  if(!profile || sleeping)return
  if(!profile.musicOff && bgm.paused){
    bgm.volume=.68
    playTrack(bgm,()=>{if(!bgm.paused)started=true})
  }
  if(profile.sfxOff)return
  // Prime individual media elements in the gesture, even on WebKit.
  Object.keys(channels).forEach(name=>channels[name].forEach(a=>{
    if(a.readyForUse || !a.paused)return
    a.muted=true
    playTrack(a,()=>{
      a.readyForUse=true
      if(a.muted){a.pause();a.currentTime=0;a.muted=false}
    })
  }))
}
function sound(name){
  if(sleeping || !profile || profile.sfxOff)return
  const pool=channels[name==='crit'?'hex':name==='tension'?'glass':name]||channels.item
  const a=pool.find(ch=>ch.paused || ch.muted)||pool[0]
  a.muted=false
  a.currentTime=0
  playTrack(a,()=>{a.readyForUse=true})
}
function mix(){
  if(sleeping || profile.musicOff)bgm.pause()
  if(sleeping || profile.sfxOff)Object.keys(channels).forEach(k=>channels[k].forEach(a=>a.pause()))
}
function buzz(){
  const now=performance.now()
  if(profile.hapticOff || now-lastBuzz<70)return
  lastBuzz=now
  optional('vibrateShort',9500,{type:'light'})
}
for(const event of ['touchstart','touchend','pointerdown','click','keydown'])
  document.addEventListener(event,unlock,true)
function suspend(hidden){
  if(sleeping===hidden || !profile)return
  sleeping=hidden
  liftClock=0
  if(hidden){
    resumed=started && !bgm.paused
    mix()
    cancelAnimationFrame(frame)
    keep(false)
  }else{
    if(resumed)unlock()
    refreshDay()
    measureWindow()
    keep(!!run && run.phase!=='END')
    last=performance.now()
    frame=requestAnimationFrame(tick)
  }
}
document.addEventListener('visibilitychange',()=>suspend(document.hidden))
window.addEventListener('pagehide',()=>suspend(true))
window.addEventListener('pageshow',()=>suspend(document.hidden))
