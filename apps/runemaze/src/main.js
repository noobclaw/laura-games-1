const get=id=>document.getElementById(id)
const safe=get('safe'),world=get('world'),controls=get('controls'),panel=get('panel')
const flags={platform:PLATFORM,trial:IOS_FREE_TRIAL,owned:false}
const storageKey='runemaze.v1'
let profile
try{profile=readSave(localStorage.getItem(storageKey))}catch{profile=readSave('')}
let savedProfile=null
let s=null,modal='',guide=0,practice=false,hero='aurelia',selected='',card=0,rotation=0,
 hover=null,inspect=null,deck=0,speed=1,drag=null,noticeTimer,returnRun=null,storePrice='',pending=false
function save(){
 if(practice)return
 const data=JSON.stringify(profile)
 try{localStorage.setItem(storageKey,data)}catch{}
 platformSave(data)
}
function tr(key){return (words[profile.lang]||Object.values(words)[0])[key]}
function day(){return new Date().toISOString().slice(0,10)}
function toast(msg){
 get('toast').textContent=msg;clearTimeout(noticeTimer)
 noticeTimer=setTimeout(()=>get('toast').textContent='',1750)
}
function resize(){
 const w=safe.clientWidth,h=safe.clientHeight
 wide=!!s&&w>h*1.2
 W=wide?1150:390;H=wide?680:s?790:844
 cell=wide?64:39;left=wide?23:19.5;topY=wide?77:74
 scale=min(w/W,h/H);dpr=min(3,devicePixelRatio*scale)
 safe.className=s?'':'title'
 if(!s)sky=null
 world.className=(wide?'wide ':'')+(profile.reduced?'reduced':'')
 Object.assign(world.style,{width:W+'px',height:H+'px',transform:'translate(-50%,-50%) scale('+scale+')'})
 canvas.width=Math.round(W*dpr);canvas.height=Math.round(H*dpr);terrain=null
 g.setTransform(dpr,0,0,dpr,0,0);g.lineCap='round';g.lineJoin='round'
 renderUI()
}
function inside([x,y]){return x>=0&&x<9&&y>=0&&y<13}
function preview(){
 return s&&hover&&!selected&&!inspect&&s.phase==='build'?previewBlock(s,card,...hover,rotation):null
}
function ghostCells(){
 return selected?footprint(towers[selected].size,...hover):s.hand[card]?cells(s.hand[card].id,...hover,rotation):[]
}
function hoverTower(){
 if(!selected||!hover)return
 let size=towers[selected].size
 return {id:selected,x:hover[0],y:hover[1],cx:hover[0]+(size-1)/2,cy:hover[1]+(size-1)/2,size,level:1}
}
function resetSelection(){
 selected='';inspect=null;card=rotation=deck=0;hover=null;drag=null
 if(guide===1)hover=[4,4]
 if(guide===2){selected='solar';hover=[4,4]}
 if(guide===4)hover=[5,4]
}
function launch(stage=1,mode='campaign',tutorial=false){
 if(!access(flags,mode==='campaign'?stage:mode)||!access(flags,hero)){show('unlock');return}
 s=create({stage,mode,hero:tutorial?'aurelia':hero})
 guide=tutorial?1:0;modal='';speed=1;fx=[];acc=freeze=shake=0;resetSelection();resize()
 if(mode==='daily')toast(tr('mod'+s.modifier))
 platformPlaying(true)
}
function home(){
 platformPlaying(false)
 if(savedProfile){profile=savedProfile;savedProfile=null;levels()}
 if(practice&&returnRun){
  ;({s,guide,hero,speed}=returnRun);returnRun=null;modal='pause'
 }else{s=null;guide=0;modal=''}
 practice=false;resetSelection();fx=[];resize()
}
function skip(){
 guide=0;profile.tutorial=true;save();resetSelection()
}
function show(id){modal=id;get('toast').textContent='';renderUI();panel.scrollTop=0}
function advancePhase(){
 if(s.phase==='build'&&guide===3)guide=4
 if(s.phase==='draft'){modal='draft';sound('draft')}
 if(['win','loss'].includes(s.phase)){
  modal=s.phase;platformPlaying(false)
  if(modal==='win'){
   sound('win')
   if(s.mode==='campaign'&&!practice){
    profile.stage=max(profile.stage,min(12,s.stage+1))
    if(s.stage%3===0&&Date.now()-profile.installed>=259200000&&Date.now()-profile.review>=2592000000){
     platformReview();profile.review=Date.now()
    }
   }
  }
 }
 if(s.mode==='endless'&&!practice)profile.best=max(profile.best,s.wave-(s.phase==='loss'?1:0))
 save();resetSelection();renderUI()
}
function place(point){
 if(!s||modal||!inside(point))return
 if(guide&&(![1,2,4].includes(guide)||String(point)!==(guide===4?'5,4':'4,4'))){resetSelection();return}
 get('toast').textContent=''
 const existing=towerAt(s,...point)
 if(existing){selected='';inspect=existing;hover=null;renderUI();return}
 if(s.phase!=='build')return
 hover=point
 if(inspect){resetSelection();renderUI();return}
 if(selected){
  if(!build(s,selected,...point)){toast(tr('mount'));return}
  let built=s.towers.at(-1)
  if(guide)guide=3
  resetSelection()
  if(!guide)inspect=built
 }else{
  const p=preview()
  if(!p?.valid){toast(tr(p?.reason==='SEALED'?'sealed':'invalid'));return}
  if(!placeBlock(s,card,...point,rotation))return
  addEffect({kind:'drop',x:point[0],y:point[1],points:s.history.at(-1).points,fusion:p.new2x2Pads.length})
  addEffect({kind:'steps',x:point[0],y:point[1],v:p.deltaSteps})
  if(guide)guide++
  resetSelection()
 }
 sound('drop');renderUI()
}
function btn(id,text=tr(id),cls='',disabled=false){
 return '<button id="'+id+'" class="'+cls+'" '+(disabled?'disabled':'')+'>'+text+'</button>'
}
const img=id=>'<img draggable="false" alt="" src="sprites/'+id+'.png">'
function row(...items){return '<div class="row">'+items.join('')+'</div>'}
function entry(id,icon,label,desc,cls=''){
 return btn(id,icon+'<span>'+label+'<small>'+desc+'</small></span>','entry '+cls)
}
function titleUI(){
 const lock=access(flags,'daily')?'':'<i class="mode-lock" aria-hidden="true">🔒</i>'
 return btn('help','?','round')+btn('settings','⚙','round')+btn('play',tr('play'),'primary')+
 (lock?btn('unlock','🔒 '+tr('unlock')):btn('hero','✦ '+tr(hero)))+
 '<div id="tag">'+(lock?tr('trial'):tr('chapter'+floor((profile.stage-1)/3)))+'</div>'+
 '<div id="modes">'+['daily','codex','endless'].map((id,i)=>btn(id,'<b>'+['◈','☷','∞'][i]+'</b>'+tr(id)+(i===1?'':lock))).join('')+'</div>'
}
function mini(c,i){
 let points=cells(c.id,0,0,i===card?rotation:0)
 let w=max(...points.map(p=>p[0]))+1,h=max(...points.map(p=>p[1]))+1
 return btn('card'+i,'<div class="shape">'+points.map(([x,y])=>'<i style="left:'+(22+(x-w/2)*13)+'px;top:'+(22+(y-h/2)*13)+'px"></i>').join('')+'</div>'+
 (c.rune?'<span style="color:'+colors[runes.indexOf(c.rune)]+'">'+sigils[runes.indexOf(c.rune)]+' '+tr(c.rune)+'</span>':tr('block')),!selected&&card===i?'chosen':'')
}
function dock(){
 const start=btn('start',tr('start'),'primary'),close=btn('clear','✕')
 if(inspect){
  const t=inspect,a=stats(s,t)
  return '<div id="details">'+(wide?img(t.id):'')+tr(t.id)+' · '+tr('level')+' '+t.level+'<br>'+(t.id==='beacon'?tr('GOLD')+' +'+a.income:tr('dps')+' '+Math.round(a.dps))+' · '+tr('kills')+' '+t.kills+
  '<br>'+[...new Set(a.marks.filter(Boolean))].map(tr).join(' + ')+'</div>'+
  row(btn('upgrade',t.level===3?'✦✦✦':tr('upgrade')+' '+price(t), '',s.phase!=='build'||t.level===3||s.gold<price(t)),btn('target',tr(targets[t.mode])),btn('sell',tr('sell')+' '+refund(s,t),'',s.phase!=='build'))+
  row(close,s.phase==='build'?start:'')
 }
 if(s.phase==='wave')return '<div id="details"><div id="march"></div>'+tr('wave')+' '+s.wave+'<br>◈ '+s.relics.length+' · '+tr('kills')+' <span id="kills"></span></div>'+row(btn('codex'),btn('pause2',tr('pause')))
 const list=Object.keys(towers).slice((deck-1)*4,deck*4)
 let cards=deck?list.map(id=>btn('pick-'+id,img(id)+'<span>'+tr(id)+'</span><em>● '+towers[id].cost+'</em>',id===selected?'chosen':'')).join(''):s.hand.map(mini).join('')
 const tabs=row(...['blocks','towers','arcane','giant'].map((id,i)=>btn('tab'+i,tr(id),deck===i?'chosen':'')))
 return tabs+'<div id="deck">'+(cards||'<div id="details">'+tr('empty')+'</div>')+'</div>'+
 row(deck?btn('clear','✕'):btn('rotate','↻'),deck?'':btn('reroll','⇄ '+s.refresh,'',!s.refresh),btn('undo','↶ '+tr('undo')),start)
}
function header(){
 let label=s.mode==='campaign'?tr('stage')+' '+(s.chapter+1)+'–'+((s.stage-1)%3+1):tr(s.mode)
 return '<div id="header">'+btn('pause','Ⅱ')+'<span id="hp"></span><strong>'+label+
 '<small>'+tr('wave')+' '+(s.wave+(s.phase==='build'?1:0))+'/'+(s.waves===Infinity?'∞':s.waves)+'</small></strong><span id="coins"></span>'+btn('speed',speed+'×')+'</div><div id="boss" hidden></div>'
}
function hud(){
 if(!get('hp'))return
 get('hp').textContent='♥ '+s.hp;get('coins').textContent='● '+s.gold
 if(get('kills'))get('kills').textContent=s.towers.reduce((n,t)=>n+t.kills,0)
 const march=get('march')
 if(march){
  const lineup=[...new Set(s.units.map(e=>e.id))].slice(0,5)
  const key=lineup.join(',')
  if(key!==march.dataset.key){
   march.innerHTML=lineup.map(img).join('')
   march.dataset.key=key
  }
 }
 const boss=s.units.find(e=>e.boss),bar=get('boss')
 bar.hidden=!boss
 if(boss){bar.textContent=tr(boss.id);bar.style.setProperty('--pct',100*boss.hp/boss.max+'%')}
}
function spotlight(){
 if(!guide||modal)return
 let html=btn('skip')
 if(s.phase==='build'){
  let start=guide===3||guide===5
  let [x,y]=pos(guide===4?5:4,4)
  let r=start?get('start').getBoundingClientRect():null,b=world.getBoundingClientRect()
  let box=r?[(r.x-b.x)/scale,(r.y-b.y)/scale,r.width/scale,r.height/scale]:[x-cell*.59,y-cell*.59,cell*1.18,cell*1.18]
  html+='<div id="spot" style="left:'+box[0]+'px;top:'+box[1]+'px;width:'+box[2]+'px;height:'+box[3]+'px"></div>'+
  '<div id="guide">'+guide+'/5 · '+tr('tip'+guide)+'</div>'
 }
 controls.insertAdjacentHTML('beforeend',html)
}
function settings(){
 let picker='<select id="language">'+Object.keys(words).map(k=>'<option value="'+k+'" '+(profile.lang===k?'selected':'')+'>'+languages[k]+'</option>').join('')+'</select>'
 return (Object.keys(words).length>1?picker:'')+platformLinks()+
 ['music','sfx'].map(k=>'<label>'+tr(k)+volumeControl(k)+'</label>').join('')+
 btn('reduced',(profile.reduced?'☑ ':'☐ ')+tr('reduced'))+storeSettings()+
 btn('seal','✦ '+tr('seal')+' '+profile.seals+'/7','',profile.day===day()||practice)+
 (profile.seals?btn('theme','◈ '+tr('theme')+' '+profile.theme):'')+row(btn('share'),rateLink())
}
function modalUI(){
 if(!modal)return ''
 let body='',heading=tr(modal),closable=true
 if(modal==='settings')body=settings()
 if(modal==='pause')body=btn('resume',tr('resume'),'primary')+row(btn('help'),btn('settings'))+btn('home')
 if(modal==='help')body=entry('rule1',img('portal'),'➜ '+tr('steps'),tr('rule1'))+
 entry('rule2',img('solar'),'⚔ '+tr('towers'),tr('rule2'))+
 entry('rule3',img('pedestal'),'2×2',tr('rule3'))+btn('replay',tr('replay'),'primary')
 if(modal==='codex'){
  body=Object.keys(towers).map(id=>{
   const d=towers[id]
   return entry('info-'+id,img(id),tr(id)+' · '+d.size+'×'+d.size+' · ● '+d.cost,tr('desc'+id))
  }).join('')+runes.map((r,i)=>'<p style="color:'+colors[i]+'">'+sigils[i]+' '+tr(r)+' '+(i===5?'+30%':'+14% / +28%')+'</p>').join('')+
  buffs.map((b,i)=>'<p>'+glyphs[i]+' '+tr(b)+' '+['+40%','+35%','+25%','×2','+30%'][i]+'</p>').join('')+
  relics.map((k,i)=>'<p>'+(s?.relics.includes(k)?'✓ ':'◈ ')+tr(k)+'</p>').join('')
 }
 if(modal==='hero'||modal==='stages'){
  const heroes=['aurelia','bram','lyra']
  body=heroes.map(h=>entry('hero-'+h,img({aurelia:'core',bram:'railgun',lyra:'prism'}[h]),(access(flags,h)?'':'🔒 ')+tr(h),tr('desc'+h),hero===h?'chosen':'')).join('')
  for(let c=0;c<4;c++)body+='<h3>'+tr('chapter'+c)+'</h3>'+row(...[1,2,3].map(j=>{
   let i=c*3+j
   return btn('stage-'+i,(access(flags,i)?'':'🔒 ')+(c+1)+'–'+j,i===profile.stage?'chosen':'')
  }))
 }
 if(modal==='unlock')body=storePanel()
 if(modal==='draft'){
  closable=false
  if(guide)heading='5/5 · '+heading
  body=s.choices.map((k,i)=>entry('choose-'+k,img(['core','prism','beacon'][i]),'✦ '+(i+1),tr(k))).join('')+(guide?btn('skip'):'')
 }
 if(modal==='win'||modal==='loss'){
  closable=false
  body=(s.stage===12&&s.mode==='campaign'&&modal==='win'?'<p>'+tr('ending')+'</p>':'')+
  '<p>'+tr('wave')+' '+s.wave+' · '+tr('kills')+' '+s.towers.reduce((n,t)=>n+t.kills,0)+'</p>'+
  (modal==='win'&&s.stage<12&&s.mode==='campaign'&&!practice?btn('next',tr('next'),'primary'):'')+
  row(btn('retry'),btn('share'))+btn('home')
 }
 if(modal==='daily'||modal==='endless'){
  body='<p>'+(modal==='daily'?day()+' · '+tr('mod'+create({mode:'daily'}).modifier):tr('best')+' '+profile.best)+'</p>'+btn('begin',tr('play'),'primary')
 }
 return '<div>'+(closable?btn('close','✕'):'')+'<h2>'+heading+'</h2></div>'+body
}
function renderUI(){
 document.documentElement.lang=profile.lang;document.title=tr('name')
 controls.innerHTML=s?header()+'<div id="dock">'+dock()+'</div>':titleUI()
 if(s){hud();spotlight()}
 get('veil').hidden=!modal;panel.innerHTML=modalUI()
 if(s&&s.phase==='build'&&!inspect&&!guide)get('dock').insertAdjacentHTML('beforeend',rewardButton())
}


function share(){
 let c=document.createElement('canvas');c.width=1080;c.height=1350
 let ctx=c.getContext('2d')
 let bg=ctx.createLinearGradient(0,0,0,1350)
 bg.addColorStop(0,'#061127');bg.addColorStop(.5,'#124274');bg.addColorStop(1,'#071021')
 ctx.fillStyle=bg;ctx.fillRect(0,0,1080,1350)
 ctx.strokeStyle=gold;ctx.lineWidth=5;ctx.strokeRect(34,34,1012,1282)
 ctx.textAlign='center'
 const label=(v,y,n,c)=>{ctx.font='bold '+n+'px Georgia';ctx.fillStyle=c;ctx.fillText(v,540,y,928)}
 label(tr('name'),192,124,gold)
 ctx.drawImage(art.A,150,195,780,780)
 label(s?tr('chapter'+s.chapter):tr('endless'),1020,57,ivory)
 label(s?tr('wave')+' '+s.wave+' · '+tr('kills')+' '+s.towers.reduce((n,t)=>n+t.kills,0):tr('best')+' '+profile.best,1145,72,cyan)
 label(s?.phase==='win'?tr('win'):day(),1254,48,gold)
 const png=c.toDataURL()
 if(platformShare(png))return
 let link=document.createElement('a');link.href=png;link.download='runemaze.png';link.click()
}
function act(id){
 if(adActive()||!id||id.startsWith('rule')||id.startsWith('info-'))return
 if(!modal&&guide&&!['skip','pause','speed','pause2'].includes(id)&&!(id==='start'&&[3,5].includes(guide)))return
 const [action,value]=id.split('-')
 switch(action){
 case 'play':return profile.tutorial?show('stages'):launch(1,'campaign',true)
 case 'help':case 'settings':case 'pause':case 'codex':case 'unlock':return show(action)
 case 'pause2':return show('pause')
 case 'daily':case 'endless':return show(access(flags,id)?id:'unlock')
 case 'begin':return launch(1,modal)
 case 'hero':
  if(value){if(!access(flags,value))return show('unlock');hero=value}
  return show('stages')
 case 'stage':return launch(Number(value))
 case 'retry':return launch(s.stage,s.mode,practice)
 case 'next':return launch(s.stage+1)
 case 'home':return home()
 case 'resume':return show('')
 case 'close':return show(s?['win','loss','draft'].includes(s.phase)?s.phase:modal==='pause'||modal==='codex'?'':'pause':'')
 case 'replay':
  if(!practice){savedProfile=profile;profile={...profile};returnRun=s?{s,hero,guide,speed}:null;practice=true}
  return launch(1,'campaign',true)
 case 'skip':if(!practice)skip();else guide=0;break
 case 'share':return share()
 case 'reduced':profile.reduced=!profile.reduced;save();return resize()
 case 'seal':
  if(!practice&&profile.day!==day()){profile.day=day();profile.seals=min(7,profile.seals+1);profile.theme=profile.seals;save()}
  break
 case 'theme':profile.theme=(profile.theme+1)%(profile.seals+1);save();break
 case 'choose':
  if(choose(s,value)){
   if(guide&&practice)return home()
   if(guide)skip()
   modal='';return advancePhase()
  }
  return
 case 'start':if(startWave(s))resetSelection();break
 case 'speed':speed=speed===1?2:speed===2?3:1;break
 case 'upgrade':upgrade(s,inspect);break
 case 'target':inspect.mode=(inspect.mode+1)%4;break
 case 'sell':if(sell(s,inspect))resetSelection();break
 case 'clear':resetSelection();break
 case 'rotate':rotation=(rotation+1)%4;break
 case 'reroll':reroll(s);resetSelection();break
 case 'undo':if(!undo(s))toast(tr('invalid'));resetSelection();break
 case 'pick':selected=value;hover=null;break
 default:
  if(id.startsWith('tab')){resetSelection();deck=Number(id.at(-1))}
  else if(id.startsWith('card')){card=Number(id.at(-1));rotation=0;selected='';hover=null}
  else return platformAction(id)
 }
 renderUI()
}
function toGrid(e){
 let b=canvas.getBoundingClientRect()
 const p=grid((e.clientX-b.x)/scale,(e.clientY-b.y)/scale)
 if(wide&&selected&&towers[selected].size===2)p[0]--
 return p
}
document.addEventListener('pointerdown',e=>{
 if(adActive())return
 wake()
 if(modal||!s||e.button!==0)return
 const b=e.target.closest('#deck button')
 if(e.target!==canvas&&!b)return
 if(b&&!guide)act(b.id)
 drag={id:e.pointerId,fromCard:!!b}
 world.setPointerCapture(e.pointerId)
 if(!b&&inside(toGrid(e)))hover=toGrid(e)
})
document.addEventListener('pointermove',e=>{
 if(!s||modal||guide&&!drag||inspect)return
 if(drag||e.pointerType==='mouse')hover=inside(toGrid(e))?toGrid(e):null
})
document.addEventListener('pointerup',e=>{
 if(e.pointerId!==drag?.id)return
 drag=null;place(toGrid(e))
})
document.addEventListener('pointercancel',()=>{drag=null;hover=null})
document.addEventListener('click',e=>{
 const b=e.target.closest('button')
 if(!b||b.disabled||b.closest('#deck')&&e.detail)return
 sound('click');act(b.id)
})
document.addEventListener('input',e=>{
 if(e.target.id==='language'){
  profile.lang=e.target.value;save();renderUI();return
 }
 if(['music','sfx'].includes(e.target.id)){
  profile[e.target.id]=Number(e.target.value);levels();save()
 }
})
window.addEventListener('keydown',e=>{
 if(e.repeat){e.preventDefault();return}
 if(e.key==='Escape'){
  if(get('close'))act('close')
  else if(s&&!modal)act('pause')
 }
 if(s&&!modal&&!deck&&e.key.toLowerCase()==='r')act('rotate')
})
let previous=0,acc=0
function frame(now){
 let dt=previous?min(.1,(now-previous)/1000):0;previous=now
 if(!document.hidden){
  music()
  if(!modal&&!adActive()){
   freeze-=dt
   const delta=freeze>0?0:dt*(s?speed:1)
   time+=delta;shake-=dt
   for(let e of fx)e.age+=delta
   fx=fx.filter(e=>e.age<e.life)
   if(s?.phase==='wave'){
    acc+=delta
    while(acc>=1/60&&s.phase==='wave'){
     tick(s,1/60);acc-=1/60
     for(let e of s.events){
      addEffect(e)
      if(e.kind!=='number')sound(e.kind)
     }
     s.events.length=0
     if(freeze>0)break
    }
    if(s.phase!=='wave'){acc=0;advancePhase()}
    else hud()
   }
  }
  seed=2871
  rect(0,0,W,H,navy)
  if(s){
   g.save()
   if(shake>0&&!profile.reduced)g.translate(sin(now)*3,cos(now)*3)
   paintBoard(s,preview());g.restore()
  }else title()
 }
 requestAnimationFrame(frame)
}
async function boot(){
 if(!words[profile.lang])profile.lang=Object.keys(words)[0]
 save()
 await Promise.all(['A','pedestal','portal','core',...Object.keys(towers),...enemies,...bosses].map(async id=>{
  let im=art[id]=new Image();im.src='sprites/'+id+'.png';await im.decode()
 }))
 window.addEventListener('resize',resize)
 resize();frame(performance.now());platformInit()
 document.body.dataset.ready='runemaze-ready'
}
boot()
