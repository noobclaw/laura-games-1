const {min,max,floor}=Math
const canvas=document.querySelector('canvas'),crest=document.querySelector('.crest')
const colors=['#ff8564','#59deff','#61ffa9','#de9dff','#ff90cb','#ffcf43']
const sigils=['◆','❄','✧','ϟ','✦','●'],glyphs=['⚔','➤','◎','✦','●','▲']
let spell='',cardPicked=false,wide=false,difficulty='standard',back='',hinted=false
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
 if(!access(flags,checkpoint.mode==='campaign'?checkpoint.stage:checkpoint.mode)||!access(flags,checkpoint.hero)||!access(flags,checkpoint.difficulty)||checkpoint.towers.some(t=>!access(flags,t.id)))return show('unlock')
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
function invalid(key){
 sound('error');platformHaptic('medium');toast(tr(key))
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
 spell='';cardPicked=false;hinted=false;selected='';inspect=null;card=rotation=deck=0;hover=null;drag=null
 if(guide===1)hover=[4,4]
 if(guide===2){selected='solar';hover=[4,4]}
 if(guide===4)hover=[5,4]
}
function launch(stage=1,mode='campaign',tutorial=false){
 if(!access(flags,mode==='campaign'?stage:mode)||!access(flags,hero)||!access(flags,difficulty)){show('unlock');return}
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
  platformHaptic('heavy');modal=s.phase;saveRun(true);platformPlaying(false)
  if(modal==='loss')sound('loss')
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
 if(!s||modal)return
 if(!inside(point)){
  if(spell){resetSelection();renderUI()}
  return
 }
 if(guide&&!spell&&(![1,2,4].includes(guide)||String(point)!==(guide===4?'5,4':'4,4'))){resetSelection();return}
 get('toast').textContent=''
 if(spell){
  if(cast(s,spell,...point)){platformHaptic('heavy');resetSelection();renderUI()}
  return
 }
 const chest=s.chests.find(c=>c.x===point[0]&&c.y===point[1]&&c.hp>0)
 if(chest&&!guide){
  for(const c of s.chests)c.focus=c===chest&&!c.focus
  sound('click');toast(tr('chest')+(chest.focus?' · '+tr('focus'):''))
  resetSelection();saveRun();renderUI();return
 }
 const existing=towerAt(s,...point)
 if(existing&&!(hinted&&String(hover)===String(point)&&preview()?.valid)){selected='';inspect=existing;hover=null;renderUI();return}
 if(!playable(s))return
 hover=point
 if(inspect){resetSelection();renderUI();return}
 if((deck||s.phase==='wave')&&!selected)return
 if(selected){
  if(!access(flags,selected))return invalid('unlock')
  if(!build(s,selected,...point))return invalid('mount')
  sound(selected==='beacon'?'beacon':'drop',point[0]);platformHaptic('light')
  hover=null
  if(guide){guide=3;resetSelection()}
 }else{
  const p=preview()
  if(!p?.valid)return invalid(p?.reason==='SEALED'?'sealed':'invalid')
  if(!placeBlock(s,card,...point,rotation))return invalid('invalid')
  view.effect({kind:'drop',x:point[0],y:point[1],points:s.history.at(-1).points,fusion:p.new2x2Pads.length})
  sound(p.new2x2Pads.length?'fusion':'drop',point[0]);platformHaptic(p.new2x2Pads.length?'heavy':'medium')
  if(guide)guide++
  resetSelection()
 }
 saveRun();renderUI()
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
 return btn('seal','✦ '+tr('seal')+' '+profile.seals+'/7','',profile.day===day())+btn('help','?','circle')+btn('settings','⚙','circle')+
 '<footer><div class="row">'+btn('play',tr('play'),'hero')+resume+'</div>'+
 row(lock?btn('unlock',tr('unlock')):btn('hero','✦ '+tr(hero)),btn('talents',tr('talents')+' ✦ '+profile.sparks))+
 '<nav>'+['daily','codex','endless'].map((id,i)=>btn(id,'<b>'+['◈','☷','∞'][i]+'</b>'+tr(id)+(i===1?'':lock))).join('')+'</nav></footer>'
}
function mini(c,i){
 const points=cells(c.id,0,0,i===card?rotation:0)
 const w=max(...points.map(p=>p[0]))+1,h=max(...points.map(p=>p[1]))+1
 const stones=points.map(([x,y])=>'<g transform="translate('+(32+(x-w/2)*14)+' '+(30+(y-h/2)*14)+')"><path d="M0 4 3 1H11L14 4V14L11 17H3L0 14Z" stroke="#1a1621" fill="#746350"/><path fill="#d0b995" d="M1 3 3 1H11L13 3V12L11 14H3L1 12Z"/><path d="M2 12V3L4 2H11" stroke="#fff2c0" stroke-width="2" fill="none"/><path fill="#897762" d="M4 12 10 10 13 5V12Z"/></g>').join('')
 const gem=c.rune?'<g transform="translate(52 34)"><path d="M0-10 9-3 7 7 0 11-8 6-10-3Z" stroke="#ffcd71" stroke-width="2" fill="'+colors[runes.indexOf(c.rune)]+'"/><path d="M0-8 6-2 0 7-6-2Z" fill="#fff5"/><path d="M0-8V0L-6-2Z" fill="white"/></g>':''
 return btn('card'+i,'<svg viewBox="0 0 64 60">'+stones+gem+'</svg><span class="'+(c.trait?'trait':'')+'">'+(c.trait||c.rune?tr(c.trait||c.rune):s.energy?tr('block'):'●15')+'</span>','piece '+(!selected&&card===i?'chosen':''))
}
function strip(id){
 const a=towers[id],dps=a.damage*(id==='spark'?2:1)/(a.cooldown+(id==='railgun'?.22:0))
 const lock=access(flags,id)?'':btn('unlock',tr('unlockShort'),'inline')
 return '<div><b>'+tr('dps')+' '+Math.round(dps)+' · '+tr(a.element)+' · '+a.size+'×'+a.size+'</b>'+
  '<small>'+tr('desc'+id)+'</small></div>'+lock
}
function blockInfo(c){
 if(!c||!c.trait&&!c.rune)return ''
 const boost=(s.relics.includes('rune_surge')?1.5:1)*(1+.06*s.talents.runesmith)
 const pct=n=>'+'+Math.round(n*boost)+'%'
 const trait=c.trait&&tr(c.trait+'fx')
 const rune=c.rune&&tr(c.rune)+' '+(c.rune==='GOLD'?pct(30):tr('dmg')+' '+pct(14)+' / '+pct(28))
 return '<div class="plate block-info" id="strip">'+[trait,rune].filter(Boolean).join(' · ')+'</div>'
}
function roster(ids){
 const counts={}
 for(const id of ids)counts[id]=(counts[id]||0)+1
 return Object.entries(counts).map(([id,n])=>'<span title="'+tr(id)+'">'+img(id)+' ×'+n+'</span>').join('')
}
const tokens='✥♜✧◈❄☀⚒✦♛♢⚖ϟ☣◎➤●✸✷✹⌛♠☄⚡⚿'
const relicIcon=k=>'<b title="'+tr(k)+'" class="'+rarity(k)+'">'+Array.from(tokens)[relics.indexOf(k)]+'</b>'
function value(a,t){
 if(t.id==='beacon')return a.income
 const multiplier=t.id==='caldera'&&t.branch==='A'?2:t.id==='blight'&&t.branch==='B'?1.85:1
 return Math.round(a.damage*a.shots*multiplier/(a.cd+(t.id==='railgun'?.22:0)))
}
function dock(){
 const wave=s.phase==='wave',start=wave?'':btn('start',icon('swords')+tr('start'),'hero'),close=btn('clear','✕')
 if(inspect){
  const t=inspect,a=stats(s,t),cost=price(t),preview=branch=>stats(s,{...t,level:t.level+1,branch})
  const metric=tr(t.id==='beacon'?'GOLD':'dps')
  const delta=b=>value(a,t)+' → '+value(preview(b),{...t,branch:b})
  const bonuses=[a.aura>1&&tr('beacon')+' +'+Math.round((a.aura-1)*100)+'%',
   a.conduit>0&&tr('CONDUIT')+' +'+Math.round(a.conduit*100)+'%',...new Set(a.marks.map(tr))].filter(Boolean)
  const spec=b=>btn('branch-'+b,'<strong>'+tr('path'+b)+' · '+tr(t.id+b)+'</strong><small>'+tr(t.id+b+'fx')+'</small><b>'+metric+' '+delta(b)+' · ● '+cost+'</b>','specialize',s.gold<cost)
  return '<div id="details">'+img(t.id)+'<div><strong>'+tr(t.id)+' · '+tr('level')+' '+t.level+(t.branch?' · '+tr(t.id+t.branch):'')+'</strong><br>'+
   tr(t.id==='beacon'?'GOLD':'dps')+' '+(t.level===1?delta(null):value(a,t))+' · '+tr('dmg')+' <span id="damage">'+floor(t.damage)+'</span> · '+tr('kills')+' <span id="tkills">'+t.kills+'</span>'+
   (bonuses.length?'<br><small>'+bonuses.join(' · ')+'</small>':'')+'</div></div>'+
   (t.level===2?row(spec('A'),spec('B')):'')+
   row(t.level===1?btn('upgrade',tr('upgrade')+' '+cost,'',s.gold<cost):'',btn('target',tr(targets[t.mode])),btn('sell',tr('sell')+' '+refund(s,t)),close)+
   (start?row(start):'')
 }
 if(wave&&!deck){
  const castButton=(id,symbol)=>btn(id,'<b>'+symbol+'</b><span>'+tr(id)+'</span><em></em>',spell===id?'chosen':'')
  return '<div class="combat"><div id="march"></div><div id="owned">'+s.relics.map(relicIcon).join('')+'</div></div>'+
   row(castButton('meteor','☄'),castButton('surge','❄'),btn('early',tr('early')+' +'+callBonus(s),'',!canCall(s)))+
   row(...(guide?[]:[btn('tab1',tr('towers')),btn('tab2',tr('arcane')),btn('tab3',tr('giant'))]),btn('codex'))
 }
 const list=Object.keys(towers).slice((deck-1)*4,deck*4)
 const cards=deck?list.map(id=>btn('pick-'+id,img(id)+'<strong>'+(access(flags,id)?'':'🔒 ')+tr(id)+'</strong><span>'+icon('coin')+towers[id].cost+'</span>','card '+(s.gold<towers[id].cost?'poor ':'')+(id===selected?'chosen':''))).join(''):s.hand.map(mini).join('')
 const tabs=row(...[wave?'wave':'blocks','towers','arcane','giant'].map((id,i)=>btn('tab'+i,tr(id),deck===i?'chosen':'')))
 const next=deck?'<div id="strip" class="plate">'+strip(selected||list[0])+'</div>':blockInfo(cardPicked||hinted?s.hand[card]:null)||
  '<div class="plate" id="upcoming"><b>⚡ '+s.energy+'/2'+(!s.energy?' · ●15':'')+'</b>'+tr('upcoming')+roster(wavePreview(s))+'</div>'
 const tools=deck?close:btn('rotate','↻')+btn('reroll','⇄ '+(s.refresh||'●15'),'',!s.refresh&&s.gold<15)+
 btn('keystone','1×1 '+icon('coin')+keystoneCost(s),card===-1?'chosen':'',!s.keystonesLeft||s.gold<keystoneCost(s))
 return next+tabs+'<div id="deck">'+(cards||'<div id="details">'+tr('empty')+'</div>')+'</div>'+
 row(tools,deck?'':btn('undo','↶'),start)
}
function header(){
 const label=s.mode==='campaign'?tr('stage')+' '+(s.chapter+1)+'–'+((s.stage-1)%3+1):tr(s.mode)
 return '<header><div class="plate stat">'+icon('heart')+'<span id="hp"></span></div><div class="plate stage">'+label+
 '<small>'+tr('wave')+' '+(s.wave+(s.phase==='build'?1:0))+'/'+(s.waves===Infinity?'∞':s.waves)+'</small></div><div class="plate stat">'+icon('coin')+'<span id="coins"></span></div>'+
 btn('speed',speed+'×','circle')+btn('pause',icon('pauseIcon'),'circle')+btn('hint',icon('hintIcon'),'circle',s.phase!=='build')+btn('camera','⟳','circle')+'</header>'+
 '<div id="boss" hidden><strong></strong><div><i></i></div></div>'
}
function hud(){
 if(!get('hp'))return
 get('hp').textContent=s.hp;get('coins').textContent=s.gold
 if(get('damage')){get('damage').textContent=floor(inspect.damage);get('tkills').textContent=inspect.kills}
 if(get('kills')){
  if(get('kills').textContent!==String(s.totalKills))get('kills').textContent=s.totalKills
  if(get('reactions').textContent!==String(s.reactions))get('reactions').textContent=s.reactions
 }
 if(deck)for(const b of controls.querySelectorAll('.card'))b.classList.toggle('poor',s.gold<towers[b.id.slice(5)].cost)
 const march=get('march')
 if(march){
  const ids=s.units.map(e=>e.id).concat(s.trailing?.lineup.slice(s.trailing.spawned)||[],s.lineup.slice(s.spawned))
  const key=ids.join(',')
  if(key!==march.dataset.key){march.innerHTML=roster(ids);march.dataset.key=key}
  for(const id of ['meteor','surge']){
   const b=get(id),cd=Math.ceil(s.cooldowns[id])
   b.disabled=!!cd;b.querySelector('em').textContent=cd||''
  }
  const early=get('early'),bonus=callBonus(s)
  early.disabled=!!guide||!canCall(s)
  if(early.dataset.bonus!==String(early.disabled?0:bonus)){
   early.dataset.bonus=early.disabled?0:bonus;early.textContent=tr('early')+(early.disabled?'':' +'+bonus)
  }
 }
 if(inspect){
  for(const id of ['upgrade','branch-A','branch-B'])if(get(id))get(id).disabled=price(inspect)>s.gold
 }
 const boss=s.units.find(e=>e.boss),bar=get('boss')
 bar.hidden=!boss
 if(boss){if(bar.dataset.id!==boss.id){bar.firstChild.innerHTML=img(boss.id)+tr(boss.id);bar.dataset.id=boss.id}bar.querySelector('i').style.width=100*boss.hp/boss.max+'%'}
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

 (profile.seals?btn('theme','◈ '+tr('theme')+' '+profile.theme):'')+row(btn('share'),rateLink())
}
function leaders(){
 return [...s.towers,...s.retired].sort((a,b)=>b.damage-a.damage).slice(0,3)
}
function chart(){
 const top=leaders()
 return '<section id="mvp"><h3>✦ +'+s.earned+'</h3>'+top.map(t=>'<div>'+img(t.id)+'<span>'+tr(t.id)+' · '+floor(t.damage)+' '+tr('dmg')+' · '+t.kills+' '+tr('kills')+'<i style="width:'+100*t.damage/max(1,top[0].damage)+'%"></i></span></div>').join('')+'</section>'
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
 '<p>⚡ '+tr('energy')+' · 2 '+tr('block')+' · 3 → ●15</p><p>'+tr('chest')+' · +60 ●</p>'+
 entry('rule3',img('pedestal'),'2×2',tr('rule3'))+btn('replay',tr('replay'),'primary')
 if(modal==='codex'){
  const section=k=>'<h3 class="chapter" id="book-'+k+'">'+tr(k)+'</h3>'
  body='<nav id="index">'+['towers','foes','reactions','relics'].map(k=>btn('jump-'+k,tr(k))).join('')+'</nav>'+
  section('towers')+Object.keys(towers).map(id=>{
   const d=towers[id]
   return entry('info-'+id,img(id),tr(id)+' · '+d.size+'×'+d.size+' · ● '+d.cost,tr('desc'+id))
  }).join('')+runes.map((r,i)=>'<p style="color:'+colors[i]+'">'+sigils[i]+' '+tr(r)+' '+(i===5?'+30%':'+14% / +28%')+'</p>').join('')+
  buffs.map((b,i)=>'<p>'+glyphs[i]+' '+tr(b)+' '+['+40%','+35%','+25%','+25%','+30%','+20%'][i]+'</p>').join('')+
  traits.map(k=>'<p>'+tr(k)+' · '+tr(k+'fx')+'</p>').join('')+
  section('foes')+
  [...enemies,...bosses].map(k=>entry('info-'+k,img(k),tr(k)+' · ♥ '+vitals[k][0]+' · 🛡 '+Math.round(vitals[k][1]*100)+'%',tr(k+'fx'))).join('')+
  section('reactions')+
  ['meteor','surge','melt','conduct','toxic','echo'].map(k=>'<h3>'+tr(k)+'</h3><p>'+tr(k+'fx')+'</p>').join('')+
  section('relics')+
  relics.map((k,i)=>'<p>'+(s?.relics.includes(k)?'✓ ':relicIcon(k)+' ')+tr(k)+'</p>').join('')
 }
 if(modal==='hero'||modal==='stages'){
  const heroes=['aurelia','bram','lyra']
  body=btn('talents',tr('talents')+' · ✦ '+profile.sparks)+row(...Object.keys(difficulties).map(k=>btn('tier-'+k,(access(flags,k)?'':'🔒 ')+tr(k),k===difficulty?'chosen':'')))+'<p>♥ ×'+difficulties[difficulty].hp+' · ➤ ×'+difficulties[difficulty].speed+' · ✦ ×'+difficulties[difficulty].sparks+'</p>'+heroes.map(h=>entry('hero-'+h,img({aurelia:'core',bram:'railgun',lyra:'prism'}[h]),(access(flags,h)?'':'🔒 ')+tr(h),tr('desc'+h),hero===h?'chosen':'')).join('')
  for(let c=0;c<4;c++)body+='<h3>'+tr('chapter'+c)+'</h3><p>'+tr('biome'+c)+'</p>'+row(...[1,2,3].map(j=>{
   let i=c*3+j
   return btn('stage-'+i,(access(flags,i)?'':'🔒 ')+(c+1)+'–'+j,i===profile.stage?'chosen':'')
  }))
 }
 if(modal==='unlock')body=storePanel()
 if(modal==='draft'){
  closable=false
  if(guide)heading='5/5 · '+heading
  body=s.choices.map((k,i)=>entry('choose-'+k,relicIcon(k),tr(rarity(k)),tr(k))).join('')+(s.draftRerolls?btn('redraft','⇄ '+tr('draft')+' · '+s.draftRerolls):'')+(guide?btn('skip'):'')
 }
 if(modal==='win'||modal==='loss'){
  closable=false
  const stars=Math.ceil(3*s.hp/s.maxHP)
  body=(s.stage===12&&s.mode==='campaign'&&modal==='win'?'<p>'+tr('ending')+'</p>':'')+
  '<div class="result"><strong>'+'★'.repeat(stars)+'☆'.repeat(3-stars)+'</strong> ♥ '+s.hp+'/'+s.maxHP+'</div>'+
  '<p>'+tr('wave')+' '+s.wave+' · '+tr('kills')+' '+s.totalKills+' · '+tr('reactions')+' '+s.reactions+'</p>'+
  (modal==='win'?'<p>'+tr('beacon')+' · '+tr('GOLD')+' +'+s.beaconGold+'</p>':'')+
  (s.relics.length?'<div class="collection">'+s.relics.map(relicIcon).join(' ')+'</div>':'')+
  chart()+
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
 controls.innerHTML=s?header()+'<aside id="dock"><div id="tray">'+
  (s.phase==='wave'?'<div id="tally">'+tr('kills')+' <b id="kills"></b> · '+tr('reactions')+' <b id="reactions"></b></div>':'')+dock()+'</div></aside>':titleUI()
 for(const id of ['hint','keystone','undo','pause','reroll','rotate','help','settings','camera']){
  const el=get(id)
  if(el){el.title=tr(id);el.setAttribute('aria-label',tr(id))}
 }
 for(const el of document.querySelectorAll('.card'))el.style.setProperty('--tint','#'+view.tints[el.id.slice(5)].toString(16).padStart(6,'0')+'88')
 if(s){hud();spotlight()}
 get('veil').hidden=!modal;panel.innerHTML=modalUI()
 if(s&&s.phase==='build'&&!inspect&&!guide)get('dock').insertAdjacentHTML('beforeend',rewardButton())
}


async function share(){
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
 if(s){
  const ids=[...leaders().map(t=>t.id),bosses[s.chapter]]
  for(const [i,id] of ids.entries()){
   const portrait=new Image();portrait.src=view.portraits[id];await portrait.decode()
   ctx.drawImage(portrait,540-ids.length*63+i*126,855,126,126)
  }
 }
 label(s?tr('chapter'+s.chapter):tr('endless'),1072,55,ivory)
 label(s?tr('wave')+' '+s.wave+' · '+tr('kills')+' '+s.totalKills:tr('best')+' '+profile.best,1168,65,cyan)
 label(s?.phase==='win'?tr('win'):day(),1254,48,gold)
 const png=c.toDataURL()
 if(platformShare(png))return
 let link=document.createElement('a');link.href=png;link.download='runemaze.png';link.click()
}
function act(id){
 if(adActive()||!id||id.startsWith('rule')||id.startsWith('info-'))return
 if(!modal&&guide&&!['skip','pause','speed','meteor','surge','codex'].includes(id)&&!(id==='start'&&[3,5].includes(guide)))return
 const [action,value]=id.split('-')
 switch(action){
 case 'jump':return get('book-'+value).scrollIntoView({block:'start'})
 case 'continue':return resumeRun()
 case 'tier':if(!access(flags,value))return show('unlock');difficulty=value;break
 case 'talents':back=modal;return show('talents')
 case 'learn':if(learn(profile,value)){save();sound('fusion')}else invalid('failed');break
 case 'refund':refundTalents(profile);save();break
 case 'redraft':if(rerollDraft(s))sound('draft');break
 case 'hint':{
  resetSelection()
  const suggestion=bestHint(s)
  if(suggestion){
   card=suggestion.i;rotation=suggestion.r;hover=[suggestion.x,suggestion.y];hinted=true
  }else invalid('invalid')
  break
 }
 case 'keystone':resetSelection();card=-1;break
 case 'play':return profile.tutorial?show('stages'):launch(1,'campaign',true)
 case 'help':case 'settings':case 'pause':case 'codex':case 'unlock':return show(action)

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
 case 'close':if(modal==='talents')return show(back);return show(s?['win','loss','draft'].includes(s.phase)?s.phase:modal==='pause'||modal==='codex'||modal==='unlock'?'':'pause':'')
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
 case 'start':case 'early':
  if(s.phase==='wave'?earlyWave(s):startWave(s)){
   resetSelection();sound('wave');if(s.bossWave){sound('boss');platformHaptic('heavy')}
  }
  break
 case 'camera':view.cycleAngle();break
 case 'meteor':case 'surge':spell=spell===id?'':id;hover=null;break
 case 'speed':speed=speed===1?2:speed===2?3:1;break
 case 'branch':case 'upgrade':if(upgrade(s,inspect,value)){sound('upgrade');platformHaptic('medium')}break
 case 'target':inspect.mode=(inspect.mode+1)%4;break
 case 'sell':if(sell(s,inspect)){sound('sell');resetSelection()}break
 case 'clear':resetSelection();break
 case 'rotate':sound('rotate');rotation=(rotation+1)%4;break
 case 'reroll':if(reroll(s))sound('reroll');resetSelection();break
 case 'undo':if(undo(s))sound('undo');else invalid('invalid');resetSelection();break
 case 'pick':hinted=false;selected=value;hover=null;break
 default:
  if(id.startsWith('tab')){resetSelection();deck=Number(id.at(-1))}
  else if(id.startsWith('card')){hinted=false;cardPicked=true;card=Number(id.at(-1));rotation=0;selected='';hover=null}
  else return platformAction(id)
 }
 if(['rotate','reroll','undo','clear'].includes(action))hinted=false
 if(['branch','upgrade','sell','target','reroll','undo','redraft'].includes(action))saveRun()
 renderUI()
}
const touches=new Map()
let spinDrag=null,pinch=0,twoTap=null
function toGrid(e){
 const lift=drag?.moved&&e.pointerType==='touch'&&(selected||spell||s.phase==='build')?-38:0
 return view.pickCell({clientX:e.clientX,clientY:e.clientY+lift},selected&&towers[selected].size===2)
}
canvas.addEventListener('contextmenu',e=>e.preventDefault())
canvas.addEventListener('wheel',e=>{
 if(s&&!modal&&!guide){e.preventDefault();view.orbit(0,Math.exp(-e.deltaY*.001))}
},{passive:false})
document.addEventListener('pointerover',e=>{
 const button=e.target.closest('.card')
 if(button&&get('strip')&&e.pointerType==='mouse'&&!selected)get('strip').innerHTML=strip(button.id.slice(5))
})
document.addEventListener('pointerdown',e=>{
 if(adActive())return
 wake()
 if(modal||!s)return
 const b=e.target.closest('#deck button,#meteor,#surge')
 if(b?.disabled)return
 if(e.target!==canvas&&!b)return
 if(!guide&&e.button===2){spinDrag=e.clientX;world.setPointerCapture(e.pointerId);return}
 if(e.button!==0)return
 if(!guide&&e.pointerType==='touch'){
  touches.set(e.pointerId,e)
  if(touches.size>1){
   twoTap=touches.size===2&&!drag?.moved?{at:performance.now(),points:new Map(touches)}:null
   drag=null;hover=null;pinch=pointerDistance();world.setPointerCapture(e.pointerId);return
  }
 }
 if(b&&(!guide||b.id==='meteor'||b.id==='surge')){sound('click');get('toast').textContent='';act(b.id);if(modal)return}
 drag={id:e.pointerId,x:e.clientX,y:e.clientY,fromCard:!!b}
 world.setPointerCapture(e.pointerId)
 if(!b){
  const point=toGrid(e)
  if(inside(point)){hinted=hinted&&String(hover)===String(point);hover=point}
 }
})
function pointerDistance(){
 const [a,b]=touches.values()
 return Math.max(1,Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY))
}
document.addEventListener('pointermove',e=>{
 if(!s||modal)return
 if(spinDrag!==null){view.orbit((e.clientX-spinDrag)*.19);spinDrag=e.clientX;return}
 if(touches.has(e.pointerId))touches.set(e.pointerId,e)
 if(touches.size>=2){
  const start=twoTap?.points.get(e.pointerId)
  if(start&&Math.hypot(e.clientX-start.clientX,e.clientY-start.clientY)>9)twoTap=null
  if(!twoTap){const d=pointerDistance();view.orbit(0,d/pinch);pinch=d}
  return
 }
 if(guide&&!drag||inspect||!drag&&hinted)return
 if(drag||e.pointerType==='mouse'){
  if(drag&&Math.hypot(e.clientX-drag.x,e.clientY-drag.y)>9)drag.moved=true
  const point=toGrid(e)
  if(hinted&&String(hover)!==String(point))hinted=false
  hover=inside(point)?point:null
 }
})
document.addEventListener('pointerup',e=>{
 if(twoTap?.points.has(e.pointerId)){
  if(!modal&&performance.now()-twoTap.at<350)view.cycleAngle()
  twoTap=null
 }
 touches.delete(e.pointerId);spinDrag=null
 if(e.pointerId!==drag?.id)return
 const point=toGrid(e),tapCard=drag.fromCard&&!drag.moved
 drag=null;if(!tapCard)place(point)
})
document.addEventListener('pointercancel',()=>{touches.clear();twoTap=null;drag=null;spinDrag=null;hover=null})
document.addEventListener('click',e=>{
 const b=e.target.closest('button')
 if(!b||b.disabled||b.closest('#deck,#meteor,#surge')&&e.detail)return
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
  else if(s&&!modal){
   if(!guide&&(spell||selected||inspect||card===-1||hinted||cardPicked))act('clear')
   else if(spell){spell='';hover=null;renderUI()}
   else act('pause')
  }
  return
 }
 if(!s||modal||guide||adActive())return
 wake()
 const k=e.key.toLowerCase()
 if(k==='q'||k==='e'){view.orbit(k==='q'?-6:6);return}
 if(k===' '){e.preventDefault();act(s.phase==='wave'?'early':'start');return}
 if(e.code==='Digit0'){view.orbit(0,1,true);return}
 if(/^Digit[1-4]/.test(e.code)){
  const i=Number(e.code.at(-1))-1
  if(e.shiftKey){const b=document.querySelectorAll('#deck button')[i];if(b){sound('click');act(b.id)}}
  else act('tab'+i)
  return
 }
 if((k==='x'||k==='c')&&s.phase==='wave'){
  const id=k==='x'?'meteor':'surge'
  if(!s.cooldowns[id]){
   if(deck||inspect)resetSelection()
   act(id)
  }
  return
 }
 const id={a:'branch-A',b:'branch-B',t:'target',g:'keystone',v:'reroll',r:'rotate',z:'undo',h:'hint',u:'upgrade',s:'sell',f:'speed'}[k]
 if(id&&get(id)&&!get(id).disabled)act(id)
})
let previous=0,acc=0
function visualState(){
 const p=preview(),mount=hoverTower()
 const range=inspect||mount||(s&&hover?towerAt(s,...hover):null)
 return {preview:p,points:hover&&!inspect&&(s?.phase==='build'||selected)?ghostCells():[],
  caption:p?p.valid?'+'+p.deltaSteps+' '+tr('steps'):tr('invalid'):'',
  spell,hover,range,radius:range?stats(s,range).range:0,mount,
  valid:mount&&access(flags,selected)&&canBuild(s,selected,...hover),theme:profile.theme,reduced:profile.reduced}
}
function frame(now){
 const ms=previous?now-previous:0;previous=now
 if(!document.hidden){
  music()
  const delta=modal||adActive()?0:min(.5,ms/1000)*(s?speed:1)
  if(s?.phase==='wave'&&delta>0){
   acc+=view.hitStop(delta,profile.reduced)
   while(acc>=1/60&&s.phase==='wave'){
    tick(s,1/60);acc-=1/60
    for(const e of s.events){
     if(e.kind==='reaction'){e.caption=tr(e.type)+'!';platformHaptic('medium')}
     if(e.kind==='number'){e.critical=tr('CRIT').toUpperCase();if(!e.dot)sound(e.crit?'crit':'hit',e.x)}
     view.effect(e)
     if(e.kind==='leak'||e.kind==='boss_leak'||e.kind==='death'&&e.boss)platformHaptic('heavy')
     if(e.kind==='boss_leak')toast(tr('bossLeak'))
     if(e.kind!=='number')sound(e.kind,e.x)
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
