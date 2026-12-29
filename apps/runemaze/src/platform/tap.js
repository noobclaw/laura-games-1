let video=null,flight=null,cloudPending=false
platformSave=(data,key=storageKey)=>{
 if(cloudPending)return
 try{window.tap?.setStorage?.({key,data})}catch{}
}
function finishAd(ok,request=flight){
 if(!request||request!==flight)return
 clearTimeout(request.timer);flight=null;request.done(ok)
}
function adError(err){
 const code=Number(err?.errCode ?? err?.errno)
 if(!flight)return
 // During a show attempt only its promise owns the retry.
 if(flight.open)finishAd(false)
 else flight.errorCode=code
}
function showVideo(done){
 if(flight||!video)return done(false)
 const request=flight={done,open:false}
 request.timer=setTimeout(()=>finishAd(false,request),120000)
 try{
  video.show().catch(()=>{
   if(request!==flight)return
   delete request.errorCode
   return video.load().then(()=>request===flight&&video.show())
  }).then(()=>{
   if('errorCode' in request)finishAd(false,request)
   else request.open=true
  }).catch(()=>finishAd(false,request))
 }catch{finishAd(false,request)}
}
platformInit=()=>{
 try{
  video=window.tap?.createRewardedVideoAd?.({orientation:'portrait'})
  video?.onClose(res=>finishAd(res?.isEnded===true))
  video?.onError(adError)
 }catch{video=null}
 if(!window.tap?.getStorage)return
 cloudPending=true
 const finish=()=>{
  cloudPending=false
  save()
  if(!practice)renderUI()
 }
 try{
  window.tap?.getStorage({key:storageKey,success(res){
   const data=res?.data
   const cloud=readSave(typeof data==='string'?data:JSON.stringify(data))
   const target=savedProfile||profile
   for(const k of ['stage','best','sparks','seals'])target[k]=Math.max(target[k],cloud[k])
   for(const k in target.talents)target.talents[k]=Math.max(target.talents[k],cloud.talents[k])
   target.tutorial||=cloud.tutorial
   finish()
  },fail:finish})
 }catch{finish()}
}
