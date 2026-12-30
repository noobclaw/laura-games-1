import {start,apply,ITEMS,RELICS,available,phases,seedFor} from './core/game.js'
import {choose} from './core/ai.js'
import {restore,checkIn,reviewDue,savedRun} from './core/profile.js'
import {codes,names,locale,translations} from './i18n/translations.js'
import {orchestra} from './audio/sound.js'
import {effects} from './ui/effects.js'
import {shareCard,distribute} from './ui/shareCard.js'
import {platform} from './platform/buyout.js'
import {STEAM_DEMO,RATE_URL} from './config.js'

const key=STEAM_DEMO?'hexvial.demo.v1':'hexvial.v1',main=document.querySelector('main'),overlay=document.getElementById('overlay')
const langKey=key+'.language'
const native=!platform.playgama && window.webkit && window.webkit.messageHandlers && window.webkit.messageHandlers.hexvial
const fx=effects(document.getElementById('dust'))
const template=id=>document.getElementById(id).innerHTML
const icon=id=>'<svg aria-hidden="true" class="'+(id==='hex'||id==='elixir'?id:'art')+'"><use href="#'+id+'"/></svg>'
const imageURL=id=>'art/'+id+'.png'
const emotes=['✦','☾','☀','♛']
function read() {
  const choices=[]
  try {choices.push(localStorage.getItem(key))} catch(_){}
  try {choices.push(platform.read(key))} catch(_){}
  for(const raw of choices) {
    try {if(raw && JSON.parse(raw).version===1) return raw} catch(_){}
  }
  return null
}
let profile,lang,paused=false,pausedAt=0,liftClock=0,stamping=0
async function boot() {
  let loaded
  if(platform.playgama) {
    document.body.classList.add('pg')
    platform.onAudioMuteChange=audio.setPlatformMute
    platform.onPauseChange=value=>{
      if(paused===value)return
      paused=value
      audio.setPaused(value)
      document.body.classList.toggle('pg-paused',value)
      liftClock=0
      if(value) {
        pausedAt=performance.now()
        platform.flush()
      } else {
        if(stamping) stamping+=Math.sign(stamping)*(performance.now()-pausedAt)
        last=performance.now()
      }
    }
    await platform.init()
    loaded=await platform.loadState(key,langKey)
    profile=restore(loaded.profile,Date.now())
    if(profile.run && profile.run.demo) profile.run=null
    lang=codes.includes(loaded.lang)?codes.indexOf(loaded.lang):platform.getLanguageIndex(codes)
    window.addEventListener('pagehide',platform.flush)
  } else {
    profile=restore(read(),Date.now())
    if(STEAM_DEMO && profile.run && (profile.run.act!==1 || !profile.run.demo)) profile.run=null
    lang=codes.includes(profile.lang)?codes.indexOf(profile.lang):platform.cn?1:
      locale(Array.from(navigator.languages||[]).concat(navigator.language))
  }
  if(profile.motion===undefined) profile.motion=matchMedia('(prefers-reduced-motion: reduce)').matches
  render()
  if(!loaded || !loaded.unavailable) save()
  requestAnimationFrame(tick)
  if(!platform.playgama) {
    if(document.readyState==='complete') signalReady()
    else window.addEventListener('load',signalReady,{once:true})
    setTimeout(()=>{if(!readySent) signalReady()},1200)
  }
}
let lastRoundAdKey=''
let run=null,modal='',selected=-1,picked=0,notice='',effect=null,plan=null,remaining=0,toast=0
let stopFrames=0,finishing=false,speech='',tense=false
let wide=false,busy=false,seat=0,room=null,code='',pendingMode='',inbox=[],lastClick=-Infinity
const t=k=>translations[k][lang]
const audio=orchestra(()=>profile)
const sound=audio.sound
const online=()=>run && run.mode==='online'
const date=()=>new Date().toISOString().slice(0,10)
const save=()=>{
  if(run && run.practice) return
  profile.lang=codes[lang]
  profile.run=savedRun(profile.run,run)
  const raw=JSON.stringify(profile)
  if(!platform.playgama) try {localStorage.setItem(key,raw)} catch(_){}
  try {platform.write(key,raw)} catch(_){}
}
function button(key,html,cl='',off=false) {
  return '<button data-do="'+key+'" class="'+cl+'"'+(off?' disabled':'')+'>'+html+'</button>'
}
function round(key,cl='') {
  return '<button aria-label="'+t(key)+'" data-do="'+key+'" class="round '+cl+'">'+icon(key)+'</button>'
}
function fit(text){return '<span class="fit">'+text+'</span>'}
const stage=document.getElementById('stage')
let canvasSize=''
function resize() {
  const w=stage.clientWidth,h=stage.clientHeight
  if(!w || !h)return
  wide=w/h>1.15
  document.body.classList.toggle('wide',wide)
  const board=wide && (platform.playgama || pact || (run && (finishing || !['RELIC_PICK','END','STAKE'].includes(run.phase))))
  document.documentElement.style.fontSize=(board?Math.min(w/1280,h/720):Math.min(w/390,h/844))+'px'
  if(canvasSize!==innerWidth+','+innerHeight) {
    canvasSize=innerWidth+','+innerHeight
    fx.resize()
  }
  adjust()
  if(run && run.tutorial) positionPointer()
}
function adjust() {
  for(const node of document.querySelectorAll('.fit,.info b,.card strong,.winhead h1')) {
    node.style.fontSize=''
    if(node.scrollWidth>node.clientWidth+1) node.style.fontSize=
      parseFloat(getComputedStyle(node).fontSize)*node.clientWidth/node.scrollWidth*.97+'px'
  }
}
const crests=[
  'M24 2L29 18L46 24L29 29L24 46L19 29L2 24L19 18Z M7 7L14 10L10 14Z M41 7L38 14L34 10Z M7 41L10 34L14 38Z M41 41L34 38L38 34Z',
  'M26 3A21 21 0 1 0 45 31A17 17 0 0 1 26 3 M34 6L37 14L45 17L37 20L34 28L31 20L23 17L31 14Z',
  'M24 1C33 8 38 15 35 24L41 17C49 33 38 46 24 46C7 46 2 29 12 16L15 25C23 20 25 10 24 1 M25 23Q23 31 18 35Q15 43 24 45Q36 42 25 23',
  'M23 46L20 34Q5 33 3 17L18 24L9 5Q21 11 24 22Q27 11 39 5L30 24L45 17Q43 33 28 34L25 46Z M24 2L28 9L24 15L20 9Z'
]
function crest(i) {
  return '<svg class="crest" viewBox="0 0 48 48" aria-hidden="true"><path fill="currentColor" fill-rule="evenodd" d="'+crests[i]+'"/></svg>'
}
let pact=null,sealChoice=0
function contract() {
  main.className='contract'
  const badges=crests.map((_,i)=>button('seal'+i,'<span>'+crest(i)+'</span>'+fit(t('seal'+i)),
    'signet'+(i===sealChoice?' selected':''))).join('')
  const quill='<svg class="quill" viewBox="0 0 84 112" aria-hidden="true"><path fill="#21566a" stroke="#b58a45" stroke-width="2" d="M10 96Q13 32 80 3L71 35L54 45L68 42Q57 71 39 73L45 76Z"/><path fill="none" stroke="#ffdf92" stroke-width="3" d="M2 110Q24 58 71 14"/></svg>'
  main.innerHTML=button('skipPact',t('skipPact')+' ›','skipTut skipPact')+
    '<section class="parchment decree"><div class="lunar">✧　☽　✧</div><h1>'+fit(t('pact'))+'</h1>'+
    '<p>'+t('oath')+'</p><h2>'+t('chooseSeal')+'</h2><div class="signets">'+badges+'</div>'+
    button('sealPact','<span class="wax">'+crest(sealChoice)+'</span>'+fit(t('sealPact')),'press')+quill+'</section>'
  main.querySelectorAll('.signet').forEach((b,i)=>b.setAttribute('aria-pressed',String(i===sealChoice)))
}
function finishPact() {
  const game=pact
  pact=null
  stamping=0
  enter(game)
}
function sign(k) {
  if(k==='skipPact') return finishPact()
  if(stamping) return
  if(/^seal[0-3]/.test(k)) {
    sealChoice=Number(k.slice(4))
    return render()
  }
  if(k!=='sealPact') return
  profile.seal=sealChoice
  profile.signed=true
  save()
  main.classList.add('signing')
  sound('seal')
  stamping=performance.now()
}
function tickPact(now) {
  if(!stamping) return
  const elapsed=now-Math.abs(stamping)
  if(stamping>0 && elapsed>=320) {
    stamping=-stamping
    const r=main.querySelector('.wax').getBoundingClientRect()
    fx.burst((r.left+r.width/2)/innerWidth,(r.top+r.height/2)/innerHeight,48,false)
  }
  if(elapsed>850 || (profile.motion && elapsed>340)) finishPact()
}
function title() {
  main.className='title'
  const modes=['daily','relics']
  if(!STEAM_DEMO) modes.push('endless')
  if(platform.cn) modes.push('online')
  main.innerHTML=round('tutorial','help')+round('settings','gear')+
    '<h1 class="logo" aria-label="HexVial">'+template('logo')+'</h1>'+
    (profile.unlocked && !profile.run?button('level',t('level')+' '+profile.level,'pill level'):'')+
    button('play',template('primary')+fit(t(profile.run?'resume':'play')),'framed play')+
    '<nav>'+modes.map(k=>button(k,icon(k==='online'?'rival':k)+fit(t(k)))).join('')+'</nav>'
}
function hp(player,green) {
  const n=Math.min(34,(player.locked?136:166)/player.max)
  let gems=''
  for(let i=0;i<player.max;i++) gems+='<svg style="width:'+n+'rem" class="'+(i>=player.hp?'gone':'')+'"><use href="#heart"/></svg>'
  return '<div class="hp '+(green?'green':'')+(player.locked?' locked':'')+'" aria-label="'+player.hp+'/'+player.max+'">'+gems+
    (player.locked?'<span title="'+t('noHeal')+'" aria-label="'+t('noHeal')+'">⛓</span>':'')+
    (player.ward?'<small>◈'+player.ward+'</small>':'')+(player.frozen?'❄':'')+'</div>'
}
function bottle(v,cl='',mark=null) {
  const name=v?v.toLowerCase():''
  const sigil=mark?'<i>'+(mark==='STAR'?'✦':'🔥')+'</i>':''
  return '<div class="bottle '+name+' '+cl+(mark?' '+mark:'')+'">'+sigil+(v&&!profile.icons&&cl!=='sample'?'':'<span>'+(v?icon(name):'?')+'</span>')+'</div>'
}
function legend() {
  return '<div class="legend">'+['hex','elixir'].map(id=>
    '<div>'+bottle(id,'sample')+'<div><b class="'+id+'">'+t(id)+'</b>'+t(id+'Rule')+'</div></div>').join('')+'</div>'
}
function coach(step) {
  const header='<header><strong>✦　'+step+' / 5</strong>'+
    (step===1?'<b>'+t('tip1')+'</b>':'<span class="progress">'+
      [1,2,3,4,5].map(i=>'<i class="'+(i<=step?'lit':'')+'"></i>').join('')+'</span>')+
    button('skipTut',t('skipTut'),'skipTut')+'</header>'
  const mix=button('mixNow',template('primary')+fit(t('mixNow')),'mixNow framed')
  let caption=t('tip'+step)
  const action=['','','LENS','drink','CATALYST','force'][step]
  const labels=step===2 || step===4?[action,'use']:action?[action]:[]
  for(const id of labels) {
    const name=t(id)
    const label=caption.includes('【'+name+'】')?'【'+name+'】':name
    const tag=id===(selected===0?'use':action)?'em':'span'
    caption=caption.replace(label,'<'+tag+'>'+label+'</'+tag+'>')
  }
  return '<div class="shade"></div><aside class="coach" role="status">'+header+
    (step===1?legend():'<p>'+caption+'</p>')+'</aside>'+(step===1?mix:'')+
    '<div class="pointer" aria-hidden="true"><svg viewBox="0 0 40 44"><path fill="#ffca56" stroke="#fff3ad" stroke-width="2" d="M20 2 26 13 24 21 37 16 20 41 3 16 16 21 14 13Z"/><path fill="#b76517" d="M20 24 32 20 20 37Z"/></svg></div>'
}
let pointerOrigin=null
function positionPointer() {
  const pointer=main.querySelector('.pointer')
  if(!pointer)return
  const target=main.querySelector('.spot')
  const r=target.getBoundingClientRect(),board=main.getBoundingClientRect()
  const medal=target.querySelector('.medal')
  const x=r.left+r.width/2-board.left,y=(medal?medal.getBoundingClientRect().top:r.top)-board.top
  pointer.style.left=x+'px'
  pointer.style.top=y+'px'
  if(pointerOrigin && pointer.animate && !profile.motion) {
    pointer.animate([{transform:'translate('+(pointerOrigin.x-x)+'px,'+(pointerOrigin.y-y)+'px)'},{transform:'translate(0,0)'}],{duration:260,easing:'ease-out'})
  }
  pointerOrigin=null
}
function guide(step) {
  const target=step===1?'mixNow':step===3?'drink':step===5?'force':selected===0?'use':'item0'
  for(const btn of main.querySelectorAll('button')) {
    if(btn.dataset.do===target) btn.classList.add('spot')
    else if(btn.dataset.do!=='skipTut') btn.disabled=true
  }
}
function slot(id,index,steal=false) {
  if(!id)return '<div class="slot"></div>'
  const locked=steal && (id==='GLOVE'||!available(run,seat,id))
  return button((steal?'take':'item')+index,icon('item'+ITEMS.indexOf(id))+fit(t(id)),
    'slot '+(selected===index&&!steal?'chosen':''),locked||!!effect||run.phase!==phases[seat])
}
const actLabel=n=>codes[lang].startsWith('zh')?'第 '+n+' 幕':t('act')+' '+n
const boss=()=>online()?t('hero'):t('b'+(run.act-1))
function rivalItems(foe,glove,using) {
  if(!foe.bag.length)return ''
  const items=foe.bag.map((id,i)=>{
    const locked=glove && (id==='GLOVE' || !available(run,seat,id))
    const cl=using===i?'using':glove&&!locked?'stealable':''
    return button('foe'+i,icon('item'+ITEMS.indexOf(id))+'<span>'+t(id)+'</span>',cl,
      locked || !!effect || run.phase==='RESOLVING' || run.phase==='SHUFFLING')
  })
  return '<div class="foe-bag" role="group" aria-label="'+t('hero')+'">'+items.join('')+'</div>'
}
function impactStamp(hit) {
  if(hit.lock) return '<div role="status" class="stamp lock">'+fit('⛓ '+t('soulLock').toUpperCase())+'</div>'
  const heavy=hit.damage>=2
  const damage=(heavy?'⚡ ':'')+'−'+hit.damage+' ♥'
  const ward='◈ '+t('WARD').toUpperCase()+'!'
  const text=hit.kind==='HEX'?(hit.block?ward+(hit.damage?'  '+damage:''):damage):
    '✦ '+(hit.extra?(hit.target===seat?'':t('hero')+' · ')+t('extra'):t('elixir').toUpperCase())
  return '<div role="status" class="stamp '+(hit.block?'shield':hit.kind==='HEX'?'blast':'gold')+
    (heavy?' critical':'')+'">'+fit(text)+'</div>'
}
function table() {
  const s=run,foe=s.p[1-seat],me=s.p[seat],reveal=s.phase==='REVEAL_RACK',shuffling=s.phase==='SHUFFLING'
  const mine=!effect&&s.phase===phases[seat],count=s.q.filter(v=>v==='HEX').length
  const step=(mine || reveal)?s.tutorial:0
  const lift='lift '+(s.target===seat?'self':'foe')+(s.power===2?' overcharged':'')
  const lineup=s.q.map((kind,i)=>bottle(reveal?kind:shuffling?null:me.known[i],
    i?'':s.phase==='RESOLVING'?lift:reveal?'':'next',s.marks[i])).join('')
  const badge=online()?t('online'):actLabel(s.act+'/4')
  const passive=online()?'':t('p'+(s.act-1))
  const history=s.history.concat(s.q.map(()=>'' )).map(v=>'<i class="'+v.toLowerCase()+'"></i>').join('')
  const itemCount=Math.max(4,me.bag.length)
  const tray=Array.from({length:itemCount},(_,i)=>slot(me.bag[i],i)).join('')
  const action=(k,art,frame)=>button(k,template(frame)+'<span class="medal">'+icon(art)+'</span>'+fit(t(k))+
    (k==='drink'?'<small>'+t('elixir').toUpperCase()+' → +1'+'</small>':''),
    'framed '+k,!mine)
  const hit=effect && effect.type==='IMPACT'?effect:null
  const rivalHit=hit && hit.target!==seat
  const acting=!effect && s.phase===phases[1-seat]
  const using=acting && plan && plan.type==='USE'?plan.slot:-1
  const intro=!online() && !s.tutorial && reveal && s.round===1
  const words=speech || (intro?t('intro'+(s.act-1)):using>=0?t('usePlan').replace('{item}',t(foe.bag[using])):'')
  const hurt=rivalHit && hit.kind==='HEX'
  const smug=hit && (hit.extra && rivalHit || !rivalHit && hit.damage && hit.actor!==seat)
  const dying=foe.hp<=2 || foe.locked
  const faceState=(hurt?'hit':smug?'smug':dying?'dying':'normal')+
    (dying && (hurt || smug)?' dying':'')+(acting?' acting':'')
  const identity=words?'<span class="speech" role="status">'+words+'</span>':
    '<span class="badge"><span>'+badge+'</span>'+passive+'</span><b>'+boss()+'</b>'
  main.className='game '+(shuffling?'shuffling':'')+(hit&&hit.kind==='HEX'?' struck':'')
  main.dataset.act=s.act
  if(s.p.some(p=>p.locked)) main.classList.add('soul-lock')
  main.dataset.step=step
  main.style.setProperty('--skin',(online()?0:profile.skin)*38+'deg')
  let line=notice
  if(!line && plan && !effect && using<0) line=boss()+' · '+t(plan.type.toLowerCase())+'…'
  if(!line && online() && !mine && !effect) line=t('hero')+'…'
  const boost=s.power===2?'<b class="boost">×2</b>':''
  let steal=false
  if(selected!==-1 && mine) {
    const id=me.bag[selected]
    steal=id==='GLOVE' && available(s,seat,id)
    line=fit(t('e'+ITEMS.indexOf(id)))+(steal?foe.bag.map((v,i)=>slot(v,i,true)).join(''):
      button('use',t('use'),'pill',!available(s,seat,id)))
  }
  main.innerHTML=round('settings','gear')+button('bell',portrait(s.act-1,faceState)+
    '<span class="info">'+identity+hp(foe,true)+'</span>','rival')+
    (!s.tutorial&&!online()?button('actRule',fit(t('rule'+(s.act-1))),'act-rule'):'')+
    rivalItems(foe,mine&&me.bag[selected]==='GLOVE',using)+
    '<div class="tally"><div class="count">'+boost+icon('hex')+count+' '+t('hex')+' · '+icon('elixir')+(s.q.length-count)+' '+t('elixir')+'</div><div class="history">'+history+'</div></div>'+
    '<div class="rack" data-do="skip"><img alt="" class="base" src="'+imageURL('brass')+'"><div class="vials" style="--n:'+Math.max(1,s.q.length)+';--w:'+Math.min(29,100/s.q.length)+'%">'+lineup+'</div></div>'+
    (effect && effect.kind?bottle(effect.kind,'flight '+(effect.target===seat?'self':''),effect.mark):'')+
    (hit?impactStamp(hit):'')+
    button('bell',icon('bell'),'bell')+'<div class="health">'+hp(me,false)+t('you')+'</div>'+
    '<div class="tray '+(itemCount>4?'dense':'')+'">'+tray+'</div>'+
    '<div class="moves">'+action('drink','goblet','jadeFrame')+action('force','rival','grapeFrame')+'</div>'+
    (line?'<div class="notice '+(reveal?'intro':steal?'steal':'')+'" role="status">'+line+'</div>':'')+
    (online()?button('emotes','✦','pill emotes'):'')+(step?coach(step):'')
  if(step) guide(step)
}
function relicText(id) {
  const r=t('rack'),a=t('act'),h=t('hex'),e=t('elixir'),plus=' +1 ♥'
  return [
    '2 × '+e+' →'+plus,r+' · '+t('last')+' ◉',a+' · 1× '+h+' +1',t('endless')+' ×1.5',
    t('CATALYST')+' → +1 '+t('item'),t('CORK')+' '+h+' → '+t('hero')+' +1 '+h,
    'MAX'+plus,a+' · +1 '+t('WARD'),a+' · '+t('first')+' ◉',a+' · +1 '+t('SHACKLES'),
    t('LENS')+' ×2',t('HONEY')+' ×2',t('TRANSMUTE')+' → '+t('LENS'),r+' · +3 ◉',
    a+' · +1 '+t('CATALYST'),r+' · 2+ →'+plus,r+' · +1 '+t('WARD'),e+' → +2 ◉',
    t('WARD')+' ×2',t('CORK')+' '+e+' →'+plus,a+' · '+t('extra'),r+' · +1 '+t('ORACLE'),
    a+' · +1 '+t('GLOVE'),r+' · +1 '+t('item')
  ][RELICS.indexOf(id)]
}
function relicIcon(id) {
  const n=RELICS.indexOf(id)
  return icon(n<=2?'relic'+n:['goblet','item2','item4','heart','item3','item8','item1','relics','item7','item5','daily','item2','item9','item3','lucky','item3','item4','endless','item8','item6','relics'][n-3])
}
const canReward=()=>platform.cn || (platform.playgama && platform.canReward())
const video=(key,label)=>canReward()&&!online()?button(key,'▷ '+t('video')+' · '+label,'pill reroll'):''
function portrait(i,state) {
  return '<span class="portrait '+state+'"><img class="face '+state+'" alt="'+(online()?t('hero'):t('b'+i))+'" src="'+imageURL('boss'+i)+'"></span>'
}
function farewell(i) {
  return '<div class="farewell">'+portrait(i,'defeated')+'<div><b>'+t('b'+i)+'</b><p>“'+t('defeat'+i)+'”</p></div></div>'
}
function epilogue(s) {
  const medals=crests.map((_,i)=>'<span>'+portrait(i,'vanquished')+'</span>').join('')
  const tier=s.level===10?t('secret'):t('unlockedTier').replace('#',s.level+1)
  return '<section class="ending"><div class="ribbon">✦　'+t('ending')+'　✦</div>'+
    '<h1>'+fit(t('grand'))+'</h1><div class="honor">'+crest(profile.seal)+t('seal'+profile.seal)+'</div>'+
    '<div class="medallions">'+medals+'</div><div class="parchment scroll"><p>'+t('epilogue')+'</p></div>'+
    farewell(3)+'<div class="tier'+(s.level===10?' secret':'')+'">✦ '+fit(tier)+' ✦</div>'+
    '<small>'+s.turns+' '+t('turns')+'　·　◉ +'+s.gold+'</small></section>'
}
function result() {
  const s=run,pick=s.phase==='RELIC_PICK',stake=s.phase==='STAKE',win=s.winner===seat||stake
  main.className='victory'
  let cards='',footer=button('home',template('primary')+t('home'),'framed')
  if(pick) {
    cards='<h2>'+t('select')+'</h2>'+s.offers.map((id,i)=>button('pick'+i,template(picked===i?'selected':'plain')+
      relicIcon(id)+'<span><strong>'+t(id)+'</strong><small>'+relicText(id)+'</small></span>','card framed '+(i===picked?'chosen':''))).join('')
    if(!s.rerolled) cards+=video('reroll',t('reroll'))
    footer=button('claim',template('primary')+fit(t('claim')),'framed')
  } else if(stake) {
    cards='<h2>◉ '+s.stake+'</h2>'+button('stake',t('stake'),'pill on')+button('cash',t('cash'),'pill')
  } else {
    cards='<h2>'+(s.demo&&win?t('demo'):t('best')+' · '+profile.best)+'</h2><p>◉ +'+s.gold+'</p>'
    if(!win && s.mode==='endless' && !s.revived) cards+=video('revive',t('revive'))
  }
  const finale=win && s.phase==='END' && !s.demo && s.act===4 && ['story','daily'].includes(s.mode)
  const goodbye=win && !online() && !s.p[1].hp?farewell(s.act-1):''
  const content=finale?epilogue(s):goodbye+'<div class="results"><section class="winhead"><h1>'+actLabel(s.act)+' '+t(win?'win':'lose')+'</h1>'+s.turns+' '+t('turns')+'　·　'+s.wins+' '+t('streak')+'</section><section class="cards'+(pick?'':' summary')+'">'+cards+'</section></div>'
  main.innerHTML=content+'<div class="loot">'+footer+(win&&!platform.playgama?round('share'):'')+'</div>'
}
function syncGameplay() {
  if(platform.playgama) platform.setGameplay(!!run && !modal && !finishing &&
    !['RELIC_PICK','END','STAKE'].includes(run.phase))
}
function render() {
  document.documentElement.lang=codes[lang]
  document.body.classList.toggle('reduce',profile.motion)
  document.body.style.setProperty('--finish',(online()?0:profile.skin)*38+'deg')
  if(pact) contract()
  else if(!run) title()
  else if(!finishing && ['RELIC_PICK','END','STAKE'].includes(run.phase)) result()
  else table()
  document.body.dataset.scene=main.className.split(' ')[0]
  tense=!!run && main.classList.contains('game') && (run.p[0].hp<=2 || run.p[1].hp<=2)
  main.dataset.phase=pact?'PACT':run?run.phase:'TITLE'
  resize()
  syncGameplay()
}
function meter(k) {
  return '<div class="row"><span>'+t(k)+'</span><div class="meter" tabindex="0" role="slider" data-meter="'+k+'" aria-label="'+t(k)+'" aria-valuenow="'+profile[k]+'"><div style="width:'+profile[k]+'%"></div></div>'+
    button(k,profile[k+'Off']?'×':'♫','mute '+(profile[k+'Off']?'':'on'))+'</div>'
}
function settings() {
  const toggle=k=>button(k,t(k)+'　'+(profile[k]?'✓':'○'),profile[k]?'on':'')
  return button('language',t('language')+'　'+names[lang]+'  ›','cta')+
    (platform.playgama?'':'<a href="https://256btc.com/privacy/" target="_blank" rel="noopener">'+t('privacy')+' ↗</a>')+
    meter('music')+meter('sfx')+toggle('motion')+toggle('icons')+
    '<div class="row">'+button('day',t('day')+' · '+profile.checks)+(platform.playgama?'':button('rate',t('rate')+' ↗'))+'</div>'+
    (run?button('home',t('home')):platform.playgama?'':button('share',icon('share')+t('share')))
}
function popup(id,page=0) {
  modal=id
  syncGameplay()
  if(platform.playgama) main.inert=!!modal
  const option=(prefix,v,i)=>button(prefix+i,v)
  let content=''
  switch(id) {
    case 'settings':content=settings();break
    case 'language':content='<div class="grid">'+names.map((n,i)=>option('lang',n,i)).join('')+'</div>';break
    case 'tutorial':content=legend()+'<div class="cheat">'+icon('item0')+t('freeItems')+'</div>'+
      '<div class="cheat">'+icon('heart')+t('rules')+'</div>'+button('replayTut',t('replayTut'),'cta replay');break
    case 'daily':content='<p>'+date()+'　·　'+t('streak')+' '+profile.streak+'</p>'+button('goDaily',t('play'),'cta')+button('day',t('day'));break
    case 'replace':content=button('replaceRun',t('play'),'cta');break
    case 'day': {
      const today=date()
      content='<p>'+t('best')+' '+profile.best+' · ◉ '+profile.gold+'</p><p>'+
        Array.from({length:7},(_,i)=>i<(profile.checks%7|| (profile.checks?7:0))?'◆':'◇').join('　')+'</p>'+
        button('collect',t('day')+'　+'+5*(1+profile.checks%7),'cta',today<=profile.day)+
        (profile.day===today && profile.double!==today?video('double','×2'):'')
      break
    }
    case 'relics': {
      const visible=platform.playgama?RELICS.slice(page*6,page*6+6):RELICS
      content='<p>'+profile.seen.length+'/24　·　◉ '+profile.gold+'</p>'+button('skin',t('skin'))+
      '<section class="catalog">'+visible.map(r=>'<div>'+relicIcon(r)+(profile.seen.includes(r)?'◆ ':'◇ ')+t(r)+'<br>'+relicText(r)+'</div>').join('')+'</section>'
      if(platform.playgama) content+='<div class="row">'+button('catalog'+(page-1),'◀','',!page)+
        '<span>'+(page+1)+' / 4</span>'+button('catalog'+(page+1),'▶','',page===3)+'</div>'
      break
    }
    case 'skin':content='<p>◉ '+profile.gold+'</p><div class="grid">'+Array.from({length:9},(_,i)=>button('skin'+i,
      '<span style="color:hsl('+i*38+',75%,70%)">◆</span> '+(i+1)+(profile.skins.includes(i)?' ✓':' · 50 ◉'+(canReward()?' / ▷':'')),i===profile.skin?'on':'',
      platform.playgama && !canReward() && !profile.skins.includes(i) && profile.gold<50)).join('')+'</div>';break
    case 'share':content=button('send',t('share'),'cta');break
    case 'online':content=button('create',t('create'))+button('match',t('match'),'cta')+button('join',t('join'));break
    case 'room':content='<h2>'+code+' …</h2>'+(code?button('invite',t('share')):'');break
    case 'offline':content=button('solo',t('play'),'cta');break
    case 'emotes':content='<div class="grid">'+emotes.map((v,i)=>option('emoji',v,i)).join('')+'</div>';break
    case 'join':content='<h2>'+code.padEnd(4,'–')+'</h2><div class="grid keys">'+
      [1,2,3,4,5,6,7,8,9].map(n=>option('num',n,n)).join('')+button('erase','⌫')+option('num',0,0)+button('enter','✓','cta',code.length<4)+'</div>';break
    case 'wait':content='…';break
  }
  overlay.innerHTML=id?'<section role="dialog" class="panel"><h2>'+t(['room','wait','emotes'].includes(id)?'online':id)+'</h2>'+content+button('close',t('close'))+'</section>':''
  if(id==='share') overlay.querySelector('h2').after(shareCard(t,actLabel,run||{act:Math.min(4,profile.best),turns:profile.lastTurns||0},run?run.wins:profile.best))
}
function schedule(hold=0) {
  plan=null
  const phase=run.phase
  if(phase==='RIVAL_TURN'&&!online()) plan=choose(run)
  const times={REVEAL_RACK:2200,SHUFFLING:560,RESOLVING:profile.motion?260:720,RIVAL_TURN:760}
  remaining=hold+(online()&&phase==='RIVAL_TURN'?0:times[phase]||0)
  liftClock=phase==='RESOLVING'?performance.now():0
}
function message(text,ms=1200) {notice=text;toast=ms}
function enter(game) {
  run=game
  if(platform.playgama) lastRoundAdKey=run.lastRoundAdKey||''
  if(platform.playgama && !run.practice && !['END','RELIC_PICK','STAKE'].includes(run.phase))
    platform.levelStarted(run.mode,run.act)
  stopFrames=0
  finishing=false
  toast=0
  notice=''
  speech=''
  selected=-1
  picked=0
  effect=null
  popup('')
  schedule()
  save()
  render()
}
function launch(mode,confirmed=false) {
  if(profile.run&&!confirmed) {pendingMode=mode;return popup('replace')}
  const tutorial=mode==='story'&&!profile.done?1:0
  const seed=crypto.getRandomValues(new Uint32Array(1))[0]
  const game=start({mode,seed,date:date(),tutorial,level:mode==='story'?profile.level:0,demo:STEAM_DEMO})
  if(mode==='story' && !game.practice && !profile.signed) {
    pact=game
    sealChoice=profile.seal
    popup('')
    return render()
  }
  enter(game)
}
function leave() {
  if(platform.playgama) lastRoundAdKey=''
  if(room) room.stop()
  room=null
  inbox=[]
  seat=0
  run=null
  effect=null
  toast=0
  finishing=false
  stopFrames=0
  popup('')
  render()
}
function rewardOutcome() {
  if(platform.playgama) {
    if(run.phase==='RELIC_PICK' || (run.phase==='END' && run.winner===0)) {
      platform.levelCompleted(run.mode,run.act)
      if(run.act===4 && ['story','daily'].includes(run.mode)) platform.achievement()
    } else if(run.phase==='END') platform.levelFailed(run.mode,run.act)
  }
  profile.best=Math.max(profile.best,run.wins)
  profile.lastTurns=run.turns
  if(run.phase==='END') {
    profile.gold+=run.gold
    if(run.winner===0 && !run.demo && run.act===4) {
      if(['story','daily'].includes(run.mode)) profile.unlocked=Math.min(10,Math.max(profile.unlocked,run.level+1))
      if(run.mode==='daily' && run.date>profile.daily) {
        profile.streak=Date.parse(run.date)-Date.parse(profile.daily)===86400000?profile.streak+1:1
        profile.daily=run.date
      }
    }
  }
  if(run.phase==='RELIC_PICK' || (run.phase==='END' && run.winner===0)) {
    picked=0
    if(!effect) celebrate()
    if(native && reviewDue(profile,Date.now())) {
      profile.lastReview=Date.now()
      native.postMessage({type:'review'})
    }
  }
}
function celebrate() {
  sound('win')
  fx.burst(.5,.23,40,false)
}
function dispatch(a,remote=false) {
  if(effect)return
  const prev=run
  const next=apply(prev,a)
  if(prev===next.state) return
  if(online() && a.side===seat && !remote && !room.action(a)) return
  run=next.state
  if(platform.playgama) {
    // STAKE can lead straight to the next rack. Its break covers that shuffle too.
    if(a.type==='STAKE' && run.phase==='REVEAL_RACK') run.lastRoundAdKey=lastRoundAdKey=roundAdKey()
    if(a.type==='SHUFFLE') delete run.lastRoundAdKey
  }
  selected=-1
  notice=''
  speech=''
  toast=0
  let hold=0
  if(a.type==='SKIP_TUTORIAL') profile.done=true
  if(a.type==='SHUFFLE') sound('glass')
  if(a.type==='DRINK'||a.type==='FORCE') sound('tension')
  for (const e of next.events) {
    if(e.type==='FULL'&&e.side===seat) message(t('full'))
    if(e.type==='ITEM') {
      sound(({SHACKLES:'ice',WARD:'ward',CATALYST:'catalyst',CORK:'cork'})[e.id]||'glass')
      if(e.kind) {
        effect={kind:e.kind,target:seat}
        message(t('CORK')+' · '+t(e.kind.toLowerCase()),650)
        hold=620
      } else if(e.side===seat && e.id==='ORACLE') message('#'+(e.pos+1)+' · '+t(run.p[seat].known[e.pos].toLowerCase()))
      else if(e.delta) {
        message(t(e.id)+' '+(e.delta>0?'+':'')+e.delta+' ♥')
        if(!online() && e.delta<0 && run.p[e.side].hp===2)
          speech=t((e.side===seat?'taunt':'low')+(run.act-1))
      }
      else if(e.side!==seat) message(boss()+' · '+t(e.id),470)
      fx.burst(.5,.65,10,false)
    }
    if(e.type==='IMPACT') {
      const hex=e.kind==='HEX',self=e.target===seat,heavy=e.damage>=2
      sound(heavy?'crit':hex?'hex':'elixir')
      if(e.block) sound('ward')
      effect=Object.assign({actor:prev.turn,extra:!hex && e.target===prev.turn},e)
      if(!online()) {
        const low=run.p[e.target].hp>0 && run.p[e.target].hp<=2 && prev.p[e.target].hp>2
        const cue=!self && (low || !prev.awake && run.awake)?'low':
          self && low?'taunt':!self && hex?'hit':
          prev.turn!==seat && (effect.extra || self && e.damage)?'smug':''
        if(cue) speech=t(cue+(run.act-1))
      }
      stopFrames=hex && !profile.motion?(heavy?12:self?8:10):0
      hold=heavy?900:720
      const target=main.querySelector(self?'.health .hp':'.face').getBoundingClientRect()
      const x=(target.left+target.width/2)/innerWidth,y=(target.top+target.height/2)/innerHeight
      if(!profile.motion) {
        fx.ring(x,y,hex,heavy)
        fx.burst(x,y,heavy?60:hex?38:20,hex)
      }
      message('',hold)
    }
    if(e.type==='SOUL_LOCK') {
      sound('lock')
      if(!effect) effect={type:'IMPACT',target:e.target}
      effect.lock=true
      speech=t((e.target===seat?'taunt':'low')+(run.act-1))
      hold=1350
      message((effect.damage?'−'+effect.damage+' ♥ · ':'')+t('noHeal'),hold)
    }
    if(e.type==='EXTRA_TURN' && !effect.extra) message((run.turn===seat?t('you'):boss())+' · '+t('extra'),hold)
    if(e.type==='TUTORIAL_DONE') {
      if(!run.practice) profile.done=true
      hold=2000
      message('✦　'+t(run.practice?'practiceDone':'tutDone'),hold)
    }
    if(e.type==='SKIP' && !effect.lock) message('❄ '+t('SHACKLES'),630)
  }
  if(a.type==='PICK' && a.id && !profile.seen.includes(a.id)) profile.seen.push(a.id)
  if(!online() && !run.practice && run.phase!==prev.phase) {
    if(platform.playgama && (run.act!==prev.act || a.type==='REVIVE')) platform.levelStarted(run.mode,run.act)
    if(a.type==='REVIVE') profile.gold-=prev.gold
    rewardOutcome()
  }
  finishing=!!effect && ['RELIC_PICK','END','STAKE'].includes(run.phase)
  schedule(hold)
  save()
  render()
  if(stopFrames) {
    main.classList.add('still')
    if(effect.damage) main.classList.add(effect.damage>=2?'shake-heavy':'shake')
  }
}
function openRoom(kind) {
  popup('wait')
  room=platform.room({
    offline(){leave();popup('offline')},
    wait(id){code=id;popup('room')},
    start(side,id) {
      seat=side
      inbox=[]
      enter(start({mode:'online',seed:seedFor('hexvial-'+id)}))
    },
    action(a){inbox.push(a)},
    emote(i){if(online() && !effect){message(boss()+' '+emotes[i]);render()}}
  })
  room.open(kind,code)
}
async function showBreakInterstitial(placement) {
  if(!platform.playgama || busy) return
  busy=true
  try {await platform.interstitial(placement)} finally {busy=false}
}
function roundAdKey() {
  return run.seed+':'+run.act+':'+run.round
}
async function shuffleRack() {
  if(platform.playgama && !run.tutorial && !run.practice && !online() && run.round>1) {
    const key=roundAdKey()
    if(lastRoundAdKey!==key) {
      // A reload while the ad is open resumes this reveal without another request.
      run.lastRoundAdKey=lastRoundAdKey=key
      save()
      await showBreakInterstitial('round_transition')
      if(!run || run.phase!=='REVEAL_RACK' || roundAdKey()!==key) return
    }
  }
  dispatch({type:'SHUFFLE'})
}
async function stake() {
  if(platform.playgama) await showBreakInterstitial('round_transition')
  dispatch({type:'STAKE'})
}
async function replaceRun() {
  if(platform.playgama) await showBreakInterstitial('run_end')
  launch(pendingMode,true)
}
async function nextAct() {
  if(platform.playgama) await showBreakInterstitial('act_transition')
  dispatch({type:'PICK',id:run.offers[picked]})
}
async function goHome() {
  if(platform.playgama && run && !online() && !run.practice && !run.tutorial &&
      (run.phase==='END' || run.turns>0)) await showBreakInterstitial('run_end')
  if(run && run.phase==='END'&&!online()&&!run.practice) {
    profile.run=null
    run=null
    save()
  }
  leave()
}
async function rewarded(placement,action) {
  if(!canReward()||online()||busy) return
  busy=true
  let success=false
  try {success=await platform.reward(placement)} catch (_) {} finally {busy=false}
  const previous=document.querySelector('.feedback')
  if(previous) previous.remove()
  if(!success) {
    const note=document.createElement('div')
    note.className='feedback'
    note.setAttribute('role','status')
    note.textContent=t('noReward')
    document.body.appendChild(note)
    setTimeout(()=>note.remove(),1800)
  }
  if(success) {action();save();render()}
}
function click(k) {
  if(pact) return sign(k)
  if(busy || (effect && run && !modal && k!=='settings')) return
  if(run && (run.tutorial || run.practice) && !modal) {
    const target=main.querySelector('.spot')
    if(!target || (k!==target.dataset.do && k!=='skipTut' && !(k==='skip' && run.tutorial===1))) return
  }
  if(/^lang\d/.test(k)) {
    lang=Number(k.slice(4))
    if(platform.playgama) platform.write(langKey,codes[lang])
    save();render();popup('');return
  }
  if(/^num\d/.test(k)) {code=(code+k.slice(3)).slice(0,8);return popup('join')}
  if(/^emoji\d/.test(k)) {room.emote(Number(k.slice(5)));return popup('')}
  if(platform.playgama && k.length===8 && /^catalog[0-3]/.test(k)) return popup('relics',Number(k.slice(-1)))
  if(/^skin\d/.test(k)) {
    const n=Number(k.slice(4))
    const obtain=()=>{profile.skins.push(n);profile.skin=n;popup('skin')}
    if(profile.skins.includes(n)) profile.skin=n
    else if(profile.gold>=50) {profile.gold-=50;obtain()}
    else return rewarded('unlock_skin',obtain)
    save();render();return popup('skin')
  }
  if(/^item\d/.test(k)) {
    const n=Number(k.slice(4))
    if(run.tutorial) {
      const pointer=main.querySelector('.pointer')
      pointerOrigin={x:parseFloat(pointer.style.left),y:parseFloat(pointer.style.top)}
    }
    if(selected===n && run.p[seat].bag[n]!=='GLOVE') return click('use')
    selected=selected===n?-1:n
    render()
    return
  }
  if(/^foe\d/.test(k)) {
    const take=Number(k.slice(3)),id=run.p[1-seat].bag[take]
    if(!id)return
    if(run.p[seat].bag[selected]==='GLOVE') return dispatch({type:'USE',slot:selected,take,side:seat})
    selected=-1
    message(fit(t('hero')+' · '+t(id)+' — '+t('e'+ITEMS.indexOf(id))),2500)
    return render()
  }
  if(/^take\d/.test(k)) return dispatch({type:'USE',slot:selected,take:Number(k.slice(4)),side:seat})
  if(/^pick\d/.test(k)) {picked=Number(k.slice(4));render();return}
  switch(k) {
    case 'replayTut':return enter(start({tutorial:1,practice:true}))
    case 'skipTut':return run.practice?leave():dispatch({type:'SKIP_TUTORIAL'})
    case 'mixNow':return dispatch({type:'SHUFFLE'})
    case 'play':return profile.run?enter(profile.run):launch('story')
    case 'replaceRun':return replaceRun()
    case 'endless':if(!STEAM_DEMO)launch('endless');return
    case 'goDaily':return launch('daily')
    case 'level':profile.level=(profile.level+1)%(profile.unlocked+1);break
    case 'skip':if(run.phase==='REVEAL_RACK')return shuffleRack();return
    case 'use':return dispatch({type:'USE',slot:selected,side:seat})
    case 'drink':case 'force':return dispatch({type:k.toUpperCase(),side:seat})
    case 'actRule':
      selected=-1
      message(fit(t('law'+(run.act-1))),3200)
      return render()
    case 'bell':
      sound('bell')
      speech=t('q'+(run.act-1))
      message('',1800)
      render()
      const face=main.querySelector('.face')
      if(face) face.classList.add('shake')
      return
    case 'claim':return nextAct()
    case 'cash':return dispatch({type:'CASH'})
    case 'stake':return stake()
    case 'home':return goHome()
    case 'collect':profile=checkIn(profile,date());break
    case 'double':
      return rewarded('double_checkin',()=>{profile.double=profile.day;profile.gold+=5+5*((profile.checks-1)%7);popup('day')})
    case 'reroll':case 'revive':return rewarded(k,()=>dispatch({type:k.toUpperCase()}))
    case 'music':case 'sfx':profile[k+'Off']=!profile[k+'Off'];audio.mix();break
    case 'motion':case 'icons':profile[k]=!profile[k];break
    case 'rate':
      if(native)native.postMessage({type:'rate'})
      else if(RATE_URL)window.open(RATE_URL,'_blank','noopener')
      else if(platform.cn) window.open('https://www.taptap.cn/search/HexVial','_blank','noopener')
      return
    case 'send':return distribute(overlay.querySelector('canvas'),native)
    case 'enter':return openRoom('join')
    case 'create':case 'match':return openRoom(k)
    case 'join':code='';return popup(k)
    case 'erase':code=code.slice(0,-1);return popup('join')
    case 'invite':return platform.invite(code)
    case 'solo':return click('play')
    case 'close':
      if(['room','wait'].includes(modal)) return leave()
      return popup('')
    default:return popup(k)
  }
  save();render();popup(modal)
}
document.addEventListener('click',e=>{
  if(!profile || (platform.playgama && (paused || busy))) return
  const btn=e.target.closest('[data-do]')
  if(!btn && run && !run.tutorial && !modal && run.phase==='REVEAL_RACK') {audio.unlock();return click('skip')}
  if(!btn || btn.disabled || (!pact && performance.now()-lastClick<95))return
  lastClick=performance.now()
  audio.unlock()
  sound('click')
  click(btn.dataset.do)
})
function volume(el,value) {
  profile[el.dataset.meter]=Math.round(Math.min(100,Math.max(0,value)))
  el.firstChild.style.width=profile[el.dataset.meter]+'%'
  el.setAttribute('aria-valuenow',profile[el.dataset.meter])
  audio.mix()
  save()
}
function slide(e) {
  if(!profile || (platform.playgama && (paused || busy))) return
  const el=e.target.closest('.meter')
  if(!el || !e.buttons && e.type==='pointermove')return
  if(e.type==='pointerdown') {audio.unlock();el.setPointerCapture(e.pointerId)}
  const r=el.getBoundingClientRect()
  volume(el,100*(e.clientX-r.left)/r.width)
}
document.addEventListener('pointerdown',slide)
document.addEventListener('pointermove',slide)
document.addEventListener('keydown',e=>{
  if(!profile || (platform.playgama && (paused || busy))) return
  if(e.key==='Escape') click(modal?'close':'settings')
  const el=e.target.closest('.meter')
  if(platform.playgama && el && e.key.startsWith('Arrow')) e.preventDefault()
  if(el && e.key.startsWith('Arrow')) volume(el,profile[el.dataset.meter]+(['ArrowRight','ArrowUp'].includes(e.key)?5:-5))
})
window.addEventListener('resize',resize)
document.addEventListener('visibilitychange',()=>{liftClock=0})
if(window.visualViewport) window.visualViewport.addEventListener('resize',resize)
// WebKit can settle the safe-area insets without resizing the window.
if(typeof ResizeObserver!=='undefined') new ResizeObserver(resize).observe(stage)
let last=0,startupFrames=0
function tick(now) {
  requestAnimationFrame(tick)
  const dt=Math.max(0,Math.min(50,now-last))
  last=now
  if(document.hidden && !platform.playgama)return
  if(startupFrames<2) {
    if(++startupFrames===1) resize()
    else signalReady()
  }
  if(paused || document.hidden) {liftClock=0;return}
  audio.tick(tense && !modal,tense && main.classList.contains('soul-lock'))
  if(stopFrames>0) {
    stopFrames=Math.max(0,stopFrames-(platform.playgama?dt*60/1000:1))
    if(stopFrames===0)main.classList.remove('still')
    return
  }
  fx.tick(dt/1000,profile.motion,wide,main.classList.contains('soul-lock'))
  if(pact) return tickPact(now)
  if(!run || (modal&&!online()) || busy) {liftClock=0;return}
  // Keep the lift synchronized with scheduled WebAudio even across a slow paint.
  if(run.phase==='RESOLVING') {
    const current=performance.now()
    if(liftClock) remaining-=platform.playgama?Math.min(50,current-liftClock):current-liftClock
    liftClock=current
  } else remaining-=dt
  if(toast>0 && (toast-=dt)<=0) {
    if(run.practice && !run.tutorial) return leave()
    notice=''
    speech=''
    effect=null
    if(finishing && (run.phase==='RELIC_PICK' || (run.phase==='END' && run.winner===seat))) celebrate()
    finishing=false
    render()
  }
  if(effect)return
  if(remaining>0)return
  const phase=run.phase
  if(phase==='REVEAL_RACK' && run.tutorial!==1) shuffleRack()
  else if(phase==='SHUFFLING')dispatch({type:'DEAL'})
  else if(phase==='RESOLVING')dispatch({type:'IMPACT'})
  else if(plan)dispatch(plan)
  else if(online()&&phase===phases[1-seat]&&inbox.length) dispatch(inbox.shift(),true)
}
let readySent=false
function signalReady() {
  resize()
  if(readySent || !main.firstElementChild || !main.clientWidth || !main.clientHeight) return
  readySent=true
  document.documentElement.dataset.ready='hexvial-ready'
  if(platform.playgama) platform.ready()
  if(native) native.postMessage({type:'ready'})
}
boot()
