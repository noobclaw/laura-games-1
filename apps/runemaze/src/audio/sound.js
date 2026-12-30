let audio,musicBus,sfxBus,wetBus,pans,beat=0,nextNote=0
function levels(){
 if(!audio)return
 musicBus.gain.setTargetAtTime(profile.music*.00084,audio.currentTime,.04)
 for(const bus of [wetBus,sfxBus])bus.gain.setTargetAtTime(profile.sfx*.0014,audio.currentTime,.03)
}
function wake(){
 if(!window.AudioContext)return
 if(!audio){
  audio=new AudioContext()
  musicBus=audio.createGain();sfxBus=audio.createGain()
  const limiter=audio.createDynamicsCompressor()
  limiter.threshold.value=-12;limiter.knee.value=8;limiter.ratio.value=14
  limiter.attack.value=.003;limiter.release.value=.18
  const delay=audio.createDelay(),feedback=audio.createGain(),sendFX=audio.createGain(),filter=audio.createBiquadFilter()
  delay.delayTime.value=.213;feedback.gain.value=.27;sendFX.gain.value=.14;filter.frequency.value=2400
  delay.connect(filter).connect(feedback).connect(delay)
  filter.connect(limiter);sendFX.connect(delay)
  wetBus=audio.createGain()
  wetBus.connect(sendFX)
  for(const bus of [musicBus,sfxBus,wetBus]){bus.connect(limiter);bus.gain.value=0}
  // Fixed stereo bins for each routing path. No audio graph growth during combat.
  pans=[sfxBus,wetBus].map(out=>[-.6,-.3,0,.3,.6].map(pan=>{
   if(!audio.createStereoPanner||!pan)return out
   const node=audio.createStereoPanner()
   node.pan.value=pan;node.connect(out);return node
  }))
  limiter.connect(audio.destination);levels()
 }
 if(audio.state==='suspended'&&!document.hidden)audio.resume().catch(()=>{})
}
function tone(hz,end,seconds,bus,volume,type='sine',attack=.014,now=audio.currentTime){
 const osc=audio.createOscillator(),env=audio.createGain()
 osc.type=type;osc.frequency.value=hz;osc.frequency.exponentialRampToValueAtTime(end,now+seconds)
 env.gain.setValueAtTime(.0001,now);env.gain.linearRampToValueAtTime(volume,now+attack)
 env.gain.exponentialRampToValueAtTime(.0001,now+seconds)
 osc.connect(env);env.connect(bus);osc.start(now);osc.stop(now+seconds)
 osc.onended=()=>{osc.disconnect();env.disconnect()}
}
// Scale degrees and four-bar roots for each realm.
const modes=[
 [146.83,[0,2,3,5,7,9,10],[0,3,6,0],92,[7,4,9,11,4,7,6,2]],
 [130.81,[0,2,4,6,7,9,11],[0,1,4,1],74,[11,13,9,6,7,11,4,9]],
 [123.47,[0,1,3,5,7,8,10],[0,1,5,3],83,[4,5,7,4,8,7,5,1]],
 [110,[0,2,3,5,7,8,11],[0,5,3,4],108,[0,7,4,2,6,4,7,9]]
]
let intensity=0
function music(){
 if(!audio||audio.state!=='running'||audio.currentTime+.08<nextNote)return
 const [base,scale,chords,bpm,motif]=modes[s?.chapter||0]
 const degree=chords[floor(beat/8)%4],step=beat%8
 const freq=n=>base*2**(floor((n+degree)/7)+scale[(n+degree)%7]/12)
 const when=max(nextNote,audio.currentTime)
 const target=s?.phase==='wave'&&!modal?(s.bossWave?1:.76):0
 intensity+=(target-intensity)*.18
 nextNote=when+30/(bpm+14*intensity)
 if(!step)for(const n of [0,2,4])tone(freq(n),freq(n)*1.002,280/bpm,musicBus,.22-.09*intensity,'sine',.55,when)
 if(step%2===0||intensity>.3){
  const hz=freq(motif[step])
  tone(hz,hz*.998,1.62,musicBus,.19,'triangle',.052,when)
 }
 if(intensity>.02){
  const low=freq(step===6?4:0)/2
  tone(low,low,.46,musicBus,.54*intensity,'triangle',.035,when)
  if(step%2===0)tone(122,43,.26,musicBus,.61*intensity,'sine',.005,when)
 }
 beat++
}
let grain
function hiss(bus,hz,end,seconds,volume){
 if(!grain){
  grain=audio.createBuffer(1,audio.sampleRate,audio.sampleRate)
  const samples=grain.getChannelData(0)
  for(let i=0;i<samples.length;i++)samples[i]=Math.random()*2-1
 }
 const src=audio.createBufferSource(),filter=audio.createBiquadFilter(),env=audio.createGain(),now=audio.currentTime
 src.buffer=grain;filter.type='bandpass'
 filter.frequency.setValueAtTime(hz,now);filter.frequency.exponentialRampToValueAtTime(end,now+seconds)
 env.gain.setValueAtTime(.0001,now);env.gain.linearRampToValueAtTime(volume,now+.009)
 env.gain.exponentialRampToValueAtTime(.0001,now+seconds)
 src.connect(filter).connect(env).connect(bus)
 src.start(now,Math.random()*.3);src.stop(now+seconds)
 src.onended=()=>{src.disconnect();filter.disconnect();env.disconnect()}
}
const wetCues=new Set(['win','loss','fusion','draft','boss','meteor','surge','railgun','frost','reaction'])
const sounded=new Map()
function sound(k,x=4){
 if(!audio||audio.state!=='running'||audio.currentTime-sounded.get(k)<(k==='solar'?.2:.085))return
 sounded.set(k,audio.currentTime)
 const bus=pans[Number(wetCues.has(k))][max(0,min(4,Math.round(x/2)))]
 const jitter=()=>.92+Math.random()*.16
 const musical=['win','loss','unlockOK','wave','draft','fusion'].includes(k)
 const pitch=musical?1:jitter(),volume=musical?1:jitter()
 const note=(hz,end,d,v=.32,type='triangle',attack=.009,delay=0)=>tone(hz*pitch,end*pitch,d,bus,v*volume,type,attack,audio.currentTime+delay)
 const noise=(a,b,d,v)=>hiss(bus,a*pitch,b*pitch,d,v*volume)
 const chime=(notes,delay=.073,v=.32)=>notes.forEach((f,i)=>note(f,f*1.002,.73,v,'sine',.008,i*delay))
 switch(k){
  case 'undo':note(820,420,.16);note(410,290,.15,.23,'sine',.005,.08);break
  case 'error':note(192,131,.12,.36);note(147,93,.16,.33,'triangle',.006,.09);break
  case 'unlockOK':chime([523,784,1046,1318,1568,2093],.084,.44);note(262,262,1.25,.36,'sine');break
  case 'click':note(560,810,.13);break
  case 'spark':noise(6100,1300,.067,.8);note(741,154,.11);break
  case 'solar':noise(310,1210,.24,.52);noise(620,134,.2,.47);break
  case 'frost':for(const f of [1240,1860,2492])note(f,f*1.01,.72,.19,'sine');break
  case 'tempest':note(114,36,.67,.75,'sine');noise(450,70,.65,.84);noise(7600,550,.32,.85);break
  case 'arc':noise(7400,550,.18,.7);note(1910,181,.126,.17,'sawtooth');break
  case 'prism':note(710,1120,.14,.17,'sine');break
  case 'blade':noise(3900,800,.23,.37);note(1200,420,.21,.24);break
  case 'cauldron':note(221,522,.18,.19);noise(1600,395,.3,.3);break
  case 'lock':note(86,1350,.23,.5,'triangle',.2);break
  case 'railgun':note(173,31,.84,.98,'sine');noise(5600,75,.57,.9);break
  case 'drop':noise(1150,89,.23,.95);note(158,56,.22,.68);break
  case 'hit':noise(1240,460,.07,.19);break
  case 'crit':note(188,62,.23,.6);chime([1397,2093],.04,.21);break
  case 'reaction':noise(2400,125,.4,.65);note(196,43,.57,.83,'sine');chime([620,930],.055,.17);break
  case 'upgrade':noise(6400,710,.26,.89);chime([440,1162,1759],.029);break
  case 'sell':case 'treasure':chime([1046,1568,2093,2637],.054);break
  case 'rotate':note(930,260,.08);noise(4500,410,.095,.45);break
  case 'reroll':noise(270,2700,.23,.72);noise(1400,260,.28,.57);break
  case 'wave':for(const f of [110,165,220])note(f*.83,f,.97,.22,'sawtooth',.11);break
  case 'meteor':note(700,49,.48,.79);note(148,30,.86,1,'sine',.018,.32);noise(4800,90,.69,.84);break
  case 'surge':noise(550,4100,.54,.61);chime([622,932,1245,1865],.054);break
  case 'heal':chime([784,1046,1319],.086,.18);break
  case 'pulse':note(320,60,.77,.87);chime([1865,1568,1245,932],.07);break
  case 'fission':case 'splash':noise(2540,220,.34,.74);chime([311,392,622],.043);break
  case 'blink':note(1200,313,.16);break
  case 'loss':chime([392,311,294,196],.28,.48);note(98,73,1.91,.53,'triangle',.34);break
  case 'beacon':chime([659,988,1318],.093,.2);break
  case 'blight':note(260,670,.18,.41);noise(1200,430,.3,.42);break
  case 'caldera':note(220,54,.64,.74);noise(1200,90,.53,.78);break
  case 'impact':case 'burst':
   note(148,42,.48,.74);noise(700,80,.39,.8);break
  case 'boss':case 'charge':case 'rally':case 'boss_leak':
   for(const n of [1,1.5,2.01])note(92*n,(k==='boss_leak'?49:119)*n,1.35,.39,'sawtooth',.14)
   if(k==='boss_leak'){note(940,110,1.2,.66);note(100,32,1.6,.92,'sine')}
   break
  case 'leak':note(360,144,.45,.42);note(216,108,.37,.32,'sine',.01,.11);break
  case 'death':case 'coin':note(1380,1392,.21,.18,'sine');note(2070,2090,.32,.12,'sine',.04);break
  case 'win':chime([392,494,587,784,988,1175],.117,.48);note(196,196,1.64,.44);break
  case 'fusion':case 'draft':
   for(const n of k==='fusion'?[1,1.25,1.5]:[1,1.25,1.5,2]){
    const f=(k==='fusion'?523:330)*n
    note(f,f*1.002,1.5,.36,'sine',.018+(n-1)*.23)
   }
 }
}
document.addEventListener('visibilitychange',()=>{
 if(document.hidden)audio?.suspend()
 else wakeIfActive()
})
function wakeIfActive(){if(audio&&!adActive())wake()}
