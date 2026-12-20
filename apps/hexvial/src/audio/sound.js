export function orchestra(settings) {
  let ctx,notes,music,fx,next=0,beat=0
  function mix() {
    if(!ctx) return
    const p=settings()
    music.gain.setTargetAtTime(p.musicOff?0:p.music/100,ctx.currentTime,.02)
    fx.gain.setTargetAtTime(p.sfxOff?0:p.sfx/100,ctx.currentTime,.02)
  }
  function unlock() {
    const AC=window.AudioContext||window.webkitAudioContext
    if(!AC) return
    if(!ctx) {
      ctx=new AC()
      notes=ctx.createDynamicsCompressor()
      notes.connect(ctx.destination)
      music=ctx.createGain()
      fx=ctx.createGain()
      music.connect(notes)
      fx.connect(notes)
      mix()
    }
    if(ctx.state!=='running') ctx.resume().catch(()=>{})
  }
  function tone(bus,f,t,len,vol,type='sine',end=f,attack=.009) {
    const wave=ctx.createOscillator(),g=ctx.createGain()
    wave.type=type
    wave.frequency.setValueAtTime(f,t)
    wave.frequency.exponentialRampToValueAtTime(end,t+len)
    g.gain.setValueAtTime(.0001,t)
    g.gain.exponentialRampToValueAtTime(vol,t+attack)
    g.gain.exponentialRampToValueAtTime(.0001,t+len)
    wave.connect(g)
    g.connect(bus)
    wave.start(t)
    wave.stop(t+len)
  }
  function tick() {
    if(!ctx || ctx.state!=='running'||ctx.currentTime+.12<next) return
    next=Math.max(ctx.currentTime,next)
    const root=[146.83,116.54,130.81,110][Math.floor(beat/8)%4]
    const ratios=[1,1.5,2,2.4,3,2,1.5,2.4]
    const f=root*ratios[beat%8]
    tone(music,f,next,1.65,.09,'triangle')
    tone(music,2*f,next,.45,.024)
    if(beat%8===0) for(const r of [1,1.5,2]) tone(music,root*r/2,next,4,.085,'sine',root*r/2,.45)
    beat++
    next+=.39
  }
  const scores={click:[470,720],bell:[784,1570,2354],glass:[1244,1865],pop:[280,565],
    heart:[90,76],elixir:[523,659,784,1047],hex:[116,87,55],ice:[2093,1976,1397,1175],
    ward:[659,988,1318],win:[294,440,587,698,880,1175]}
  function sound(name) {
    if(!ctx)return
    const low=name==='hex'||name==='heart'||name==='pop'
    const fast=name==='click'||name==='pop'
    scores[name].forEach((f,i)=>tone(fx,f,ctx.currentTime+i*(name==='heart'?.18:name==='bell'?.004:fast?.018:.065),
      fast?.095:name==='bell'?1.65:low?.42:.85,low?.24:.115/(i+1),low?'triangle':'sine',low?f*.45:f))
  }
  document.addEventListener('visibilitychange',()=>{
    if(ctx) (document.hidden?ctx.suspend():ctx.resume()).catch(()=>{})
  })
  return {unlock,mix,tick,sound}
}
