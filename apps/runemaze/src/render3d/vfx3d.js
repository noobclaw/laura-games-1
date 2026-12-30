import { T, PI, V, group, box, cyl, rod, rock, gem, ring, plane, glow, random, softMap } from './textures3d.js';
const vapor=new T.MeshBasicMaterial({map:softMap(false),transparent:true,depthWrite:false,opacity:.64})
const trail = new T.MeshBasicMaterial({ transparent: true, depthWrite: false, opacity: 0.32 });
const ribbon = new T.MeshBasicMaterial({ transparent: true, depthWrite: false, opacity: 0.68 });
export function sample(path, s) {
  const j = Math.min(path.length - 2, Math.max(0, Math.floor(s))),
    [x, z] = path[j],
    [u, v] = path[j + 1];
  return [x + (u - x) * (s - j), z + (v - z) * (s - j), Math.atan2(u - x, v - z)];
}
export function trailFX(root, path) {
  const arrows = [];
  for (let i = 0; i < path.length - 1; i++) {
    const [x, z, a] = sample(path, i + 0.5),
      m = group(root, x, 0.025, z);
    m.rotation.y = a;
    plane(m, trail, 0xbb7c39, 0, 0, 0, 0.57, 1.02);
    plane(m, ribbon, 0xffde73, 0, 0.012, 0, 0.088, 1.02);
    if (i % 2 === 0) {
      const p = group(root);
      arrows.push(p);
      for (const s of [-1, 1]) rod(p, 'lit', 0xffeb9a, [s * 0.167, 0, -0.086], [0, 0.01, 0.077], 0.042);
    }
  }
  return (t) =>
    arrows.forEach((m, i) => {
      const [x, z, a] = sample(path, (i * 2 + t * 0.87) % (path.length - 1));
      m.position.set(x, 0.107 + 0.034 * Math.sin(t * 5 + i), z);
      m.rotation.y = a;
    });
}
const beam = new T.MeshBasicMaterial({
  transparent: true,
  opacity: 0.34,
  depthWrite: false,
  blending: T.AdditiveBlending,
});
function line(m, a, b, r) {
  const v = b.clone().sub(a);
  m.position.copy(a).lerp(b, 0.5);
  m.scale.set(r, v.length(), r);
  m.quaternion.setFromUnitVectors(V(0, 1, 0), v.normalize());
}
const wheel=(p,c,r=1,y=.08)=>{
 const m=ring(p,'lit',c,0,y,0,r)
 m.rotation.x=PI/2
 return m
}
const strand=(p,c,k='lit')=>cyl(p,k,c,0,0,0,1,1)
const point=([x,y,h=.75])=>V(x-4,h,y-6)
export function attack(p,e,a){
 const type=e.kind,ends=e.to.map(([x,y],i)=>point([x,y,e.heights?.[i]])),b=ends[0],rng=random(17)
 const steps=[],ray=(c,k)=>strand(p,c,k)
 if(type==='spark'){
  const dir=b.clone().sub(a).normalize(),side=V(dir.z,0,-dir.x).normalize()
  const muzzle=glow(p,0xffcc50,...a,1.35)
  // Branch A already fires three separate engine events, 55 ms apart.
  const volley=e.branch==='A'
  for(const sign of volley?[0]:[-1,1]){
   const core=ray(0xfffacc),tail=ray(0xffab16,beam),offset=side.clone().multiplyScalar(sign*.09)
   steps.push(t=>{
    const f=Math.max(0,Math.min(1,volley?t*1.52:t*1.47-(sign+1)*.14))
    const to=a.clone().lerp(b,f).add(offset),from=a.clone().lerp(b,Math.max(0,f-.37)).add(offset)
    line(core,from,to,.039);line(tail,from,to,.105)
    core.visible=tail.visible=f>0&&f<1
    muzzle.visible=t<.45
   })
  }
 }
 if(type==='spark')for(let i=0;i<8;i++){
  const end=i<4?a:b,dir=V(Math.sin(i*1.57),.72,Math.cos(i*1.57))
  const m=ray(i%2?0xffcf35:0xfff9cf)
  steps.push(t=>{
   const f=i<4?t*3:(t-.59)*2.46
   m.visible=f>=0&&f<1
   if(m.visible)line(m,end.clone().addScaledVector(dir,.24*f),end.clone().addScaledVector(dir,.21+.22*f),.042*(1-f))
  })
 }
 if(type==='prism')for(const end of ends){
  const glowRay=ray(0xfd25e9,beam),heart=ray(0x5bfcff),thread=ray(0xfffbff)
  const light=glow(p,0xff3798,...end,1.4)
  steps.push(t=>{
   const r=(e.ramp||1)*(.046+.005*Math.sin(t*18))
   line(glowRay,a,end,r*2.1);line(heart,a,end,r);line(thread,a,end,r*.52)
   light.scale.setScalar(1+r*8)
  })
 }
 if(type==='blade'){
  const disk=group(p),route=[a,...ends]
  wheel(disk,0xffc93c,.24,0)
  cyl(disk,'brass',0xd88623,0,0,0,.22,.11)
  for(let i=0;i<6;i++){
   const tooth=group(disk);tooth.rotation.y=i*PI/3
   gem(tooth,'brass',0xe5faff,.32,0,0,.59,.12,.26).rotation.y=.42
   box(tooth,'lit',0xffd364,.48,0,-.16,.08,.09,.21).rotation.y=-.46
  }
  const lengths=ends.map((v,i)=>route[i].distanceTo(v)),length=lengths.reduce((v,n)=>v+n,0)
  const slash=Array.from({length:8},(_,i)=>ray(i<3?0xfff7c5:0xffb01b,i<3?'lit':beam))
  const along=d=>{
   let i=0
   while(i<lengths.length-1&&d>lengths[i])d-=lengths[i++]
   return route[i].clone().lerp(ends[i],d/(lengths[i]||1))
  }
  steps.push(t=>{
   disk.position.copy(along(t*length))
   let prev=disk.position.clone()
   slash.forEach((m,i)=>{
    const f=(i+1)/8,next=along(Math.max(0,t*length-1.36*f))
    next.y+=.27*Math.sin(PI*f)
    line(m,prev,next,.077*(1-.92*f));prev=next
   })
   disk.rotation.set(.36,t*27,.18)
  })
 }
 if(type==='arc'||type==='tempest'){
  const heavy=type==='tempest'
  ends.forEach((end,j)=>{
   const start=j?ends[j-1]:a
   const parts=Array.from({length:j?4:8},()=>[ray(0xf6ffff),ray(heavy?0x49bdff:0xb53eff,beam)])
   steps.push(t=>{
    const rnd=random(Math.floor(t*12)+j)
    let last=start
    parts.forEach(([m,n],i)=>{
     const q=start.clone().lerp(end,(i+1)/parts.length)
     if(i<parts.length-1)q.add(V(rnd()-.5,rnd()-.5,rnd()-.5).multiplyScalar(j?.31:.56))
     line(m,last,q,heavy?.046:.029);line(n,last,q,heavy?.145:.094)
     last=q
    })
   })
  })
  if(heavy){
   const wave=wheel(p,0x98dfff);wave.position.set(b.x,.11,b.z)
   steps.push(t=>wave.scale.setScalar(.1+t*(e.branch==='A'?2.4:1.4)))
  }
 }
 if(type==='caldera'||type==='blight'){
  const hot=type==='caldera',c=hot?0xff600a:0x4cff88
  const ball=group(p)
  rock(ball,hot?'lava':'ice',c,0,0,0,hot?.83:.51)
  glow(ball,c,0,0,0,1.47)
  const arc=(m,t)=>{
   m.position.copy(a).lerp(b,t);m.position.y+=t*(1-t)*(hot?8.6:5.2)
  }
  b.y=.1
  steps.push(t=>{arc(ball,t);ball.rotation.x=t*9})
  for(let i=1;i<=10;i++){
   const m=rock(p,i%2?'lit':beam,i%3?c:hot?0xffd523:0xbeff53,0,0,0,.36-i*.028)
   steps.push(t=>arc(m,Math.max(0,t-i*.027)))
  }
 }
 if(type==='railgun'||type==='lock'){
  const lock=type==='lock',end=ends.at(-1)
  const core=ray(lock?0xff3893:0xfff8db),plasma=ray(0xf90abe,beam)
  const shock=ring(p,'lit',0xff6eae,0,0,0,.3)
  steps.push(t=>{
   if(lock&&e.track)end.set(e.x-4+16*Math.cos(e.track.angle),.75,e.y-6+16*Math.sin(e.track.angle))
   const r=lock?.014:.11*(1-t*.8)
   line(core,a,end,r);line(plasma,a,end,r*3)
   shock.position.copy(a).lerp(end,lock?1:t);shock.lookAt(end.clone().multiplyScalar(2).sub(a))
   shock.scale.setScalar(lock?.4-.29*t:.15+.67*t)
  })
 }
 if(type==='solar'){
  const nova=e.branch==='B'
  if(!nova)line(cyl(p,beam,0xff5104,0,0,0,1,1,5),a,b,e.branch==='A'?.28:.19)
  for(let i=0;i<32;i++){
   const dir=i*2.4,r=rng(),m=gem(p,i%3?'lit':beam,[0xff4e07,0xffba12,0xffed76][i%3],0,0,0,.15,.39,.14)
   steps.push(t=>{
    const f=nova?t:(i*.618+t)%1
    const w=nova?e.range:r*(e.branch==='A'?1.45:1)
    if(nova){
     m.position.set(e.x-4+Math.cos(dir)*w*f,.25+.65*f,e.y-6+Math.sin(dir)*w*f)
     m.scale.y=.15+.52*Math.sin(PI*f)
    }else m.position.copy(a).lerp(b,f).add(V(Math.cos(dir)*w,Math.sin(dir)*r,Math.sin(dir)*w).multiplyScalar(f))
    m.rotation.z=dir+t
   })
  }
 }
 if(type==='cauldron'){
  const cloud=group(p,e.x-4,.13,e.y-6)
  for(let i=0;i<19;i++){
   const dir=i*2.4,r=(e.range||3.6)*(.32+.67*rng())
   const puff=plane(cloud,vapor,i%2?0x2bff92:0x00ab66,0,0,0,1)
   puff.userData.face=true
   const bubble=rock(cloud,'lit',i%3?0x69ff9d:0xd7ff59,0,0,0,.12)
   steps.push(t=>{
    const radius=r*Math.sqrt(t),x=Math.sin(dir)*radius,z=Math.cos(dir)*radius
    const size=(1.8+i%4*.43)*Math.sin(PI*t)
    puff.position.set(x,.25+t*(.48+.12*(i%4)),z)
    puff.scale.set(size,size*.81,1)
    bubble.position.set(x+.22,t*(1.28+i%4*.31),z)
    bubble.scale.setScalar(.17*Math.sin(PI*t))
   })
  }
 }
 if(type==='frost'){
  const lance=e.branch==='B',c=0x77efff
  if(lance)line(ray(c),a,b,.105)
  const nova=group(p,lance?b.x:a.x,.08,lance?b.z:a.z)
  const wave=wheel(nova,c)
  steps.push(t=>wave.scale.setScalar((lance?.75:e.range||2)*t))
  for(let i=0;i<16;i++){
   const f=i*PI/8,r=lance?.56:(e.range||2)*.77
   const m=gem(nova,'ice',i%2?c:0xe0ffff,Math.cos(f)*r,0,Math.sin(f)*r,.22,1,.22)
   m.rotation.z=-Math.cos(f)*.42
   steps.push(t=>{
    m.scale.y=.08+1.1*Math.sin(PI*t)
    m.position.y=m.scale.y*.47
   })
  }
 }
 return t=>{for(const step of steps)step(t)}
}
// Store opacity in the magnitude of normalized instance colors. Each pool can fade
// independently while sharing one material and the existing instance buffers.
const liquid=new T.MeshBasicMaterial({transparent:true,depthWrite:false})
liquid.onBeforeCompile=shader=>{
 shader.fragmentShader=shader.fragmentShader.replace('#include <color_fragment>',`
   #include <color_fragment>
   float strength=max(max(diffuseColor.r,diffuseColor.g),diffuseColor.b);
   diffuseColor.rgb/=max(.001,strength);
   diffuseColor.a*=strength;
 `)
}
export function poolFX(root,p){
 const g=group(root,p.x-4,.06,p.y-6),c=p.lava?0xff740e:0x48ff78
 const pieces=[],dots=[]
 function fade(m,alpha=1){
  const col=m.userData.tint.clone()
  pieces.push([m,col.multiplyScalar(alpha/Math.max(col.r,col.g,col.b))])
  return m
 }
 let band
 if(p.line){
  g.rotation.y=-p.angle
  band=fade(box(g,liquid,0xfa1a8e,8,.05,0,16,.09,1),.42)
  fade(box(g,liquid,0xffdb87,8,.11,0,16,.06,.105))
 }else{
  fade(cyl(g,liquid,p.lava?0xff4914:0x08d353,0,0,0,p.r,.054,1,32),.62)
  fade(ring(g,liquid,c,0,.064,0,p.r)).rotation.x=PI/2
  for(let i=0;i<13;i++){
   const a=i*PI*2/13,x=Math.cos(a)*p.r,z=Math.sin(a)*p.r,r=.2+i%5*.15
   dots.push(fade(rock(g,liquid,i%2?c:p.lava?0xffef42:0xc1ff59,x*r,.1,z*r,.14)))
  }
 }
 return {g,update(t){
  const f=Math.min(1,(p.life??1)/.4)
  if(band)band.scale.z=.85+.21*Math.sin(t*11)
  for(const [m,col] of pieces)m.userData.tint.copy(col).multiplyScalar(f*f*(3-2*f)*(m===band?1+.33*Math.sin(t*11):1))
  dots.forEach((m,i)=>{const h=(t*1.6+i*.39)%1;m.position.y=.06+h*.48;m.scale.setScalar(.19*(1-h))})
 }}
}
export function link(p,a,b){
 const cord=strand(p,0xffc835,ribbon),orb=glow(p,0xffdd43,0,0,0,.58)
 return t=>{line(cord,a,b,.021+.008*Math.sin(4*t));orb.position.copy(a).lerp(b,t%1)}
}

const palette={
 melt:0xffd197,toxic:0x91ff25,conduct:0x4edaff,echo:0xff69ef,drop:0xe3bc89,heal:0x42ff8c,
 charge:0xffcb34,rally:0xff5912,pulse:0x47eaff,meteor:0xff6104,surge:0x88ffff,blink:0xab55ff,
 fission:0x2cffa6,burst:0xffac0a,treasure:0xffcc27,impact:0xff830b,splash:0x9bfa1f
}
export function burstFX(p,e,shade){
 const k=e.type||e.kind,c=shade||palette[k],steps=[]
 const heal=k==='heal',dead=k==='death',coins=k==='treasure',meteor=k==='meteor'
 const icy=['surge','pulse','conduct'].includes(k),spores=['splash','toxic','fission'].includes(k)
 const radius=e.r||({pulse:3.2,rally:3.2,charge:2.3,drop:e.fusion?1.7:1,heal:1.3,fission:2.2}[k]||1)
 if(meteor){
  const ball=group(p);rock(ball,'lava',c,0,0,0,1.2)
  glow(ball,0xffb424,0,0,0,2.5)
  for(let i=1;i<=6;i++)rock(ball,'lit',i%2?c:0xffd34a,-.22*i,.39*i,0,.84-i*.11)
  steps.push(t=>{ball.position.set(-4*(1-t),7*(1-t),0);ball.scale.setScalar(t>=1?.00001:1)})
 }
 if(k==='echo'&&e.to){
  const q=point(e.to[0]).sub(p.position)
  line(strand(p,c),V(0,.8,0),q,.068)
  glow(p,c,...q,1.45)
 }
 if(!dead&&!heal&&!coins){
  const wave=wheel(p,c)
  steps.push(t=>wave.scale.setScalar(.05+Math.sqrt(t)*radius))
 }
 if(k==='charge'){
  const dome=rock(p,ribbon,c,0,.34,0,1)
  steps.push(t=>dome.scale.setScalar(1+1.5*Math.sin(PI*t)))
 }
 if(icy||k==='rally'||meteor){
  const ring2=wheel(p,icy?0xffffff:0xffb11d)
  steps.push(t=>ring2.scale.setScalar(.02+t*radius*.81))
  if(meteor)cyl(p,'lava',0x813424,0,0,0,1.42,.08)
 }
 if(dead&&e.boss){
  const flash=glow(p,0xffdf8a,0,1.1,0,1)
  steps.push(t=>flash.scale.setScalar(6*Math.max(0,1-3*t)))
  for(let j=0;j<3;j++){
   const shock=wheel(p,j?c:0xffea9d)
   steps.push(t=>{
    const f=(t-j*.135)*2
    shock.visible=f>=0&&f<1
    shock.scale.setScalar(.01+Math.max(0,f)*3.2)
   })
  }
  for(let i=0;i<40;i++){
   const coin=i>=21,angle=i*2.4,delay=i%3*.12
   const m=coin?cyl(p,'brass',0xffdc36,0,0,0,.185,.079):box(p,'brass',i%3?c:0x526479,0,0,0,.23,.19,.12)
   const glint=coin?glow(p,0xffb434,0,0,0,.69):null,base=m.scale.clone()
   steps.push(t=>{
    const f=Math.max(0,(t-delay)/(1-delay)),r=f*(1.24+i%6*.38)
    m.visible=t>=delay
    m.position.set(r*Math.cos(angle),(.95+(coin?11:5)*f)*(1-f),r*Math.sin(angle))
    m.rotation.set(i+9*f,13*f,i+6*f)
    m.scale.copy(base).multiplyScalar((coin?1:2.6)*(1-f**4))
    if(glint){glint.visible=m.visible;glint.position.copy(m.position);glint.scale.setScalar(.83*(1-f*f))}
   })
  }
  return t=>steps.forEach(step=>step(t))
 }
 const count=dead?7:coins?16:icy?21:10
 for(let i=0;i<count;i++){
  const angle=i*2.4,x=Math.cos(angle),z=Math.sin(angle),gold=coins||dead&&i===0
  const m=gold?cyl(p,'brass',0xffce2a,0,0,0,.15,.066):dead?box(p,'stone',c,0,0,0,.23,.23,.23):
   spores||k==='drop'||meteor||k==='melt'?rock(p,k==='drop'?'stone':'lit',k==='melt'&&i%2?0xfeffff:c,0,0,0,.24):
   gem(p,icy?'ice':'lit',i%2?c:0xfff9b6,0,0,0,.17,icy?.92:.42,.19)
  const base=m.scale.clone(),sparkle=gold?glow(p,0xffe569,0,0,0,.72):null
  steps.push(t=>{
   const r=radius*(heal?.48:Math.sqrt(t))*(.65+.07*(i%5))
   const h=gold?2.6*t:heal?1.94*t:dead?.7+1.5*t-2.24*t*t:icy?.25:Math.sin(t*PI)*(.5+i%4*.37)
   m.position.set(x*r,h,z*r)
   if(sparkle)sparkle.position.copy(m.position)
   if(dead||gold)m.rotation.set(i+t*8,t*7,i+t*5)
   else m.rotation.z=-x*.55
   m.scale.copy(base).multiplyScalar(1-t*t)
  })
 }
 return phase=>{
  const f=meteor?phase/.32:phase
  const t=meteor?Math.max(0,(phase-.32)/.68):phase
  steps.forEach((fn,i)=>fn(meteor&&!i?f:t))
  if(meteor)p.children.slice(1).forEach(m=>m.visible=f>=1)
 }
}
