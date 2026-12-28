let watching=false
adActive=()=>watching
rewardButton=()=>s.boosted===s.wave?'':btn('boost','▶ '+tr('boost'))
function finishBoost(target,earned){
 if(!watching)return
 watching=false
 if(!document.hidden)wakeIfActive()
 if(earned&&target===s&&s.phase==='build'&&s.boosted!==s.wave){
  s.gold+=35;s.boosted=s.wave;save();toast('+35')
 }else toast(tr('failed'))
 renderUI()
}
platformAction=id=>{
 if(id!=='boost'||watching||s.boosted===s.wave)return
 watching=true;audio?.suspend()
 const target=s
 showVideo(ok=>finishBoost(target,ok))
}
