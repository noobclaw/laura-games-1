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
let lastSound=-1
function sound(k){
 if(!audio||audio.state!=='running')return
 if(k==='click')return tone(560,810,.13,sfxBus,.55)
 if(k==='drop'||k==='impact'||k==='death')return tone(165,37,.34,sfxBus,.59,'triangle')
 if(k==='win'||k==='draft'){for(let n of [1,1.25,1.5,2])tone(330*n,331*n,1.7,sfxBus,.36,'sine',n*.16);return}
 if(audio.currentTime-lastSound<.09)return
 lastSound=audio.currentTime
 tone(k==='frost'?1460:k==='solar'?190:630,84,.22,sfxBus,.22,'triangle')
}
document.addEventListener('visibilitychange',()=>{
 if(document.hidden)audio?.suspend()
 else wakeIfActive()
})
function wakeIfActive(){if(audio&&!adActive())wake()}
