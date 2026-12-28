const canvas=document.querySelector('canvas'),g=canvas.getContext('2d',{alpha:false}),
 art={}, pi=Math.PI,tau=pi*2,{sin,cos,abs,floor,min,max,hypot}=Math;
let time=0,seed,W,H,wide,scale,dpr,cell,left,topY;
const ivory='#ffefbf',gold='#f5bd65',cyan='#49faff',navy='#070f21';
function rand(){return (seed=seed*16807%2147483647)/2147483647}
function at(x,y,fn,a=0,sx=1,sy=sx){g.save();g.translate(x,y);g.rotate(a);g.scale(sx,sy);fn();g.restore()}
function gradient(x,y,X,Y,...colors){
 const p=g.createLinearGradient(x,y,X,Y);
 colors.forEach((c,i)=>p.addColorStop(i/(colors.length-1),c));return p
}
const vert=(y,h,...c)=>gradient(0,y,0,y+h,...c),metal=(y,h)=>vert(y,h,'#fffed5','#f6bf55','#9b4925','#ffd772','#a96424');
function finish(fill,stroke,l=1){
 if(fill){g.fillStyle=fill;g.fill()}
 if(stroke){g.strokeStyle=stroke;g.lineWidth=l;g.stroke()}
}
function poly(p,c,s,l){
 g.beginPath();for(let i=0;i<p.length;i+=2)g.lineTo(p[i],p[i+1]);if(c)g.closePath();finish(c,s,l)
}
function line(x,y,X,Y,c,l=1){poly([x,y,X,Y],null,c,l)}
function rect(x,y,w,h,c){g.fillStyle=c;g.fillRect(x,y,w,h)}
function plate(x,y,w,h,d,c,s,l){
 poly([x+d,y,x+w-d,y,x+w,y+d,x+w,y+h-d,x+w-d,y+h,x+d,y+h,x,y+h-d,x,y+d],c,s,l)
}
function oval(x,y,w,h,c,s,l,a=0){g.beginPath();g.ellipse(x,y,w,h,a,0,tau);finish(c,s,l)}
function diamond(x,y,r,h,c,s,l){poly([x-r,y,x,y-h,x+r,y,x,y+h],c,s,l)}
function glow(x,y,r,c,k=1,h=r,mode='lighter'){
 g.save();g.translate(x,y);g.scale(1,h/r);g.globalCompositeOperation=mode;g.globalAlpha*=k;
 const a=g.createRadialGradient(0,0,0,0,0,r);a.addColorStop(0,c);a.addColorStop(.39,c+'78');a.addColorStop(1,c+'00');
 rect(-r,-r,2*r,2*r,a);g.restore()
}
function spark(x,y,r,c){
 glow(x,y,r,c,.54);diamond(x,y,r*.77,r*.045,'#fffecc');diamond(x,y,r*.065,r*.86,'#fffcda');glow(x,y,r*.22,'#ffffdc')
}
function txt(s,x,y,size,c=ivory,font='Segoe UI',weight=700,stroke=0,spacing=0){
 g.save();g.textAlign='center';g.textBaseline='middle';g.font=weight+' '+size+'px "'+font+'"';g.letterSpacing=spacing+'px';
 if(stroke){g.strokeStyle='#080e1d';g.lineWidth=stroke;g.strokeText(s,x,y)}
 g.fillStyle=c;g.fillText(s,x,y);g.restore()
}
function image(id,x,y,w){g.drawImage(art[id],x-w/2,y-w/2,w,w)}
function dial(x,y,r,h,t,c,steps=32){
 at(x,y,()=>{
   oval(0,0,r,r,null,c,.8);oval(0,0,r*.91,r*.91,null,c,.55);
   for(let i=0;i<steps;i++)at(0,0,()=>{
      if(!(i%4))diamond(0,r*.955,r*.026,r*.063,c);
      else line(0,r*.937,0,r*.974,c,.75)
   },t+i*tau/steps)
 },0,1,h/r)
}
function motes(x,y,w,h,n,c,v=20){
 for(let i=0;i<n;i++){
  let a=x+w*rand()+sin(i+time*1.27)*6,b=y+h-((time*v*(.54+rand())+rand()*h)%h),s=.32+rand()**3*1.4;
  glow(a,b,s*5,c,.35);oval(a,b,s*.65,s,c)
 }
}
function skyline(){
 rect(-500,0,1390,H,vert(0,605,'#060c1e','#0b2246','#186592','#0f2245','#060d1c'));
 glow(191,293,238,'#06add4',.55);
 for(let i=0;i<366;i++){
   let x=rand()*W,y=rand()*388,r=rand()**5*1.3+.19;
   oval(x,y,r,r,i%2?'#b3edff':'#f8e1ac');if(r>1.31)glow(x,y,8,'#689fff',.47)
 }
 for(let i=0;i<54;i++)glow(rand()*W,rand()*240+133,13+rand()*67,i%2?'#635ddd':'#4ac2e8',.085,rand()*22);
 for(let j=0;j<3;j++)for(let i=0;i<22;i++){
   let x=i*21-16,y=268+44*j+rand()*80-abs(195-x)*.29;
   poly([x-80,454,x,y,x+13,y+31,x+21,y+34,x+68,454],['#285080','#1b3861','#122e51'][j]);
   poly([x,y,x+9,y+34,x-25,y+79],'#689fcb42');
 }
 function spire(x,y,w,lit){
   let h=465-y;
   rect(x-w*.5,y,w,h,gradient(x-w*.5,0,x+w*.5,0,'#080e23','#142749','#223963','#08172c'));
   poly([x-w*.65,y,x,y-2.4*w,x+w*.65,y],'#09142d');
   poly([x,y-2.4*w,x+w*.65,y,x+.06*w,y],'#26426b');
   line(x,y-2.73*w,x,y-2.08*w,'#ac8a70',1);
   diamond(x,y-2.67*w,1.5,3,gold);
   for(let yy=y;yy<465;yy+=w*.94){
    rect(x-w*.61,yy,w*1.22,w*.14,'#0a152e');
    line(x-w*.61,yy,x+w*.61,yy,lit?'#b48d51':'#476082',1);
    for(let j of [-1,0,1]){
     let u=x+j*w*.251,v=yy+w*.38;
     let hot=rand()>.54;
     plate(u-w*.047,v,w*.096,w*.36,w*.047,hot?'#ffbc69':'#060f25');
     if(hot)glow(u,v+w*.14,w*.37,'#ff7813',.41)
    }
   }
 }
 for(let d of [-1,1]){
  for(let i=0;i<12;i++)spire(195+d*(67+i*12),326+rand()*56-i*4,11+rand()*8,false);
  for(let [x,y,w] of [[136,297,21],[166,263,28],[190,312,30],[118,351,24]])spire(195+d*x,y,w,true)
 }
 glow(195,376,240,'#46abef',.29,72);
 for(let d of [-1,1])at(195,0,()=>{
    const x=166,y=188;
    poly([x,y+1,x-12,y+4,x-24,y+1,x-32,y+7,x-23,y+7,x-24,y+11,x-11,y+14,x,y+10],gradient(x-28,y,x,y,'#13304a','#16a4b3','#085066'),gold,.52);
    diamond(x-12,y+8,3,3.7,gold)
 },0,d,1);
}
let sky=null,skySeed
function titleWorld(){
 if(!sky){
  skyline()
  sky=document.createElement('canvas')
  sky.width=canvas.width;sky.height=canvas.height
  sky.getContext('2d').drawImage(canvas,0,0)
  skySeed=seed
  safe.style.setProperty('--sky','url("'+sky.toDataURL()+'")')
 }else{
  g.drawImage(sky,0,0,W,H)
  seed=skySeed
 }
 const y=309;
 glow(195,y,152,'#0cd8ef',.5);
 dial(195,y,113,113,time*.13,'#ffe9a4ad',48);
 dial(195,y,101,101,-time*.26,'#56f6ffaf',36);
 for(let i=0;i<8;i++)at(195,y,()=>diamond(0,113,3.3,7,ivory),i*pi/4);
 rect(-50,417,490,210,vert(417,210,'#112a42','#020716'));
 for(let k=0;k<6;k++){
   let r=167-k*8,b=470-k*9;
   oval(195,b+10,r,r*.33,'#060e20','#83613e',2);
   oval(195,b,r,r*.33,vert(b-44,90,'#1c3053','#10223e','#223c5e'),k%2?gold:'#517493',1.5)
 }
 dial(195,424,122,40,time*.08,'#27f6fc',40);
 for(let i=0;i<10;i++){
   let y=479+i*9.2,w=39+i*4;
   rect(195-w,y,w*2,9,vert(y,9,'#536382','#243552','#071426','#091325'));
   line(195-w,y,195+w,y,'#dfac6b',.65);
 }
 for(let d of [-1,1])at(195,0,()=>{
   for(let [x,y,n] of [[95,428,4],[131,457,4],[82,493,5],[131,526,4]]){
     for(let i=0;i<n;i++){
       let u=x+i*29;
       plate(u,y,29,36,3,vert(y,36,'#31435e','#101c38','#080d21'),'#966e49',.8);
       plate(u,y-3,29,15,3,'#294068','#dfaa60',1);
       line(u+1,y+5,u+28,y+5,'#ffb82d',2);
       glow(u+15,y+5,14,'#ff6e00',.61,6);
       diamond(u+14,y+24,5,7,'#030d21','#725438');
       diamond(u+14,y+24,2,3,'#ffb03e');
       glow(u+14,y+24,11,'#ff7600',.36+.36*sin(i+time*2.3))
     }
   }
   for(let [x,y] of [[169,397],[102,483]]){
     plate(x-11,y,22,49,4,vert(y,49,'#c58b4a','#10192c','#293855','#0a1020'),gold);
     for(let i=0;i<3;i++)rect(x-14,y+i*5,28,2,'#916032');
     flame(x,y,0,-27,10)
   }
 },0,d,1);
 for(let d of [-1,1])at(195,0,()=>{
   const road=[53,478,74,478,74,470,118,470,118,445,182,445,182,420,201,420];
   poly(road,null,'#07e4ff44',7);poly(road,null,'#07e4ff',1.5);
   g.setLineDash([6,14]);g.lineDashOffset=time*29;poly(road,null,ivory,2)
 },0,d,1);
 glow(195,415,111,'#00dfff',.72,36);
 image('A',195,342+sin(time*1.4)*3,294);
 glow(195,298,67,'#00cffc',.48+.13*sin(time*2));spark(195,265+sin(time*1.4)*3,14,cyan);
 rect(-60,466,510,378,vert(466,174,'#04091800','#060c19ce','#060b17'));
 motes(-4,152,398,433,94,'#ffad46');
}


function title(){
 titleWorld();
 for(let d of [-1,1])at(195,52,()=>{
   poly([0,4,97,-6,59,3,24,5,41,9,13,8],metal(-8,19),'#995421',.8);
   line(20,-2,63,-9,gold);diamond(68,-10,3,1.6,gold)
 },0,d,1);
 diamond(195,50,17,23,metal(27,46),'#ffefba');
 diamond(195,50,12,18,navy);diamond(195,50,8,13,vert(37,26,'#e3ffff','#1affff','#007aa6'));
 glow(195,50,28,cyan,.4);
 at(195,105,()=>{
   g.font='bold 56px Georgia';g.scale(343/g.measureText(tr('name')).width,1.12);
   for(let i=6;i>=0;i--)txt(tr('name'),0,i,56,i?'#9f521f':vert(-25,43,'#fffbe5','#ffe99b','#ffc853','#ae5725','#ffbc4b','#fff4b0'),'Georgia',700,i===6?5:0);
   g.textBaseline='middle';g.textAlign='center';g.strokeStyle='#ffe9a4';g.lineWidth=.72;g.strokeText(tr('name'),0,0)
 });
 spark(61,86,14,'#ffe498');spark(310,124,10,'#ffdb5b');
 txt(tr('subtitle'),195,156,11,ivory,'Segoe UI',700,3,1.6);
 for(let d of [-1,1]){
   line(195+120*d,156,195+171*d,156,'#dfa354');diamond(195+d*127,156,4,3,gold)
 }
 glow(195,596,144,'#01cf89',.22,51);
}
function flame(x,y,dx,dy,r){
 at(x,y,()=>{
   let l=hypot(dx,dy);
   glow(l*.63,0,l*.92,'#ff3c04',.72,r*2.1);
   g.globalCompositeOperation='lighter';
   for(let j=0;j<3;j++){
     let c=['#ec2406','#ff8712','#ffdf66'][j];
     for(let i=0;i<13;i++){
       let a=(i/12-.5)*1.7,b=r*(1-j*.31),v=l*(1.1-j*.18)*(.85+.16*sin(time*9+i*8))*(1-.26*a*a);
       g.globalAlpha=.32+j*.11;
       g.beginPath();g.moveTo(0,0);g.quadraticCurveTo(v*.64,b*(a-.58),v,b*a);
       g.quadraticCurveTo(v*.73,b*(a+.57),0,0);g.fillStyle=c;g.fill()
     }
   }
   g.globalAlpha=1;
   for(let i=0;i<24;i++){
    let t=(time*1.6+i*.137)%1;
    oval((.34+t)*l,cos(i*57+t)*t*r*1.25,1.9,.74,i%2?'#ff9120':'#fff86a')
   }
 },Math.atan2(dy,dx))
}


function pos(x,y){
 return wide?[left+(y+.5)*cell,topY+(8.5-x)*cell]:[left+(x+.5)*cell,topY+(y+.5)*cell]
}
function grid(x,y){
 let u=floor((x-left)/cell),v=floor((y-topY)/cell);
 return wide?[8-v,u]:[u,v]
}
function pathLine(points){
 const p=points.map(v=>pos(...v));g.beginPath();g.moveTo(...p[0]);
 for(let i=1;i<p.length-1;i++)g.arcTo(...p[i],...p[i+1],cell*.39);
 g.lineTo(...p.at(-1))
}
function river(points){
 
 g.save();pathLine(points);
 for(let [w,c] of [[.51,'#00bfc524'],[.32,'#00eeff35'],[.155,'#00ddffc9'],[.055,'#bbffff']]){
   g.lineWidth=cell*w;g.strokeStyle=c;g.stroke()
 }
 g.setLineDash([cell*.22,cell*.37]);g.lineDashOffset=-time*cell*.88;
 g.lineWidth=cell*.079;g.strokeStyle='#fffaa8';g.stroke();g.restore();
 for(let i=1;i<points.length;i++){
  let [x,y]=pos(...points[i-1]),[X,Y]=pos(...points[i]),l=hypot(X-x,Y-y);
  for(let j=0;j<l/cell-.15;j+=1.36){
    let t=(j+.42+(time*.88)%1.36)*cell/l;if(t>.92)continue;
    at(x+(X-x)*t,y+(Y-y)*t,()=>{
       poly([-4,-5,2,0,-4,5],null,'#026573',5);
       poly([-4,-5,2,0,-4,5],null,'#fff2a1',2.6)
    },Math.atan2(Y-y,X-x),cell/37)
  }
 }
}
function block(x,y,ghost=false,valid=true,fused=false){
 at(x,y,()=>{
   const c=ghost?valid?'#64ffda':'#ff425f':fused?'#ffb844':'#7289aa';
   if(!ghost)plate(-18,-11,36,37,4,'#020512a3');
   plate(-18,-17,36,38,3,vert(-7,28,'#374360','#12172b','#232e44','#070f24'),ghost?c:'#080e1f',1.4);
   rect(-14,14,28,2,ghost||fused?c:'#374462');
   plate(-18,-20,36,33,4,vert(-20,33,ghost?c:'#98acc0','#475775','#1e2b47','#51627b'),c,.72);
   plate(-15.5,-17.4,31,27,3,vert(-16,23,ghost?valid?'#208e91':'#99344b':'#374765',ghost?'#102635':'#202e4a'),'#10182a',1);
   for(let i=0;i<22;i++)rect(rand()*24-13,rand()*21-15,rand()*2,.6,'#aecbfc2b');
   for(let d of [-1,1])at(0,-4,()=>{
     poly([-16,-4,-16,-11,-12,-14,-5,-14],null,ghost||fused?c:'#cda065',1.44);
     line(-13,-8,-13,-10,'#ffdc85',1.3);
   },d===1?0:pi);
   diamond(0,-4,8,8,null,ghost||fused?c:'#101e34',1.2);
   diamond(0,-4,4,4,ghost||fused?c:'#758aa7');
   if(fused||ghost){
     glow(0,-5,20,c,.38);
     for(let d of [-1,1])line(8*d,-4,18*d,-4,c,1.3)
   }
 },0,cell/37)
}
function floorTiles(){
 let w=cell*(wide?13:9),h=cell*(wide?9:13);
 plate(left-7,topY-7,w+14,h+14,9,'#1d2e42','#b88c58',1.7);
 plate(left-3,topY-3,w+6,h+6,4,'#0b1422','#647695',1);
 for(let y=0;y<13;y++)for(let x=0;x<9;x++)at(...pos(x,y),()=>{
   rect(-18,-18,36,36,rand()<.52?'#101e30':'#122237');
   plate(-17,-17,34,34,5,null,'#243347',.76);
   for(let i=0;i<7;i++)rect(rand()*30-15,rand()*30-15,1,.7,'#88b5df42');
   if((x+y*3)%7===0){
     diamond(0,0,14,14,null,'#29435a');oval(0,0,9,9,null,'#36516b',.7);
     diamond(0,0,4,7,'#385771')
   }
 },0,cell/37);
 for(let d of [0,1])for(let i of [.12,.46,.85]){
    let x=left+d*w,y=topY+i*h;
    glow(x,y,cell*1.87,'#ff6a11',.29);
    plate(x-5,y-6,10,17,3,'#46291b',gold);
    flame(x,y,0,-cell*.44,5)
 }
}


function arc(a,b,seedN=0,branch=false){
 let [x,y]=a,[u,v]=b,n=branch?5:12,p=[x,y];
 let ph=floor(time*12)+seedN;
 for(let i=1;i<n;i++){
    const xx=x+(u-x)*i/n+sin(85*i+ph)*(branch?3:5.2),yy=y+(v-y)*i/n+cos(31*i+ph)*5;
    p.push(xx,yy);
    if(i%5===0&&!branch)arc([xx,yy],[xx+21*sin(i+ph),yy-17],i,true)
 }
 p.push(u,v);
 for(let [w,c] of [[10,'#2b47ff3f'],[5,'#008cff88'],[3,'#33dfff'],[1.4,'#ffffff']])poly(p,null,c,w*(branch?.46:1)*cell/37)
}
function frost(x,y){
 let r=cell*1.17;
 glow(x,y,r*1.22,'#057fff',.61);
 for(let j=0;j<2;j++){
  let R=r*(.74+.25*((time+j*.5)%1));
  oval(x,y,R,R*.73,null,'#26baff7a',5);
  oval(x,y,R,R*.73,null,'#beffff',1)
 }
 for(let i=0;i<12;i++)at(x,y,()=>{
   let l=r*(.89+.09*sin(i*72+time*4));
   poly([0,l*.46,-4,l*.78,0,l*1.26,4,l*.78],'#1b92ffad','#98f5ff',.65);
   poly([0,l*.68,0,l*1.26,3,l*.8],'#cbfcff');
   diamond(-8,l,1.6,3.5,'#caffff')
 },i*tau/12+time*.13,1,.91);
}
function pool(x,y){
 const r=cell*1.17;
 glow(x,y,r*1.49,'#42ff0a',.55,r);
 oval(x,y,r,r*.45,'#3ed20955','#62ff57',1.5);
 for(let i=0;i<16;i++){
   let t=(i*.31+time*.6)%1;
   oval(x+sin(i*12)*r*.79,y+cos(i*3)*r*.29-t*13,1+3*t,1+3*t,'#169014','#baff79',1)
 }
}
