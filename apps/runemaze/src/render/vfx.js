const colors=['#ff8436','#61dfff','#92ff56','#c993ff','#ff78cd','#ffd065']
const sigils=['♨','❄','☣','ϟ','✦','●']
const glyphs=['⚔','»','◎','✷','●']
let fx=[],shake=0,freeze=0,terrain
function addEffect(e){
 if(e.boss)freeze=.03
 if(e.boss||e.kind==='impact')shake=.15
 const life=({number:.56,drop:.46,death:.47,solar:.16,prism:.12,lock:.22,caldera:.38,blight:.24,steps:1.2})[e.kind]||.31
 fx.push({...e,life,age:0})
 if(fx.length>190)fx.shift()
}
function terrainLayer(){
 if(!terrain){
  floorTiles()
  if(s.chapter)rect(left,topY,cell*(wide?13:9),cell*(wide?9:13),['','#36b5fa21','#15bf7430','#be27512a'][s.chapter])
  terrain=document.createElement('canvas')
  terrain.width=canvas.width;terrain.height=canvas.height
  terrain.getContext('2d').drawImage(canvas,0,0)
 }else g.drawImage(terrain,0,0,W,H)
}
function portal(x,y){
 glow(x,y,cell,'#c218ef',.69)
 image('portal',x,y,cell*1.44)
 oval(x,y,cell*.35,cell*.32,'#130423')
 for(let i=0;i<6;i++){
  let a=i*pi/3+time*2.8
  at(x,y,()=>{
   g.beginPath();g.moveTo(1,0);g.bezierCurveTo(cell*.2,3,cell*.46,-5,cell*.16,-cell*.33)
   finish(null,i%2?'#ff2259':'#bc53ff',cell*.053)
   glow(cell*.16,-cell*.33,cell*.24,i%2?'#ff0066':'#9f25ff',.91)
  },a)
 }
}
function paintBoard(s,preview){
 seed=2871
 terrainLayer()
 const paths=preview?.valid&&preview.pathsBySpawn||s.paths
 for(let p of paths)river(p.filter(([a,b],i)=>!i||i===p.length-1||p[i-1][0]!==p[i+1][0]&&p[i-1][1]!==p[i+1][1]))
 const pads=find2x2Pads(s.grid),fused=new Set(pads.flatMap(p=>cells('O',...p).map(String)))
 const drop=fx.find(e=>e.kind==='drop')
 for(let y=0;y<13;y++)for(let x=0;x<9;x++){
  let [u,v]=pos(x,y),mark=s.floor[[x,y]],r=s.inlays[[x,y]],tile=s.grid[y][x]
  if(tile===1){
   let bounce=drop?.points.some(p=>p[0]===x&&p[1]===y)&&!profile.reduced?sin(drop.age*29)*.24*(1-drop.age/drop.life):0
   at(u,v,()=>block(0,0,false,true,fused.has(String([x,y]))),0,1+bounce*.4,1-bounce)
   if(profile.theme)diamond(u,v-4,6,6,profile.theme===7?'#eefaff':colors[profile.theme-1],ivory)
  }else if(tile===2){
   at(u,v,()=>{
    for(let i=0;i<4;i++)plate(-16,-6-i*4,32,21,6,'#231938',i%2?'#b7579f':'#686095')
    diamond(0,-9,6,11,'#7e2467','#ff598a');glow(0,-9,13,'#ff3388',.55)
   },0,cell/37)
  }
  if(mark){
   let b=buffs.indexOf(mark),color=colors[b===4?5:b]
   glow(u,v,cell*.6,color,.47)
   dial(u,v-2,cell*.39,cell*.39,time*.55,color,12)
   txt(glyphs[b],u,v-2,cell*.5,color,'Arial',800,2)
  }
  if(r){
   let i=runes.indexOf(r)
   glow(u-10,v-10,13,colors[i],.85)
   txt(sigils[i],u-cell*.27,v-cell*.28,cell*.31,colors[i],'Arial',700,2)
  }
 }
 for(let [x,y] of pads){
  let [u,v]=pos(x+.5,y+.5)
  for(let d=0;d<4;d++)at(u,v,()=>{line(0,0,cell*.75,0,gold,2);diamond(cell*.52,0,5,3,ivory)},d*pi/2)
  diamond(u,v,7,7,navy,gold);glow(u,v,cell*.56,'#ffab11',.62);diamond(u,v,4,4,ivory)
 }
 for(let p of s.spawns)portal(...pos(...p))
 let [cx,cy]=pos(...s.core)
 dial(cx,cy,cell*.6,cell*.52,time,cyan)
 glow(cx,cy,cell,'#00ddff',.58+.19*sin(time*4));image('core',cx,cy-cell*.17,cell*1.56)
 for(let p of s.pools)if(p.landed){
  let [x,y]=pos(p.x,p.y)
  if(p.lava){oval(x,y,cell*1.4,cell,'#370f0fbc','#ff4f00',2);glow(x,y,cell*1.7,'#ff5104',.86)}
  else pool(x,y)
 }
 let t=inspect||hoverTower()
 if(t){
  let [x,y]=pos(t.cx,t.cy),r=stats(s,t).range*cell
  oval(x,y,r,r,'#23ffe115','#80ffe2',1.6)
  oval(x,y,cell*t.size*.53,cell*t.size*.53,null,gold,2)
 }
 for(let t of s.towers){
  let [x,y]=pos(t.cx,t.cy),a=t.angle-(wide?pi/2:0)
  let kick=max(0,1-(s.clock-t.fire)*6)
  oval(x,y+cell*.22,cell*.42*t.size,cell*.27*t.size,'#020713a8')
  if(t.size===2){
   image('pedestal',x,y,cell*2.34)
   at(x,y-cell*.24,()=>{
    image(t.id,-kick*cell*.14,0,cell*(t.id==='railgun'?2.73:2.02))
    if(kick)glow(cell*.84,0,cell*.74,'#ffb365',kick)
   },a)
  }else image(t.id,x,y-cell*.26,cell*1.53)
  if(t.level>1)txt('✦'.repeat(t.level-1),x,y+cell*.27,12,gold,'Arial',800,3)
 }
 for(let e of s.units){
  let [x,y]=pos(e.x,e.y),w=cell*(e.boss?2.08:e.mini?.56:e.id==='swarm'?.8:1.03)
  y-=w*.09+sin(time*13+e.uid)*1.4
  oval(x,y+w*.25,w*.35,w*.15,'#04050be0')
  image(e.id,x,y,w)
  if(s.clock-e.flash<.078)glow(x,y,w*.55,'#fffcef',.95)
  if(e.chill>0||e.poison>0||e.burn>0)glow(x,y+w*.24,w*.49,e.chill>0?cyan:e.poison>0?'#52fa18':'#ff4207',.79,w*.23)
  rect(x-w*.38,y-w*.49,w*.76,4,navy);rect(x-w*.38,y-w*.49,w*.76*e.hp/e.max,3,'#ff537a')
 }
 if(hover&&s.phase==='build'&&!inspect){
  const ok=preview?.valid||selected&&canBuild(s,selected,...hover)
  for(let p of ghostCells())if(inside(p))block(...pos(...p),true,!!ok)
  if(preview?.valid){
   let [x,y]=pos(...hover)
   txt('+'+preview.deltaSteps+' '+tr('steps'),max(61,min(W-65,x+(guide?cell*1.8:0))),y-cell*.94,16,cyan,'Arial',800,4)
  }
 }
 for(let e of fx)drawEffect(e)
}
function drawEffect(e){
 const f=e.age/e.life,[x,y]=pos(e.x,e.y),k=e.kind,a=e.angle-(wide?pi/2:0)
 const [u,v]=e.to?pos(...e.to[0]):[x,y]
 g.save();g.globalAlpha=min(1,(1-f)*2)
 if(k==='steps'||k==='number'){
  txt(k==='steps'?'+'+e.v+' '+tr('steps'):(e.crit?tr('CRIT')+' ':'')+e.v,k==='steps'?max(58,min(W-58,x+cell)):x,y-16-f*36,e.crit||k==='steps'?18:13,e.crit?gold:k==='steps'?cyan:ivory,'Arial',800,3)
 }else if(k==='solar')flame(x,y,u-x,v-y,max(cell*.42,hypot(u-x,v-y)*.48))
 else if(k==='arc'||k==='tempest'){
  let p=[x,y]
  for(let point of e.to){let q=pos(...point);arc(p,q);p=q}
  if(k==='tempest')oval(x,y,f*cell*3,f*cell*3,null,cyan,3)
 }else if(k==='frost')frost(x,y)
 else if(k==='cauldron'){glow(x,y,cell*e.range,'#4aff59',.45);pool(u,v)}
 else if(k==='railgun'||k==='lock'||k==='prism'){
  g.beginPath();g.rect(left-6,topY-6,cell*(wide?13:9)+12,cell*(wide?9:13)+12);g.clip()
  let r=k==='lock'?1:k==='prism'?3:8
  at(x,y,()=>{
   g.globalCompositeOperation='lighter'
   let l=k==='prism'?hypot(u-x,v-y):cell*18
   for(let [w,c] of [[4,'#ff118444'],[1.5,'#ff228e'],[.46,'#fff4a2']])line(0,0,l,0,c,w*r)
   if(k==='railgun')oval(0,0,cell*f*2,cell*f*2,null,gold,3)
  },a)
 }else if(k==='caldera'||k==='blight'){
  let X=x+(u-x)*f,Y=y+(v-y)*f-sin(f*pi)*cell*1.9
  if(k==='caldera')flame(X,Y,-cell*.45,-cell,12)
  glow(X,Y,cell*.57,k==='caldera'?'#ff5f00':'#66ff22');diamond(X,Y,6,9,ivory)
 }else if(k==='spark'){
  for(let d of [-4,4])glow(x+(u-x)*f,y+(v-y)*f+d,10,cyan)
 }else if(k==='blade'){
  for(let point of e.to){let [X,Y]=pos(...point);at(x+(X-x)*f,y+(Y-y)*f,()=>image('blade',0,0,cell*.85),time*26)}
 }else{
  let c=k==='heal'?'#42ff88':k==='drop'?gold:k==='death'?'#ff447e':'#ff8521'
  let r=cell*(e.boss?3.8:e.fusion?2.2:1.35)
  glow(x,y,r,c,.78);oval(x,y,r*f,r*f,null,c,2)
  for(let i=0;i<21;i++)at(x,y,()=>diamond(f*r*(.45+.55*sin(i*3.4)),0,2,5,i%2?c:ivory),i*2.39)
 }
 g.restore()
}
