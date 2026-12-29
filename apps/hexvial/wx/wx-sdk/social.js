export function socialService(title,summary) {
  let club, visible=false, context
  function card(record) {
    return {title:'《'+title+'》'+(record.daily?'今日同题 · 一起来挑战':'连胜 '+record.best+' 场 · 来酒馆对决'),
      imageUrl:'art/share-banner.jpg'}
  }
  if(wx.showShareMenu) wx.showShareMenu({withShareTicket:true,menus:['shareAppMessage','shareTimeline']})
  if(wx.onShareAppMessage) wx.onShareAppMessage(()=>card(summary()))
  if(wx.onShareTimeline) wx.onShareTimeline(()=>card(summary()))
  try { context=wx.getOpenDataContext() } catch (_) {}
  function post(message) {
    if(context) context.postMessage(message)
  }
  function gameClub(show,style) {
    if(show===visible) return
    if(!show) {if(club) club.hide();visible=false;return}
    if(!wx.createGameClubButton) return
    try {
      if(!club) club=wx.createGameClubButton({type:'image',icon:'light',style})
      else Object.assign(club.style,style)
      club.show()
      visible=true
    } catch (_) {}
  }
  return {
    gameClub,post,
    board:context && context.canvas,
    shareRecord(record){if(wx.shareAppMessage) wx.shareAppMessage(card(record))},
    report(best,daily) {
      const update=()=>post({type:'refresh'})
      if(wx.setUserCloudStorage) wx.setUserCloudStorage({KVDataList:[
        {key:'bestStreak',value:String(best)}, {key:'dailyWins',value:String(daily)}
      ],success:update})
      else update()
    }
  }
}
