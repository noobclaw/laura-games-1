const BUILD_MODE='buyout'
const send=message=>window.webkit?.messageHandlers?.runemaze?.postMessage(message)
platformInit=()=>{
 window.__runemazeStore=data=>{
  transaction(flags,{type:'status',verified:data.entitled})
  pending=data.busy;storePrice=data.price
  if(!pending&&data.event)toast(tr(data.entitled?'unlockOK':data.event==='pending'?'pending':'failed'))
  if(flags.owned&&modal==='unlock')modal=''
  renderUI()
 }
 send({type:'storeInit'});send({type:'ready'})
}
platformReview=()=>send({type:'review'})
platformShare=png=>{
 if(!window.webkit?.messageHandlers?.runemaze)return false
 send({type:'share',png:png.split(',')[1]});return true
}
rateLink=()=>btn('rate')
storeSettings=()=>btn('restore',tr('restore'),'',pending)
storePanel=()=>'<p>'+tr('trial')+'</p><p>'+[1,2,3].map(n=>tr('chapter'+n)).join('<br>')+
 '<br>'+tr('bram')+' · '+tr('lyra')+'<br>'+tr('daily')+' · '+tr('endless')+'</p>'+btn('purchase',tr('unlock')+' · '+(storePrice||'$3.99'),'primary',pending)+storeSettings()
platformAction=id=>{
 if(!['purchase','restore','rate'].includes(id))return
 if(!window.webkit?.messageHandlers?.runemaze)return toast(tr('failed'))
 send({type:id})
}
