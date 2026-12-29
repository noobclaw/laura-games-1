let audio,musicBus,sfxBus,beat=0,nextNote=0
function levels(){
 if(!audio)return
 musicBus.gain.setTargetAtTime(profile.music*.00084,audio.currentTime,.04)
 sfxBus.gain.setTargetAtTime(profile.sfx*.0014,audio.currentTime,.03)
}
function wake(){
 if(!window.AudioContext)return
 if(!audio){
  audio=new AudioContext()
  musicBus=audio.createGain();sfxBus=audio.createGain()
  musicBus.connect(audio.destination);sfxBus.connect(audio.destination);levels()
 }
 if(audio.state==='suspended'&&!document.hidden)audio.resume().catch(()=>{})
}
function tone(hz,end,seconds,bus,volume,type='sine',attack=.014){
 const osc=audio.createOscillator(),env=audio.createGain(),now=audio.currentTime
 osc.type=type;osc.frequency.value=hz;osc.frequency.exponentialRampToValueAtTime(end,now+seconds)
 env.gain.setValueAtTime(.0001,now);env.gain.linearRampToValueAtTime(volume,now+attack)
 env.gain.exponentialRampToValueAtTime(.0001,now+seconds)
 osc.connect(env);env.connect(bus);osc.start();osc.stop(now+seconds)
 osc.onended=()=>{osc.disconnect();env.disconnect()}
}
function music(){
 if(!audio||audio.state!=='running'||audio.currentTime<nextNote)return
 nextNote=audio.currentTime+.62
 let root=[110,130.81,98,146.83,87.31][floor(beat/8)%5]
 if(!(beat%4))for(let n of [1,1.501,2.004])tone(root*n,root*n*1.002,4,musicBus,.36,'sine',.67)
 let hz=root*[3,4,6,3,4.5,2,5,6][beat%8]
 tone(hz,hz*.998,1.94,musicBus,.17,'triangle',.15);beat++
}
let grain
function noise(hz,end,seconds,volume){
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
 src.connect(filter).connect(env).connect(sfxBus)
 src.start(now,Math.random()*.3);src.stop(now+seconds)
 src.onended=()=>{src.disconnect();filter.disconnect();env.disconnect()}
}
const sounded=new Map()
function sound(k){
 if(!audio||audio.state!=='running'||audio.currentTime-sounded.get(k)<.085)return
 sounded.set(k,audio.currentTime)
 const note=(hz,end,d,v=.32,type='triangle',attack=.009)=>tone(hz,end,d,sfxBus,v,type,attack)
 switch(k){
  case 'click':note(560,810,.13);break
  case 'spark':noise(6100,1300,.067,.8);note(741,154,.11);break
  case 'solar':noise(340,1790,.38,.74);noise(720,144,.28,.58);break
  case 'frost':for(const f of [1240,1860,2492])note(f,f*1.01,.72,.19,'sine');break
  case 'arc':case 'tempest':noise(7400,550,.18,.7);note(1910,181,.126,.17,'sawtooth');break
  case 'prism':note(710,1120,.14,.17,'sine');break
  case 'blade':noise(3900,800,.23,.37);note(1200,420,.21,.24);break
  case 'cauldron':note(221,522,.18,.19);noise(1600,395,.3,.3);break
  case 'lock':note(86,1350,.23,.5,'triangle',.2);break
  case 'railgun':note(173,31,.84,.98,'sine');noise(5600,75,.57,.9);break
  case 'drop':noise(1150,89,.23,.95);note(158,56,.22,.68);break
  case 'caldera':case 'blight':case 'impact':case 'burst':
   note(k==='blight'?240:148,42,.48,.74);noise(700,80,.39,.8);break
  case 'boss':case 'charge':case 'rally':case 'boss_leak':case 'leak':
   for(const n of [1,1.5,2.01])note(92*n,(k==='boss_leak'?49:119)*n,1.35,.39,'sawtooth',.14)
   if(k==='boss_leak'){note(940,110,1.2,.66);note(100,32,1.6,.92,'sine')}
   break
  case 'death':case 'coin':note(1380,1392,.21,.18,'sine');note(2070,2090,.32,.12,'sine',.04);break
  case 'fusion':case 'win':case 'draft':
   for(const n of k==='fusion'?[1,1.25,1.5]:[1,1.25,1.5,2]){
    const f=(k==='fusion'?523:k==='win'?392:330)*n
    note(f,f*1.002,1.5,.36,'sine',.018+(n-1)*.23)
   }
 }
}
document.addEventListener('visibilitychange',()=>{
 if(document.hidden)audio?.suspend()
 else wakeIfActive()
})
function wakeIfActive(){if(audio&&!adActive())wake()}
