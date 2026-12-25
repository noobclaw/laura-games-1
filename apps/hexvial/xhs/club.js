// Claims use stable IDs. Keep the reward and receipt in the same profile write.
const guideKey='xhs_follow_guide_seen_v1'
const giftKey='xhs_follow_gift_claimed_v1'
let claiming=false,giftReadFailed=false,awaySince=null
const hasGift=p=>!!p && (p.followGiftClaimed===true || p[giftKey]===true)
function followAway(){
  if(modal==='follow' && !profile.followGiftClaimed && !claiming && awaySince===null)awaySince=Date.now()
}
function followBack(){
  if(document.hidden || awaySince===null)return
  const elapsed=Date.now()-awaySince
  awaySince=null
  if(elapsed>=1200)claimFollowGift()
}
window.addEventListener('blur',followAway)
window.addEventListener('focus',followBack)
document.addEventListener('visibilitychange',()=>document.hidden?followAway():followBack())
function creditGift(p){
  if(hasGift(p))return
  p.gold+=100
  p.supply++
  p.followGiftClaimed=p[giftKey]=true
}
async function claimFollowGift(){
  if(modal!=='follow' || claiming)return
  if(profile.followGiftClaimed)return
  awaySince=null
  if(!writable || giftReadFailed){
    overlay.querySelector('.intro').textContent='暂时无法读取领取记录，请重新打开后再试'
    return
  }
  claiming=true
  const btn=overlay.querySelector('[data-do=followGift]')
  btn.disabled=true
  btn.textContent='正在领取…'
  const stored=await save(true,creditGift)
  claiming=false
  if(stored){
    sound('elixir')
    render()
  }
  if(modal==='follow')clubPanel('follow',stored)
  if(stored){
    if(modal==='redeem')overlay.querySelector('.wallet').textContent=wallet()
    hint('🎉 感谢关注！100 炼金金币 + 下局随机道具 ×1 已到账')
  }
}
const benefits=[
  ['LAURA666','starter',120,'supply','下局随机道具 ×1'],
  ['LAURA888','dew',200,'life','满血续命甘露 ×1'],
  ['XHS2026','midnight',150,'night','限定暗夜金纹牌桌已启用'],
  ['VIP666','treasure',150,'rare','下局稀有遗物 ×1'],
  ['GIFT2026','purse',250,'','']
]
function credit(p,row){
  p.claims.push(row[1])
  p.gold+=row[2]
  if(row[3]==='night'){
    p.nightUnlocked=p.night=true
    p.brass=false
  }else if(row[3])p[row[3]]++
}
function restoreBenefits(p,source,other){
  function claimed(data,id){return data && Array.isArray(data.claims) && data.claims.includes(id)}
  p[guideKey]=source[guideKey]===true || !!(other && other[guideKey]===true)
  // A receipt is permanent even after spending the grant or switching devices.
  p.followGiftClaimed=p[giftKey]=hasGift(source) || hasGift(other)
  p.claims=benefits.map(row=>row[1]).filter(id=>claimed(source,id))
  p.nightUnlocked=p.claims.includes('midnight')
  p.night=p.nightUnlocked && source.night===true && !p.brass
  // On divergent offline saves, only add grants absent from the newer balance.
  for(const row of benefits)if(claimed(other,row[1]) && !p.claims.includes(row[1]))credit(p,row)
}
function wallet(){
  return '炼金金币 ◉ '+profile.gold+'　·　道具 ×'+profile.supply+'　甘露 ×'+profile.life+'　遗物 ×'+profile.rare
}
async function redeemCode(){
  const field=overlay.querySelector('input'),msg=overlay.querySelector('[role=status]')
  if(!field)return
  const code=field.value.trim().toUpperCase()
  const row=benefits.find(r=>r[0]===code)
  field.value=''
  if(!row || profile.claims.includes(row[1])){
    msg.className='denied'
    msg.textContent=!code?'请先输入兑换码':row?'该兑换码已领取，关注后切回自动领取 · 每个账号限一次':'兑换码错误，请核对后再试'
    return
  }
  credit(profile,row)
  const stored=save(true)
  render()
  sound('elixir')
  overlay.querySelector('.wallet').textContent=wallet()
  const text='兑换成功 · 炼金金币 +'+row[2]+(row[4]?' · '+row[4]:'')
  msg.className='received'
  msg.textContent=text
  if(!await stored && msg.textContent===text)msg.textContent+='（仅本次有效）'
}
const games=[
  ['🌿','收纳日子·治愈整理','50关强迫症治愈收纳'],
  ['🚜','暴走割草机·解压割草','3D满屏解压割草'],
  ['🎲','80亿分之10·人生模拟','开局随机投胎体验'],
  ['🔍','线索网格·每日推理','零瞎猜逻辑破案'],
  ['🧪','炼金魔药轮盘','暗夜酒馆心理博弈'],
  ['🎰','拉霸召唤军团','横屏滚轮微调肉鸽'],
  ['🎨','超级变色龙躲猫猫','涂鸦鸦游戏 · 横屏3D单机捉迷藏'],
  ['🕌','阿拉伯市集·大亨','横屏手绘异域经营']
]
const dock=document.createElement('aside')
function installDock(){
  dock.className='dock'
  dock.innerHTML=button('more','✦ 更多游戏')+button('follow','关注福利')
  document.body.insertBefore(dock,stage)
  overlay.addEventListener('keydown',e=>{
    if(overlay.className!=='club')return
    if(e.key==='Escape')popup('')
    if(e.key==='Enter' && e.target.tagName==='INPUT' && !e.isComposing)redeemCode()
    if(e.key==='Tab'){
      const all=overlay.querySelectorAll('input,button'),first=all[0],last=all[all.length-1]
      if(e.shiftKey?e.target===first:e.target===last){
        e.preventDefault()
        ;(e.shiftKey?last:first).focus()
      }
    }
  })
}
function arrow(){
  return '<div class="aim" aria-hidden="true"><div class="halo">···</div>'+
    '<svg class="arc" viewBox="0 0 210 172"><defs><linearGradient id="amber" x2="0" y2="1">'+
    '<stop stop-color="#fff29d"/><stop offset=".45" stop-color="#ffb231"/><stop offset="1" stop-color="#ff7014"/></linearGradient></defs>'+
    '<path d="M180 0 L199 59 L181 47 Q155 145 4 166 Q135 121 157 40 L136 44 Z" fill="url(#amber)" stroke="#ffeab2" stroke-width="2" stroke-linejoin="round"/></svg>'+
    '<strong>点右上角 ··· 就能关注</strong></div>'
}
function clubPanel(id,giftResult){
  overlay.className='club'
  const heading={follow:giftResult?'🎉 感谢关注！':'关注作者，福利先到',more:'更多游戏',redeem:'福利兑换码'}[id]
  let body=''
  if(id==='follow'){
    const claimed=profile.followGiftClaimed
    const intro=giftResult===false?'见面礼未保存，请稍后重试':giftResult?
      '<b class="received">100 炼金金币 + 下局随机道具 ×1 已到账</b><br>去主页简介还能领 5 组隐藏福利码～':
      claimed?'去作者主页找 5 组隐藏福利码，再领好礼':'100 炼金金币 + 下局随机道具 ×1<br>关注后切回自动领取 · 每个账号限一次'
    body='<p class="intro" role="status">'+intro+'</p>'+
      '<div class="perks">'+[['✨','新作首发','第一时间玩到'],['🎟️','主页放兑换码','不定时发福利码'],['🎁','关注就送','100金币+随机道具']].map(
        g=>'<div><span>'+g[0]+'</span> '+g[1]+'<small>'+g[2]+'</small></div>').join('')+'</div>'+
      '<div class="giftBalance">炼金金币 ◉ '+profile.gold+'　·　下局道具 ×'+profile.supply+'</div>'+
      button('followGift',claimed?'见面礼已领取':claiming?'正在领取…':'我已点右上角关注 · 领见面礼','amber',claimed || claiming)+
      '<div class="giftLinks">'+button('redeem','输入主页兑换码','later')+'·'+button('close','稍后关注','later')+'</div>'
  }else if(id==='more'){
    body='<div class="library">'+games.map((g,i)=>'<div class="book'+(i===4?' current':'')+'"><span>'+g[0]+'</span><div>'+
      g[1]+(i===4?'<b>当前在玩</b>':'')+'<small>'+g[2]+'</small></div></div>').join('')+'</div>'+
      '<p>点右上角 ··· → 点作者头像进主页，8 款免下载直接玩</p>'+
      '<div class="links">'+button('follow','查看关注指引')+button('redeem','输入兑换码','amber')+'</div>'
  }else{
    body='<p>点右上角 ··· 进入作者主页，简介和置顶笔记不定时更新福利码</p>'+
      '<input aria-label="福利兑换码" maxlength="32" autocomplete="off" spellcheck="false" placeholder="输入作者主页获取的兑换码">'+
      button('exchange','立即兑换','amber')+'<div role="status" aria-live="polite">每个兑换码限领一次</div><div class="wallet">'+wallet()+'</div>'
  }
  overlay.innerHTML=(id==='follow'?arrow():'')+'<section class="salon '+id+'Card" role="dialog" aria-modal="true" aria-labelledby="clubTitle">'+
    '<h2 id="clubTitle">'+heading+'</h2>'+body+(id==='follow'?'':'<button class="dismiss" aria-label="关闭" data-do="close">×</button>')+'</section>'
  const dialog=overlay.querySelector('section')
  dialog.tabIndex=-1
  dialog.focus({preventScroll:true})
}
