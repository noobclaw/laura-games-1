let sdk
platformInit=async()=>{
 try{
  const api=window.PokiSDK
  if(!api)return
  await api.init();sdk=api;sdk.gameLoadingFinished()
 }catch{}
}
platformPlaying=active=>{
 try{if(active)sdk?.gameplayStart();else sdk?.gameplayStop()}catch{}
}
async function showVideo(done){
 platformPlaying(false)
 let earned=false
 try{earned=await sdk?.rewardedBreak()===true}catch{}
 platformPlaying(true);done(earned)
}
