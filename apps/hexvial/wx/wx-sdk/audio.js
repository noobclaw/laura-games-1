export function soundBank(settings) {
  const pool = new Map()
  let music, hidden=false, ad=false, playing=false, started=false
  function create(name,loop) {
    if (!wx.createInnerAudioContext) return null
    const a=wx.createInnerAudioContext()
    a.loop=loop
    a.src='audio/'+name+'.mp3'
    if(a.onError) a.onError(()=>{if(loop) playing=false})
    return a
  }
  if(wx.setInnerAudioOption) wx.setInnerAudioOption({obeyMuteSwitch:true})
  function mix() {
    const p=settings(), on=started&&!hidden&&!ad&&!p.musicOff&&p.music>0
    if(on && !music) music=create('bgm',true)
    if(music) {
      music.volume=p.music/100
      if(on!==playing) {playing=on; if(on) music.play(); else music.pause()}
    }
    for(const a of pool.values()) {
      a.volume=p.sfx/100
      if(hidden||ad||p.sfxOff||!p.sfx) a.stop()
    }
  }
  function play(name) {
    if(!started){started=true;mix()}
    const p=settings()
    if(hidden||ad||p.sfxOff||!p.sfx||!wx.createInnerAudioContext) return
    // Keep each native player bound to its original source on iOS.
    let a=pool.get(name)
    if(!a){
      a=create(name,false)
      pool.set(name,a)
    }else{
      a.stop()
      if(a.seek) a.seek(0)
    }
    a.volume=p.sfx/100
    a.play()
  }
  wx.onHide(()=>{hidden=true;mix()})
  wx.onShow(()=>{hidden=false;mix()})
  return {play,mix,advertising(value){ad=value;mix()}}
}
