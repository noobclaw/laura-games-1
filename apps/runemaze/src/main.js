const {min,max,floor}=Math
const canvas=document.querySelector('canvas'),crest=document.querySelector('.crest')
const colors=['#ff8564','#59deff','#61ffa9','#de9dff','#ff90cb','#ffcf43']
const sigils=['◆','❄','✧','ϟ','✦','●'],glyphs=['⚔','➤','◎','✦','●']
let wide=false,difficulty='standard',back='',hinted=false
const runKey='runemaze.run.v1'
let checkpoint=null
try{checkpoint=restoreRun(localStorage.getItem(runKey))}catch{}
function saveRun(clear=false){
 if(practice||!s||!clear&&!['build','draft'].includes(s.phase))return
 const raw=clear?null:serializeRun({...s,guide})
 checkpoint=restoreRun(raw)
 try{if(raw)localStorage.setItem(runKey,raw);else localStorage.removeItem(runKey)}catch{}
 platformSave(raw,runKey)
}
function resumeRun(){
 if(!checkpoint)return
 if(!access(flags,checkpoint.mode==='campaign'?checkpoint.stage:checkpoint.mode)||!access(flags,checkpoint.hero))return show('unlock')
 // A resumed wave must never mutate the checkpoint offered on returning home.
 s=restoreRun(serializeRun(checkpoint));hero=s.hero;difficulty=s.difficulty;guide=s.guide||0
 modal=s.phase==='draft'?'draft':'';speed=1;acc=0
 resetSelection();resize();platformPlaying(true)
}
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
 saveRun();platformSave(data)
}
function tr(key){return (words[profile.lang]||Object.values(words)[0])[key]}
function day(){return localDay()}
function toast(msg){
 get('toast').textContent=msg;clearTimeout(noticeTimer)
 noticeTimer=setTimeout(()=>get('toast').textContent='',1750)
}
function resize(){
 wide=innerWidth>=innerHeight*1.2
 world.className=profile.reduced?'reduced':''
 view.sizeView(s)
 view.draw(s,visualState(),0,0)
 renderUI()
}
function inside([x,y]){return x>=0&&x<9&&y>=0&&y<13}
function preview(){
 return s&&hover&&!deck&&!selected&&!inspect&&s.phase==='build'?previewBlock(s,card,...hover,rotation):null
}
function ghostCells(){
 return selected?footprint(towers[selected].size,...hover):card===-1?[hover]:s.hand[card]?cells(s.hand[card].id,...hover,rotation):[]
}
function hoverTower(){
 if(!selected||!hover)return
 let size=towers[selected].size
 return {id:selected,x:hover[0],y:hover[1],cx:hover[0]+(size-1)/2,cy:hover[1]+(size-1)/2,size,level:1}
}
function resetSelection(){
 hinted=false;selected='';inspect=null;card=rotation=deck=0;hover=null;drag=null
 if(guide===1)hover=[4,4]
 if(guide===2){selected='solar';hover=[4,4]}
 if(guide===4)hover=[5,4]
}
function launch(stage=1,mode='campaign',tutorial=false){
 if(!access(flags,mode==='campaign'?stage:mode)||!access(flags,hero)){show('unlock');return}
 s=create({stage,mode,difficulty:tutorial?'standard':difficulty,talents:tutorial?{}:profile.talents,hero:tutorial?'aurelia':hero})
 guide=tutorial?1:0;modal='';speed=1;acc=0;resetSelection();saveRun();resize()
 if(mode==='daily')toast(tr('mod'+s.modifier))
 platformPlaying(true)
}
function home(){
 platformPlaying(false)
 if(savedProfile){profile=savedProfile;savedProfile=null;levels()}
 if(practice&&returnRun){
  ;({s,guide,hero,speed}=returnRun);returnRun=null;modal='pause'
 }else{s=null;guide=0;modal=''}
 practice=false;resetSelection();resize()
}
function skip(){
 guide=0;profile.tutorial=true;save();resetSelection()
}
function show(id){modal=id;get('toast').textContent='';renderUI();panel.scrollTop=0}
function advancePhase(){
 if(!practice){profile.sparks+=s.sparks;s.sparks=0}

 if(s.phase==='build'&&guide===3)guide=4
 if(s.phase==='draft'){modal='draft';sound('draft')}
 if(['win','loss'].includes(s.phase)){
  modal=s.phase;saveRun(true);platformPlaying(false)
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
 if(existing&&!(hinted&&String(hover)===String(point)&&preview()?.valid)){selected='';inspect=existing;hover=null;renderUI();return}
 if(s.phase!=='build')return
 hover=point
 if(inspect){resetSelection();renderUI();return}
 if(deck&&!selected)return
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
  view.effect({kind:'drop',x:point[0],y:point[1],points:s.history.at(-1).points,fusion:p.new2x2Pads.length})
  if(p.new2x2Pads.length)sound('fusion')
  if(guide)guide++
  resetSelection()
 }
 sound('drop');saveRun();renderUI()
}
function btn(id,text=tr(id),cls='',disabled=false){
 return '<button id="'+id+'" class="plate '+cls+'" '+(disabled?'disabled':'')+'>'+text+'</button>'
}
const icon=id=>'<svg><use href="#'+id+'"/></svg>'
const img=id=>view.portraits[id]?'<img draggable="false" alt="" src="'+view.portraits[id]+'">':
 '<b class="symbol">'+({portal:'◎',pedestal:'▦',core:'◈'}[id]||tr(id))+'</b>'
function row(...items){return '<div class="row">'+items.join('')+'</div>'}
function entry(id,icon,label,desc,cls=''){
 return btn(id,icon+'<span>'+label+'<small>'+desc+'</small></span>','entry '+cls)
}
function titleUI(){
 const lock=access(flags,'daily')?'':'<i class="mode-lock" aria-hidden="true">🔒</i>'
 const resume=checkpoint?btn('continue',tr('continue')+'<small>'+tr('stage')+' '+checkpoint.stage+' · '+tr('wave')+' '+(checkpoint.wave+(checkpoint.phase==='build'?1:0))+'</small>'):''
 return btn('help','?','circle')+btn('settings','⚙','circle')+
 '<footer><div class="row">'+btn('play',tr('play'),'hero')+resume+'</div>'+
 row(lock?btn('unlock',tr('unlock')):btn('hero','✦ '+tr(hero)),btn('talents',tr('talents')+' ✦ '+profile.sparks))+
 '<nav>'+['daily','codex','endless'].map((id,i)=>btn(id,'<b>'+['◈','☷','∞'][i]+'</b>'+tr(id)+(i===1?'':lock))).join('')+'</nav></footer>'
}
function mini(c,i){
 const points=cells(c.id,0,0,i===card?rotation:0)
 const w=max(...points.map(p=>p[0]))+1,h=max(...points.map(p=>p[1]))+1
 const stones=points.map(([x,y])=>'<g transform="translate('+(32+(x-w/2)*14)+' '+(30+(y-h/2)*14)+')"><path d="M0 4 3 1H11L14 4V14L11 17H3L0 14Z" stroke="#1a1621" fill="#746350"/><path fill="#d0b995" d="M1 3 3 1H11L13 3V12L11 14H3L1 12Z"/><path d="M2 12V3L4 2H11" stroke="#fff2c0" stroke-width="2" fill="none"/><path fill="#897762" d="M4 12 10 10 13 5V12Z"/></g>').join('')
 const gem=c.rune?'<g transform="translate(52 34)"><path d="M0-10 9-3 7 7 0 11-8 6-10-3Z" stroke="#ffcd71" stroke-width="2" fill="'+colors[runes.indexOf(c.rune)]+'"/><path d="M0-8 6-2 0 7-6-2Z" fill="#fff5"/><path d="M0-8V0L-6-2Z" fill="white"/></g>':''
 return btn('card'+i,'<svg viewBox="0 0 64 60">'+stones+gem+'</svg><span>'+tr(c.rune||'block')+'</span>','piece '+(!selected&&card===i?'chosen':''))
}
function dock(){
 const start=btn('start',icon('swords')+tr('start'),'hero'),close=btn('clear','✕')
 if(inspect){
  const t=inspect,a=stats(s,t)
  return '<div id="details">'+(wide?img(t.id):'')+tr(t.id)+' · '+tr('level')+' '+t.level+'<br>'+(t.id==='beacon'?tr('GOLD')+' +'+a.income:tr('dps')+' '+Math.round(a.dps))+' · '+tr('dmg')+' <span id="damage">'+floor(t.damage)+'</span> · '+tr('kills')+' <span id="tkills">'+t.kills+'</span>'+
  '<br>'+[...new Set(a.marks.filter(Boolean))].map(tr).join(' + ')+'</div>'+
  row(btn('upgrade',t.level===3?'✦✦✦':tr('upgrade')+' '+price(t), '',s.phase!=='build'||t.level===3||s.gold<price(t)),btn('target',tr(targets[t.mode])),btn('sell',tr('sell')+' '+refund(s,t),'',s.phase!=='build'))+
  row(close,s.phase==='build'?start:'')
 }
 if(s.phase==='wave')return '<div id="details"><div id="march"></div>'+tr('wave')+' '+s.wave+'<br>◈ '+s.relics.length+' · '+tr('kills')+' <span id="kills"></span></div>'+row(btn('codex'),btn('pause2',tr('pause')))
 const list=Object.keys(towers).slice((deck-1)*4,deck*4)
 let cards=deck?list.map(id=>btn('pick-'+id,img(id)+'<strong>'+tr(id)+'</strong><span>'+icon('coin')+towers[id].cost+'</span>','card '+(id===selected?'chosen':''))).join(''):s.hand.map(mini).join('')
 const tabs=row(...['blocks','towers','arcane','giant'].map((id,i)=>btn('tab'+i,tr(id),deck===i?'chosen':'')))
 const counts={}
 for(const id of wavePreview(s))counts[id]=(counts[id]||0)+1
 const next='<div class="plate" id="upcoming"><b>'+tr('upcoming')+'</b>'+Object.entries(counts).map(([id,n])=>'<span>'+(bosses.includes(id)?'♛ ':'')+tr(id)+' ×'+n+'</span>').join('')+'</div>'
 const tools=deck?btn('clear','✕'):btn('rotate','↻')+btn('reroll','⇄ '+(s.refresh||'●15'),'',!s.refresh&&s.gold<15)+
 btn('keystone','1×1 '+icon('coin')+keystoneCost(s),card===-1?'chosen':'',!s.keystonesLeft||s.gold<keystoneCost(s))
 return next+tabs+'<div id="deck">'+(cards||'<div id="details">'+tr('empty')+'</div>')+'</div>'+
 row(tools,btn('undo','↶'),start)
}
function header(){
 const label=s.mode==='campaign'?tr('stage')+' '+(s.chapter+1)+'–'+((s.stage-1)%3+1):tr(s.mode)
 return '<header><div class="plate stat">'+icon('heart')+'<span id="hp"></span></div><div class="plate stage">'+label+
 '<small>'+tr('wave')+' '+(s.wave+(s.phase==='build'?1:0))+'/'+(s.waves===Infinity?'∞':s.waves)+'</small></div><div class="plate stat">'+icon('coin')+'<span id="coins"></span></div>'+
 btn('speed',speed+'×','circle')+btn('pause',icon('pauseIcon'),'circle')+btn('hint',icon('hintIcon'),'circle',s.phase!=='build')+'</header><div id="boss" hidden><strong></strong><div><i></i></div></div>'
}
function hud(){
 if(!get('hp'))return
 get('hp').textContent=s.hp;get('coins').textContent=s.gold
 if(get('damage')){get('damage').textContent=floor(inspect.damage);get('tkills').textContent=inspect.kills}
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
 if(boss){bar.firstChild.textContent=tr(boss.id);bar.querySelector('i').style.width=100*boss.hp/boss.max+'%'}
}
function spotlight(){
 if(!guide||modal)return
 let html=btn('skip')
 if(s.phase==='build'){
  let start=guide===3||guide===5
  let [x,y]=view.project(guide===4?5:4,4)
  let r=start?get('start').getBoundingClientRect():null
  let box=r?[r.x,r.y,r.width,r.height]:[x-25,y-28,50,50]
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
 if(modal==='talents'){
  heading+=' · ✦ '+profile.sparks
  body=Object.entries(profile.talents).map(([id,n])=>entry('learn-'+id,
   '<b class="symbol">'+['◈','▣','♜','✧','♛','⇄','⚒','✦'][nodes.indexOf(id)]+'</b>',
   tr(id)+' · '+n+'/3',n===3?'✦✦✦':'✦ '+costs[n],profile.sparks>=costs[n]?'chosen':'')).join('')+btn('refund')
 }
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
  body=btn('talents',tr('talents')+' · ✦ '+profile.sparks)+row(...Object.keys(difficulties).map(k=>btn('tier-'+k,tr(k),k===difficulty?'chosen':'')))+'<p>♥ ×'+difficulties[difficulty].hp+' · ➤ ×'+difficulties[difficulty].speed+' · ✦ ×'+difficulties[difficulty].sparks+'</p>'+heroes.map(h=>entry('hero-'+h,img({aurelia:'core',bram:'railgun',lyra:'prism'}[h]),(access(flags,h)?'':'🔒 ')+tr(h),tr('desc'+h),hero===h?'chosen':'')).join('')
  for(let c=0;c<4;c++)body+='<h3>'+tr('chapter'+c)+'</h3><p>'+tr('biome'+c)+'</p>'+row(...[1,2,3].map(j=>{
   let i=c*3+j
   return btn('stage-'+i,(access(flags,i)?'':'🔒 ')+(c+1)+'–'+j,i===profile.stage?'chosen':'')
  }))
 }
 if(modal==='unlock')body=storePanel()
 if(modal==='draft'){
  closable=false
  if(guide)heading='5/5 · '+heading
  body=s.choices.map((k,i)=>entry('choose-'+k,img(['core','prism','beacon'][i]),'✦ '+(i+1),tr(k))).join('')+(s.draftRerolls?btn('redraft','⇄ '+tr('draft')+' · '+s.draftRerolls):'')+(guide?btn('skip'):'')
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
 crest.style.display=s?'none':''
 crest.querySelectorAll('textPath').forEach(el=>el.textContent=tr('name'))
 controls.innerHTML=s?header()+'<aside id="dock"><div id="tray">'+dock()+'</div></aside>':titleUI()
 for(const id of ['hint','keystone','undo','pause','reroll','rotate','help','settings']){
  const el=get(id)
  if(el){el.title=tr(id);el.setAttribute('aria-label',tr(id))}
 }
 for(const el of document.querySelectorAll('.card'))el.style.setProperty('--tint','#'+view.tints[el.id.slice(5)].toString(16).padStart(6,'0')+'88')
 if(s){hud();spotlight()}
 get('veil').hidden=!modal;panel.innerHTML=modalUI()
 if(s&&s.phase==='build'&&!inspect&&!guide)get('dock').insertAdjacentHTML('beforeend',rewardButton())
}


function share(){
 let c=document.createElement('canvas');c.width=1080;c.height=1350
 let ctx=c.getContext('2d'),gold='#ffda78',ivory='#fff9db',cyan='#80ffee'
 let bg=ctx.createLinearGradient(0,0,0,1350)
 bg.addColorStop(0,'#061127');bg.addColorStop(.5,'#124274');bg.addColorStop(1,'#071021')
 ctx.fillStyle=bg;ctx.fillRect(0,0,1080,1350)
 ctx.strokeStyle=gold;ctx.lineWidth=5;ctx.strokeRect(34,34,1012,1282)
 ctx.textAlign='center'
 const label=(v,y,n,c)=>{ctx.font='bold '+n+'px Georgia';ctx.fillStyle=c;ctx.fillText(v,540,y,928)}
 label(tr('name'),141,108,gold)
 view.snapshot(ctx)
 label(s?tr('chapter'+s.chapter):tr('endless'),1072,55,ivory)
 label(s?tr('wave')+' '+s.wave+' · '+tr('kills')+' '+s.towers.reduce((n,t)=>n+t.kills,0):tr('best')+' '+profile.best,1168,65,cyan)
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
 case 'continue':return resumeRun()
 case 'tier':difficulty=value;break
 case 'talents':back=modal;return show('talents')
 case 'learn':if(learn(profile,value)){save();sound('fusion')}else toast(tr('failed'));break
 case 'refund':refundTalents(profile);save();break
 case 'redraft':if(rerollDraft(s))sound('draft');break
 case 'hint':{
  resetSelection()
  const suggestion=bestHint(s)
  if(suggestion){
   card=suggestion.i;rotation=suggestion.r;hover=[suggestion.x,suggestion.y];hinted=true
  }else toast(tr('invalid'))
  break
 }
 case 'keystone':resetSelection();card=-1;break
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
 case 'close':if(modal==='talents')return show(back);return show(s?['win','loss','draft'].includes(s.phase)?s.phase:modal==='pause'||modal==='codex'?'':'pause':'')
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
 case 'start':if(startWave(s)){resetSelection();if(s.bossWave)sound('boss')}break
 case 'speed':speed=speed===1?2:speed===2?3:1;break
 case 'upgrade':upgrade(s,inspect);break
 case 'target':inspect.mode=(inspect.mode+1)%4;break
 case 'sell':if(sell(s,inspect)){sound('coin');resetSelection()}break
 case 'clear':resetSelection();break
 case 'rotate':rotation=(rotation+1)%4;break
 case 'reroll':reroll(s);resetSelection();break
 case 'undo':if(!undo(s))toast(tr('invalid'));resetSelection();break
 case 'pick':hinted=false;selected=value;hover=null;break
 default:
  if(id.startsWith('tab')){resetSelection();deck=Number(id.at(-1))}
  else if(id.startsWith('card')){hinted=false;card=Number(id.at(-1));rotation=0;selected='';hover=null}
  else return platformAction(id)
 }
 if(['rotate','reroll','undo','clear'].includes(action))hinted=false
 if(['upgrade','sell','target','reroll','undo','redraft'].includes(action))saveRun()
 renderUI()
}
function toGrid(e){
 return view.pickCell(e,selected&&towers[selected].size===2)
}
document.addEventListener('pointerdown',e=>{
 if(adActive())return
 wake()
 if(modal||!s||e.button!==0)return
 const b=e.target.closest('#deck button')
 if(e.target!==canvas&&!b)return
 if(b&&!guide){get('toast').textContent='';act(b.id)}
 drag={id:e.pointerId,fromCard:!!b}
 world.setPointerCapture(e.pointerId)
 if(!b){
  const point=toGrid(e)
  if(inside(point)){hinted=hinted&&String(hover)===String(point);hover=point}
 }
})
document.addEventListener('pointermove',e=>{
 if(!s||modal||guide&&!drag||inspect)return
 if(!drag&&hinted)return
 if(drag||e.pointerType==='mouse'){
  const point=toGrid(e)
  if(hinted&&String(hover)!==String(point))hinted=false
  hover=inside(point)?point:null
 }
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
function visualState(){
 const p=preview(),mount=hoverTower()
 const range=inspect||mount||(s&&hover?towerAt(s,...hover):null)
 return {preview:p,points:hover&&!inspect&&s?.phase==='build'?ghostCells():[],
  caption:p?p.valid?'+'+p.deltaSteps+' '+tr('steps'):tr('invalid'):'',
  hover,range,radius:range?stats(s,range).range:0,mount,
  valid:mount&&canBuild(s,selected,...hover),theme:profile.theme,reduced:profile.reduced}
}
function frame(now){
 const ms=previous?now-previous:0;previous=now
 if(!document.hidden){
  music()
  const delta=modal||adActive()?0:min(.5,ms/1000)*(s?speed:1)
  if(s?.phase==='wave'&&delta>0){
   acc+=delta
   while(acc>=1/60&&s.phase==='wave'){
    tick(s,1/60);acc-=1/60
    for(const e of s.events){
     view.effect(e)
     if(e.kind==='boss_leak')toast(tr('bossLeak'))
     if(e.kind!=='number')sound(e.kind)
    }
    s.events.length=0
   }
   if(s.phase!=='wave'){acc=0;advancePhase()}
   else hud()
  }
  view.draw(s,visualState(),delta,ms)
 }
 requestAnimationFrame(frame)
}
function boot(){
 if(!words[profile.lang])profile.lang=Object.keys(words)[0]
 if(typeof initSliders==='function')initSliders()
 window.addEventListener('resize',resize)
 resize();frame(performance.now());platformInit();save()
 document.body.dataset.ready='runemaze-ready'
}
boot()
