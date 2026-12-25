const main=document.querySelector('main'),overlay=document.getElementById('overlay'),seat=0
const t=k=>zh[k]
let profile,run=null,modal='',selected=-1,picked=0,notice='',effect=null,plan=null,remaining=0,toast=0
let stopFrames=0,finishing=false,speech='',tense=false,wide=false,lastClick=-Infinity,frame
let pendingMode='',pendingChallenge=null
function hint(text){
  const old=document.querySelector('.feedback')
  if(old)old.remove()
  const note=document.createElement('div')
  note.className='feedback'
  note.setAttribute('role','status')
  note.textContent=text
  document.body.appendChild(note)
  setTimeout(()=>note.remove(),2300)
}
function provision(game){
  delete game.fresh
  if(profile.supply){
    profile.supply--
    game.extraItem=ITEMS[Math.floor(Math.random()*ITEMS.length)]
  }
  if(profile.rare && game.relics.length){
    profile.rare--
    const r=game.relics[0]
    if(!profile.seen.includes(r))profile.seen.push(r)
    hint('秘宝已生效 · '+t(r)+' · '+relicText(r))
  }else if(game.extraItem)hint('学徒补给 · '+t(game.extraItem))
}
function launch(mode,confirmed=false,pk=null){
  if(profile.run && !confirmed){pendingMode=mode;pendingChallenge=pk;return popup('replace')}
  const tutorial=mode==='story' && (pk?pk.tutorial===true:!profile.done)
  const day=pk?pk.date:date()
  const seed=pk?pk.seed:mode==='daily'?seedFor(day):1+Math.floor(Math.random()*4294967295)
  const level=mode==='story'?(pk?pk.level:profile.level):0
  const relics=profile.rare?[['heart','glass','dawn'][seed%3]]:[]
  const game=start({mode,seed,date:day,origin:seed,tutorial,guided:tutorial,level,relics,fresh:true})
  if(mode==='story' && !profile.signed){
    pact=game
    sealChoice=profile.seal
    popup('')
    return render()
  }
  enter(game)
}
function leave(){
  run=null
  selected=-1
  effect=null
  toast=stopFrames=0
  finishing=false
  popup('')
  render()
}
function rewardOutcome(){
  profile.best=Math.max(profile.best,run.wins)
  profile.lastTurns=run.turns
  if(run.phase==='END'){
    profile.gold+=run.gold
    if(run.winner===0 && run.act===4 && run.mode!=='endless'){
      profile.unlocked=Math.min(10,Math.max(profile.unlocked,run.level+1))
      if(run.mode==='daily' && run.date>profile.daily){
        profile.streak=Date.parse(run.date)-Date.parse(profile.daily)===86400000?profile.streak+1:1
        profile.daily=run.date
      }
    }
    optional('setCloseRetentionEnabled',9533,{enabled:true})
    if(run.winner===1)sound('lose')
    submit(run)
  }
  if(run.phase==='RELIC_PICK' || (run.phase==='END' && run.winner===0)){
    picked=0
    if(!effect)celebrate()
  }
}
function broadcast(){
  return '<div class="broadcast">'+button('comment','评论区晒战报')+button('note','分享笔记')+'</div>'
}
function title(){
  main.className='title'
  const modes=['daily','relics','endless']
  if(boardEnabled())modes.push('ranks')
  main.innerHTML=round('tutorial','help')+round('settings','gear')+
    '<h1 class="logo">'+template('logo')+'<span>炼金魔药轮盘</span></h1>'+
    '<div class="entry">'+(challenge?button('challenge','✦ 来自评论区 · 同种子挑战','pill on'):'')+
    '<div class="extras">'+button('day',(profile.day<date()?'● ':'')+'签到','pill')+
    (profile.unlocked&&!profile.run?button('level',t('level')+' '+profile.level,'pill'):'')+
    (profile.run?button('newGame','新对局','pill'):'')+'</div>'+
    button('play',template('primary')+fit(t(profile.run?'resume':'play')),'framed play')+
    broadcast()+ladder()+'<nav>'+modes.map(k=>button(k,icon(k==='ranks'?'goblet':k)+fit(k==='ranks'?'排行':t(k)))).join('')+'</nav></div>'
}
function result(){
  const s=run,pick=s.phase==='RELIC_PICK',stake=s.phase==='STAKE',win=s.winner===0||stake
  main.className='victory'
  let body='',footer=''
  if(pick){
    body='<h2>✦ '+t('select')+' ✦</h2>'+s.offers.map((id,i)=>button('pick'+i,template(picked===i?'selected':'plain')+
      relicIcon(id)+'<span><strong>'+t(id)+'</strong><small>'+relicText(id)+'</small></span>','card framed '+(i===picked?'chosen':''))).join('')
    if(!s.offers.length)body+='<p>遗物已集齐</p>'
    footer=button('claim',template('primary')+fit(t('claim')),'framed')
  }else if(stake){
    body='<h2>本轮累积 ◉ '+s.stake+'</h2><p>继续挑战可加倍，落败则失去未收下的金币。</p>'+
      button('cash',t('cash'),'pill')
    footer=button('stake',template('primary')+t('stake'),'framed')
  }else{
    judge(s)
    body='<div class="judgment">酒馆庄家说<p class="verdict"></p></div>'+
      (!win && profile.life && !s.revived?button('revive','续命甘露 · 满血续战','pill on'):'')+
      broadcast()+
      button('poster',icon('share')+'战绩海报 · 晒图挑战','pill social')+
      '<div class="extras">'+(boardEnabled()?button('ranks','查看双榜','pill'):'')+
      (supports('rewardAuthor',9533)?button('tip','赞赏作者','pill'):'')+
      (win && s.act===4 && s.mode!=='endless'?button('ending','终章','pill'):'')+'</div>'
    footer=button('home',template('primary')+t('home'),'framed')
  }
  main.innerHTML='<section class="outcome"><div class="summaryHead"><h1>'+actLabel(s.act)+' · '+
    (stake?'无尽挑战':t(win?'win':'lose'))+'</h1><p>'+s.turns+' 回合　·　'+s.wins+' 连胜　·　'+points(s)+' 分</p>'+
    (!s.p[1].hp?farewell(s.act-1):'<p>'+boss()+'　·　生命 '+s.p[0].hp+'/'+s.p[0].max+'</p>')+
    '</div><div class="choices">'+body+'</div><div class="exit">'+ladder()+
    '<div class="loot">'+footer+(pick||stake?button('poster','战绩','round posterIcon'):'')+'</div></div></section>'+
    '<small class="follow">作者主页还有更多免下载小游戏，点右上角可关注追更</small>'
  const line=main.querySelector('.verdict')
  if(line)line.textContent=verdict
  if(line && !modal && !profile[guideKey]){
    profile[guideKey]=true
    popup('follow')
    if(writable)call('setStorage',{key:guideKey,data:'1'}).catch(()=>{})
    save()
  }
}
function popup(id){
  if(id!=='follow')awaySince=null
  modal=id
  stage.inert=dock.inert=!!id
  overlay.className=''
  if(['more','follow','redeem'].includes(id))return clubPanel(id)
  if(!id){overlay.innerHTML='';return}
  let heading=t(id),body=''
  const setting=(key,label,on)=>button(key,label+'　'+(on?'开':'关'),on?'on':'')
  switch(id){
    case 'settings':
      body='<div class="grid">'+setting('music','音乐',!profile.musicOff)+setting('sfx','音效',!profile.sfxOff)+
        setting('motion',t('motion'),profile.motion)+setting('hapticOff','振动',!profile.hapticOff)+'</div>'+
        setting('icons',t('icons'),profile.icons)+
        (run?'<p>本局遗物　'+(run.relics.map(t).join(' · ')||'无')+'</p>'+button('home',t('home')):button('skin','牌桌外观'))+
        '<p>'+(writable?'本机存档':'仅本次游戏有效')+'　·　最高积分 '+profile.score+'</p>'
      break
    case 'tutorial':
      body=legend()+'<p>'+t('freeItems')+t('rules')+'</p>'+button('replayTut',t('replayTut'),'cta')
      break
    case 'daily':
      body='<p>'+date()+'　·　连胜 '+profile.streak+' 天</p><p>每日固定种子，挑战四位大师。</p>'+button('goDaily',t('play'),'cta')
      break
    case 'day':{
      const done=profile.day>=date(),n=(profile.checks-(done?1:0))%7
      body='<p>金币 ◉ '+profile.gold+'</p><div class="grid">'+Array.from({length:7},(_,i)=>
        '<p>'+(i<n||i===n&&done?'✓ ':i===n?'今日 ':'第'+(i+1)+'天 ')+'◉ '+5*(i+1)+'</p>').join('')+'</div>'+
        button('collect',done?'已签到':'签到领取 '+5*(n+1),'cta',done)
      break
    }
    case 'replace':body=button('replaceRun','开启新挑战','cta');break
    case 'relics':
      body='<p>已收集 '+profile.seen.length+'/24</p>'+button('skin','牌桌外观')+'<section class="catalog">'+
        RELICS.map(r=>'<div>'+relicIcon(r)+(profile.seen.includes(r)?'◆ ':'◇ ')+t(r)+'<br>'+relicText(r)+'</div>').join('')+'</section>'
      break
    case 'skin':
      body='<p>◉ '+profile.gold+'</p><div class="grid">'+Array.from({length:9},(_,i)=>button('skin'+i,
        '<span style="color:hsl('+i*38+',75%,70%)">◆</span> '+(i+1)+(profile.skins.includes(i)?'':' · 50 ◉'),i===profile.skin&&!profile.brass&&!profile.night?'on':'' )).join('')+
        '</div>'+button('brass','✦ 星辉黄铜'+(profile.glow?'':' · 秘宝解锁'),profile.brass?'on':'',!profile.glow)+
        button('night','✦ 暗夜金纹'+(profile.nightUnlocked?'':' · 福利码解锁'),profile.night?'on':'',!profile.nightUnlocked)
      break
    case 'ladder':heading='酒馆分享礼';body=giftsView();break
    case 'preview':
      heading='炼金战报'
      body='<img alt="炼金战报"><p></p>'
      break
    case 'poster':
      heading='炼金决斗战绩'
      body='<div class="print"></div><div class="routes">'+button('format',tall?'3:4 · 切换 4:5':'4:5 · 切换 3:4')+
        '<div class="grid">'+button('note','分享笔记','cta')+
        button('comment','评论区晒战报')+
        button('friend','分享好友','',!supports('share',9530))+
        button('album','保存相册','',!mt.saveMediaToPhotosAlbum&&!supports('saveImageToPhotosAlbum',9420))+'</div>'+ladder()+'</div>'
      break
    case 'ranks':
      heading='酒馆名册'
      body='<div class="grid">'+button('board1','连胜幕数',board===1?'on':'')+button('board2','炼金积分',board===2?'on':'')+
        ['day','week','month','all'].map((p,i)=>button('rank-'+p,['今日','本周','本月','总榜'][i],period===p?'on':'')).join('')+
        '</div><div class="ranking"></div>'
      break
    case 'ending':body=epilogue(run);break
    default:return popup('')
  }
  overlay.innerHTML='<section role="dialog" class="panel '+id+'Panel"><h2>'+heading+'</h2>'+body+button('close','关闭')+'</section>'
  if(id==='poster')overlay.querySelector('.print').appendChild(poster(run))
  if(id==='ranks')showRanks()
}
function click(k){
  if(k==='more' && !stamping)return popup('more')
  if(overlay.className==='club'){
    if(k==='followGift')return claimFollowGift()
    if(k==='exchange')return redeemCode()
    if(k==='close')return popup('')
    if(k==='follow'||k==='redeem')return popup(k)
    return
  }
  if(pact)return sign(k)
  if(effect && !modal && k!=='settings')return
  if(run && (run.tutorial || run.practice) && !modal){
    const target=main.querySelector('.spot')
    if(!target || (k!==target.dataset.do && k!=='skipTut' && !(k==='skip' && run.tutorial===1)))return
  }
  if(/^skin\d/.test(k)){
    const n=Number(k.slice(4))
    if(!profile.skins.includes(n)){
      if(profile.gold<50)return hint('还需要 '+(50-profile.gold)+' 枚金币')
      profile.gold-=50
      profile.skins.push(n)
    }
    profile.skin=n
    profile.night=profile.brass=false
    save();render();return popup('skin')
  }
  if(k.startsWith('rank-')){period=k.slice(5);return popup('ranks')}
  /* DUEL_CONTROLS */
    case 'revive':if(profile.life && !run.revived)return dispatch({type:'REVIVE'});return
    case 'newGame':return launch('story')
    case 'challenge':return launch(challenge.mode,false,challenge)
    case 'board1':case 'board2':board=Number(k.slice(-1));return popup('ranks')
    case 'format':tall=!tall;return popup('poster')
    case 'tip':case 'note':case 'friend':case 'album':case 'comment':return distribute(k)
    case 'brass':profile.night=false;profile.brass=profile.glow;break
    case 'night':profile.brass=false;profile.night=profile.nightUnlocked;break
    case 'music':case 'sfx':
      profile[k+'Off']=!profile[k+'Off']
      mix();unlock()
      if(k==='sfx'&&!profile.sfxOff)sound('click')
      break
    case 'motion':case 'icons':case 'hapticOff':profile[k]=!profile[k];break
    case 'close':return popup('')
    default:return popup(k)
  }
  save();render();popup(modal)
}
async function boot(){
  profile=await loadProfile()
  challenge=parseSnapshot(launchInfo)
  installDock()
  await measureWindow()
  render()
  if(!writable)hint('本次进度仅在当前窗口保留')
  if(!sleeping)frame=requestAnimationFrame(tick)
  setInterval(refreshDay,15000)
  window.render_game_to_text=()=>JSON.stringify({phase:main.dataset.phase,mode:run&&run.mode,act:run&&run.act,
    hp:run&&run.p.map(p=>p.hp),items:run&&run.p[0].bag,known:run&&run.p[0].known,modal,followGiftClaimed:profile.followGiftClaimed,shareDay:profile.shareDay,shares:profile.count,gold:profile.gold,supply:profile.supply,life:profile.life,rare:profile.rare,night:profile.night})
}
boot()
