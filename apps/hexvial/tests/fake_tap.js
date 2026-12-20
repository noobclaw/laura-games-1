const stats=window.stats={creates:0,destroys:0,attempts:0,loads:0,saves:0,rooms:[],messages:[],end:true}
let error,closeAd
const channel=new BroadcastChannel('hexvial-mock')
const manager={
  onMemberJoin(fn){stats.memberListener=fn},
  offMemberJoin(fn){stats.removed=fn===stats.memberListener;delete stats.memberListener},
  onMessage(fn){channel.onmessage=e=>fn(e.data)},
  offMessage(){channel.onmessage=null},
  onDisconnect(fn){window.disconnect=fn},
  createRoom(o){stats.rooms.push('create');o.success({roomId:'12346041'})},
  joinRoom(o){stats.rooms.push('join');o.success({roomId:o.roomId})},
  matchRoom(o){stats.rooms.push('match');o.success({roomId:'Room_A-4321'})},
  leaveRoom(o){o.success()},
  sendMessage(o){stats.messages.push({at:performance.now(),data:JSON.parse(o.message)});channel.postMessage({message:o.message});o.success()}
}
window.tap={
 login(o){stats.login=true;o.success({code:'ok'})},
 getUserInfo(o){stats.denied=true;o.fail({errCode:1})},
 getOnlineBattleManager(){return manager},
 getStorageSync(k){return stats[k]},
 setStorageSync(k,data){stats.saves++;stats[k]=data},
 createRewardedVideoAd(options) {
   stats.creates++
   stats.options=options
   return {
     onError(fn){error=fn},onClose(fn){closeAd=fn},destroy(){stats.destroys++},
     load(){stats.loads++;return Promise.resolve()},
     show(){
       if(++stats.attempts===1){
         error({errCode:'2004'})
         return Promise.reject(Error('no fill'))
       }
       setTimeout(()=>closeAd({isEnded:stats.end}),45)
       return Promise.resolve()
     }
   }
 }
}
