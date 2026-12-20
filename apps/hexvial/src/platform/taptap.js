import {makeRoom} from './taptap_online.js'
const tap=window.tap
let ad=null,flight=null
function finish(ok) {
  const current=flight
  flight=null
  if(current) {
    clearTimeout(current.timer)
    current.resolve(ok)
  }
}
function onError(err) {
  const code=Number(err && (err.errCode==null?err.errno:err.errCode))
  if (!flight) return
  flight.error=code
  // Until show resolves only its rejection owns retry. Ignore late no-fill callbacks.
  if (flight.phase==='showing' && code!==2004) finish(false)
}
if (tap && tap.createRewardedVideoAd) {
  try {
    const orientation=innerWidth>innerHeight?'landscape':'portrait'
    ad=tap.createRewardedVideoAd({orientation})
    ad.onClose(res=>{if(flight) finish(!!res && res.isEnded===true)})
    ad.onError(onError)
    Promise.resolve(ad.load()).catch(onError)
  } catch (_) {ad=null}
}
async function showVideo(f) {
  try {
    try {await ad.show()}
    catch (_) {
      if(flight!==f) return
      f.phase='retry'
      await ad.load()
      if(flight!==f) return
      await ad.show()
    }
    if(flight===f) f.phase='showing'
  } catch (_) {if(flight===f) finish(false)}
}
export const platform={
  cn:true,
  read(key){return tap && tap.getStorageSync && tap.getStorageSync(key)},
  write(key,value){if(tap && tap.setStorageSync) tap.setStorageSync(key,value)},
  reward() {
    if(!ad || flight) return Promise.resolve(false)
    return new Promise(resolve=>{
      flight={phase:'show1',resolve,timer:setTimeout(()=>finish(false),120000)}
      showVideo(flight)
    })
  },
  invite(code) { if(tap && tap.shareAppMessage) tap.shareAppMessage({title:'HexVial · '+code,query:'room='+code}) },
  room(events){return makeRoom(tap,events)}
}
