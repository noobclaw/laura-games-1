export function instruments(game) {
  const bank = {}
  let music, visible=false, playing=false
  function player(name) {
    const audio = new Audio('audio/'+name+'.mp3')
    audio.loop = name==='bgm'
    return audio
  }
  function play(audio, failed) {
    try {
      const task=audio.play()
      if(task?.catch) task.catch(failed)
    } catch(error) { failed(error) }
  }
  function mix(show=visible) {
    visible=show
    const p=game.p
    if(!visible || p.musicOff || !p.music) {
      music?.pause()
      playing=false
    } else {
      if(!music) music=player('bgm')
      music.volume=p.music/100
      if(!playing) {
        playing=true
        play(music,()=>{playing=false})
      }
    }
    if(!visible || p.sfxOff) for(const name in bank) for(const audio of bank[name]) audio.pause()
  }
  function cue(name) {
    if(!visible || game.p.sfxOff || !game.p.sfx) return
    const pool=bank[name] || (bank[name]=[player(name),player(name)])
    const voice=pool.shift()
    pool.push(voice)
    voice.pause()
    voice.currentTime=0
    voice.volume=game.p.sfx/100
    play(voice,err=>console.warn('音效暂不可用',name,err))
  }
  return {mix,cue}
}
