// Both seats replay only validated decisions. Animation transitions stay local.
function call(api,method,params) {
  return new Promise((resolve,reject)=>{
    const timer=setTimeout(()=>reject(Error(method)),15000)
    function success(r){clearTimeout(timer);resolve(r||{})}
    function fail(e){clearTimeout(timer);reject(e)}
    try {
      const r=api[method](Object.assign({},params,{success,fail}))
      if(r && typeof r.then==='function') r.then(success,fail)
    } catch(e){fail(e)}
  })
}
export function makeRoom(tap,events) {
  let m,roomId,seat,token,peer,seq=0,live=true,sending=false,timer,waiting,started=false
  const pending=[]
  let onMemberJoin
  function stop() {
    if(onMemberJoin && m.offMemberJoin) m.offMemberJoin(onMemberJoin)
    onMemberJoin=null
    live=false
    clearTimeout(timer)
    clearTimeout(waiting)
    pending.length=0
    if(m && m.offMessage) m.offMessage(receive)
    for(const event of ['Disconnect','RoomDismiss','MemberLeave']) if(m && m['off'+event]) m['off'+event](offline)
    if(m && m.leaveRoom && roomId) call(m,'leaveRoom',{roomId}).catch(()=>{})
  }
  function offline() {
    if(!live) return
    stop()
    events.offline()
  }
  async function drain() {
    if(!live || sending || !pending.length) return
    sending=true
    try {
      await call(m,'sendMessage',{roomId,message:JSON.stringify(pending.shift())})
      timer=setTimeout(()=>{sending=false;drain()},260)
    } catch (_) {offline()}
  }
  function send(data) {
    if(!live || !roomId || pending.length>=8) return false
    pending.push(Object.assign({sender:token},data))
    drain()
    return true
  }
  function receive(packet) {
    if(!live) return
    try {
      let d=packet.message||packet.data
      if(typeof d==='string') d=JSON.parse(d)
      if(!d || typeof d.sender!=='string' || !roomId || d.sender===token || (peer && peer!==d.sender)) return
      if(d.hello) {
        if(seat===undefined) seat=token<d.sender?0:1
        if(!started) {
          clearTimeout(waiting)
          peer=d.sender
          started=true
          send({hello:true})
          events.start(seat,[String(roomId)].concat([token,peer].sort()).join('-'))
        }
      } else if(started && Number.isInteger(d.emote) && d.emote>=0 && d.emote<4) events.emote(d.emote)
      else if(started && d.action && d.action.side===1-seat && d.seq===seq &&
        ['USE','DRINK','FORCE'].includes(d.action.type)) {
        seq++
        events.action(d.action)
      }
    } catch (_) {offline()}
  }
  async function open(kind,code) {
    try {
      if (!tap || !tap.getOnlineBattleManager) return offline()
      await call(tap,'login',{})
      if(tap.getUserInfo) call(tap,'getUserInfo',{}).catch(()=>{})
      if(!live) return
      m=tap.getOnlineBattleManager()
      m.onMessage(receive)
      if(m.onDisconnect) m.onDisconnect(offline)
      if(m.onRoomDismiss) m.onRoomDismiss(offline)
      if(m.onMemberLeave) m.onMemberLeave(offline)
      token=Array.from(crypto.getRandomValues(new Uint32Array(2)),n=>n.toString(36)).join('.')
      seat=kind==='create'?0:kind==='join'?1:undefined
      const options={maxMemberNum:2,maxPlayerNum:2}
      if(kind==='join') options.roomId=code
      if(kind==='create') options.roomId=String(1000+Math.floor(Math.random()*9000))
      const result=await call(m,kind+'Room',options)
      const room=result.roomInfo||result.room||result
      roomId=room.roomId||room.id||options.roomId
      if(!live) return stop()
      const id=String(roomId)
      if(!roomId || id.length<4 || id.length>32 || /[^a-zA-Z0-9_-]/.test(id)) return offline()
      waiting=setTimeout(offline,120000)
      events.wait(kind==='match'?'':String(roomId))
      if(m.onMemberJoin) {
        onMemberJoin=()=>send({hello:true})
        m.onMemberJoin(onMemberJoin)
      }
      send({hello:true})
    } catch (_) { offline() }
  }
  return {open,stop,emote(i){send({emote:i})},action(a){if(!send({seq,action:a})) return false;seq++;return true}}
}
