export function orchestra(settings) {
  let ctx,notes,music,fx,noise,next=0,beat=0
  let platformMuted=false, paused=false
  const isMuted=()=>platformMuted || paused || document.hidden || (settings().musicOff && settings().sfxOff)===true
  function syncContext() {
    if(!ctx)return
    mix()
    if(platformMuted || paused || document.hidden) ctx.suspend().catch(()=>{})
    else ctx.resume().catch(()=>{})
  }
  function setPlatformMute(value) {
    if(platformMuted!==value) {platformMuted=value;syncContext()}
  }
  function setPaused(value) {
    if(paused!==value) {paused=value;syncContext()}
  }
  const roots=[146.83,116.54,130.81,110],ratios=[1,1.5,2,2.4,3,2,1.5,2.4]
  function mix() {
    if(!ctx) return
    if(platformMuted || paused || document.hidden) {
      for(const bus of [music,fx]) {
        bus.gain.cancelScheduledValues(ctx.currentTime)
        bus.gain.value=0
      }
      return
    }
    const p=settings()
    music.gain.setTargetAtTime(p.musicOff?0:p.music/100,ctx.currentTime,.02)
    fx.gain.setTargetAtTime(p.sfxOff?0:p.sfx/100,ctx.currentTime,.02)
  }
  function unlock() {
    const AC=window.AudioContext||window.webkitAudioContext
    if(!AC) return
    if(!ctx) {
      ctx=new AC()
      noise=ctx.createBuffer(1,ctx.sampleRate,ctx.sampleRate)
      const samples=noise.getChannelData(0)
      for(let i=0;i<samples.length;i++) samples[i]=Math.random()*2-1
      notes=ctx.createDynamicsCompressor()
      notes.threshold.value=-15
      notes.knee.value=12
      notes.ratio.value=5
      notes.connect(ctx.destination)
      music=ctx.createGain()
      fx=ctx.createGain()
      music.connect(notes)
      fx.connect(notes)
      mix()
      if(platformMuted || paused || document.hidden) ctx.suspend().catch(()=>{})
    }
    if(!platformMuted && !paused && !document.hidden && ctx.state!=='running') ctx.resume().catch(()=>{})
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
  function air(t,len,vol,type,hz,end=hz,q=.8,attack=.004) {
    const source=ctx.createBufferSource(),filter=ctx.createBiquadFilter(),gain=ctx.createGain()
    source.buffer=noise
    filter.type=type
    filter.Q.value=q
    filter.frequency.setValueAtTime(hz,t)
    filter.frequency.exponentialRampToValueAtTime(end,t+len)
    gain.gain.setValueAtTime(.0001,t)
    gain.gain.exponentialRampToValueAtTime(vol,t+attack)
    gain.gain.exponentialRampToValueAtTime(.0001,t+len)
    source.connect(filter)
    filter.connect(gain)
    gain.connect(fx)
    source.start(t,Math.random()*(1-len),len)
  }
  function pulse(bus,t,vol,gap) {
    tone(bus,74,t,.19,vol,'sine',50,.014)
    tone(bus,87,t+gap,.14,vol*.72,'sine',50,.009)
    tone(bus,148,t,.11,vol*.18,'triangle',100)
  }
  function tick(tense,critical) {
    if(!ctx || isMuted() || ctx.state!=='running'||ctx.currentTime+.12<next) return
    next=Math.max(ctx.currentTime,next)
    const root=roots[Math.floor(beat/8)%4]
    const f=root*ratios[beat%8]
    tone(music,f,next,1.65,.09,'triangle')
    tone(music,2*f,next,.45,.024)
    if(beat%8===0) for(const r of [1,1.5,2]) tone(music,root*r/2,next,4,.085,'sine',root*r/2,.45)
    if(tense && critical) {
      pulse(music,next,.21,.105)
      tone(music,58,next,.27,.18,'sine',35)
    } else if(tense && beat%2===0) pulse(music,next,.14,.14)
    beat++
    next+=.39
  }
  const scores={click:[470,720],bell:[784,1570,2354],glass:[1244,1865],
    elixir:[523,659,784,1047],ice:[2093,1976,1397,1175],
    ward:[659,988,1318,1976],win:[294,440,587,698,880,1175]}
  function sound(name) {
    if(!ctx || isMuted() || settings().sfxOff)return
    const t=ctx.currentTime
    if(name==='seal') {
      for(let i=0;i<3;i++) air(t+i*.087,.10,.14,'bandpass',3700,1100,2)
      air(t+.32,.15,.49,'lowpass',2100,140)
      tone(fx,175,t+.32,.37,.51,'triangle',46,.003)
      tone(fx,1175,t+.37,.6,.09)
      return
    }
    if(name==='lock') {
      for(const offset of [0,.062,.096]) {
        air(t+offset,.09,.42,'highpass',3100)
        for(const hz of [946,1707,2830]) tone(fx,hz,t+offset,.29,.08,'sine',hz*.89,.002)
      }
      tone(fx,108,t+.10,.79,.68,'sine',29,.004)
      return
    }
    if(name==='tension') {
      const speed=settings().motion?.36:1
      pulse(fx,t,.29,.16*speed)
      pulse(fx,t+.40*speed,.36,.11*speed)
      tone(fx,98,t,.72*speed,.088,'triangle',193,.60*speed)
      air(t,.72*speed,.15,'bandpass',235,1900,2,.62*speed)
      return
    }
    if(name==='hex'||name==='crit') {
      const heavy=name==='crit'
      tone(fx,heavy?40:52,t,heavy?.95:.65,.58,'sine',32,.006)
      tone(fx,165,t,.31,.23,'triangle',49,.003)
      air(t,heavy?.86:.58,.86,'bandpass',1750,110,.65)
      for(let i=0;i<(heavy?10:6);i++) {
        const at=t+.016+i*.026,hz=1460+(i*1301)%3700
        tone(fx,hz,at,.22,.048,'sine',hz*.93,.002)
        air(at,.052,.11,'highpass',3700)
      }
      if(heavy) {
        tone(fx,92,t+.11,.52,.34,'sine',40)
        air(t+.08,.48,.42,'bandpass',480,5400,2.6,.06)
      }
      return
    }
    if(name==='elixir'||name==='cork') {
      tone(fx,176,t,.095,.29,'sine',724,.004)
      tone(fx,574,t+.012,.13,.105,'triangle',151)
      air(t,.071,.28,'bandpass',2300,760)
      if(name==='cork') {
        air(t+.09,.54,.21,'bandpass',350,980,1.3,.08)
        for(let i=0;i<4;i++)tone(fx,135+i*19,t+.09+i*.105,.108,.14,'sine',390+i*48)
        return
      }
      air(t+.045,.76,.062,'highpass',6600,3700,.7,.085)
      for(let i=0;i<6;i++)tone(fx,570+i*76,t+.08+i*.058,.082,.048,'sine',1350+i*154)
    }
    if(name==='catalyst') {
      air(t,.62,.52,'bandpass',210,4500,1.1,.19)
      tone(fx,196,t,.49,.13,'triangle',988,.22)
      tone(fx,1568,t+.18,.54,.075)
      return
    }
    if(name==='ice') {
      air(t,.1,.21,'highpass',2800)
      tone(fx,703,t,.15,.16,'triangle',465,.003)
    }
    if(name==='ward') {
      tone(fx,329.63,t,1.25,.18)
      tone(fx,661,t+.03,1.15,.066)
    }
    const click=name==='click',bell=name==='bell'
    scores[name].forEach((f,i)=>tone(fx,f,t+i*(bell?.004:click?.018:.065),
      click?.095:bell?1.65:.85,.115/(i+1)))
  }
  document.addEventListener('visibilitychange',syncContext)
  return {unlock,mix,tick,sound,setPlatformMute,setPaused,isMuted}
}
