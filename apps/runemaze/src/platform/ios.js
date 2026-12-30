const BUILD_MODE='buyout'
const send=message=>window.webkit?.messageHandlers?.runemaze?.postMessage(message)
platformInit=()=>{
 window.__runemazeStore=data=>{
  transaction(flags,{type:'status',verified:data.entitled})
  pending=!!data.busy;storePrice=data.price||''
  if(!pending&&data.event){
   if(data.event==='cancelled')get('toast').textContent=''
   else if(data.event==='nothing')toast(tr('restoreEmpty'))
   else if(data.entitled){
    toast(tr('unlockOK'));sound('unlockOK');platformHaptic('heavy')
   }else if(data.event==='pending')toast(tr('pending'))
   else invalid('failed')
  }
  if(flags.owned&&modal==='unlock')modal=''
  renderUI()
 }
 send({type:'storeInit'});send({type:'ready'})
}
platformHaptic=style=>{if(PLATFORM==='ios'&&!profile.reduced)send({type:'haptic',style})}
platformReview=()=>send({type:'review'})
platformShare=png=>{
 if(!window.webkit?.messageHandlers?.runemaze)return false
 send({type:'share',png:png.split(',')[1]});return true
}
rateLink=()=>btn('rate')
storeSettings=()=>btn('restore',tr('restore'),'',pending)
storePanel=()=>'<section id="showcase"><b>✦ '+tr('trial')+'</b><div>'+
 ['railgun','tempest','cauldron','prism','blade'].map(k=>'<span>'+img(k)+tr(k)+'</span>').join('')+
 '</div></section>'+
 [1,2,3].map(n=>'<div class="realm">'+img(bosses[n])+'<span>'+tr('chapter'+n)+'<small>'+tr('biome'+n)+'</small></span></div>').join('')+
 '<div class="perks">'+['bram','lyra','heroic','mythic','daily','endless'].map((k,i)=>
  '<span><b>'+['⚒','✧','♜','♛','◈','∞'][i]+'</b>'+tr(k)+'</span>').join('')+'</div>'+
 btn('purchase',tr('unlock')+(storePrice?' · '+storePrice:'')+'<small>'+tr('once')+'</small>','primary buy',pending)+storeSettings()
platformAction=id=>{
 if(!['purchase','restore','rate'].includes(id))return
 if(!window.webkit?.messageHandlers?.runemaze)return invalid('failed')
 send({type:id})
}
