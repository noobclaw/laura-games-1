// RuneMaze model forge. Z up, counterclockwise rings, linear light.
const tau=2*Math.PI, {sin,cos,sqrt,pow}=Math;
const add=(a,b)=>a.map((v,i)=>v+b[i]), mul=(a,k)=>a.map(x=>x*k),
  sub=(a,b)=>add(a,mul(b,-1)), dot=(a,b)=>a.reduce((t,v,i)=>t+v*b[i],0),
  cross=([x,y,z],[a,b,c])=>[y*c-z*b,z*a-x*c,x*b-y*a],
  unit=a=>mul(a,1/(Math.hypot(...a)||1)), rgb=h=>[16,8,0].map(k=>((h>>k)&255)/255);
const gold=[0xffac39,.91,.25], bright=[0xffd47a,.88,.19], bronze=[0xb45a24,.83,.35],
  rock=[0x273556,.52,.35], black=[0x10182d,.58,.29], steel=[0x546487,.76,.24],
  teal=[0x13eaff,.24,.13,1.45], sun=[0xff8115,.2,.13,1.8],
  white=[0xfff6b4,.1,.14,3], mint=[0x48ff53,.1,.15,1.5], pink=[0xff318d,.2,.14,1.5],
  glass=[0x00caff,.32,.13,-1], amber=[0xff7303,.31,.13,-1];
let vertices=[], origin=[0,0,0], basis=[[1,0,0],[0,1,0],[0,0,1]];
function transform(p){return p.reduce((v,d,i)=>add(v,mul(basis[i],d)),origin)}
function frame(p,a,fn,axis=[0,0,1]){
  let o=origin,b=basis,z=unit(axis),x=unit(cross([0,1,0],z)),y=cross(z,x);
  origin=transform(p);
  basis=[add(mul(x,cos(a)),mul(y,sin(a))),add(mul(x,-sin(a)),mul(y,cos(a))),z]
    .map(v=>v.reduce((r,k,i)=>add(r,mul(b[i],k)),[0,0,0]));
  fn();origin=o;basis=b;
}
function tri(a,b,c,[h,m,r,e=0]){
  [a,b,c]=[a,b,c].map(transform);
  const n=unit(cross(sub(b,a),sub(c,a)));
  for(let v of [a,b,c]) vertices.push(...v,...n,...rgb(h),m,r,e);
}
function radial(n,fn,a=0){for(let i=0;i<n;i++)fn(i*tau/n+a,i)}
function ring(n,r,z,a=0){
  let p=[];radial(n,t=>p.push([r*cos(t),r*sin(t),z]),a);return p
}
function loft(rows,mat){
  let prev;
  rows.forEach(([pts,material=mat],j)=>{
    const n=pts.length;
    for(let i=0;i<n;i++){
      let k=(i+1)%n,a=pts[i],b=pts[k];
      if(prev){
        tri(prev[i],prev[k],a,material);tri(a,prev[k],b,material);
      }
      if(i>0 && i<n-1 && (!j || j===rows.length-1)){
        if(j)tri(pts[0],a,b,mat);else tri(pts[0],b,a,mat);
      }
    }
    prev=pts;
  })
}
function turn(profile,mat,n=12,a=0){
  loft(profile.map(([z,r,m,t=0])=>[ring(n,r,z,a+t),m]),mat)
}
function band(z,r,h,mat,n=12,d=Math.min(.032,h*.26)){
  turn([[z,r-d],[z+d,r],[z+h-d,r],[z+h,r-d]],mat,n)
}
function box(x,y,z,w,l,h,d,m){
  function row(t,f){
    let a=w/2-f,b=l/2-f,k=d-f*.54;
    return [[a,b-k],[a-k,b],[-a+k,b],[-a,b-k],[-a,-b+k],[-a+k,-b],[a-k,-b],[a,-b+k]].map(([u,v])=>[u+x,v+y,t])
  }
  let e=Math.min(h*.32,d*.58);
  loft([[row(z,e)],[row(z+e,0)],[row(z+h-e,0)],[row(z+h,e)]],m)
}
function gem(z,r,h,m,n=6){
  turn([[z,.001],[z+h*.32,r,m,.15],[z+h*.69,r*.84,m,-.11],[z+h,.001]],m,n)
}
function plinth(i,j,h,hot=teal){
  frame([i,j,0],0,()=>{
    box(0,0,-.04,.98,.98,h,.105,black);
    box(0,0,.04,1,1,.11,.1,bronze);
    box(0,0,h-.35,1,1,.082,.085,gold);
    box(0,0,h-.27,.99,.99,.045,.085,hot);
    box(0,0,h-.226,1,1,.23,.109,rock);
    box(0,0,h-.013,.84,.84,.051,.08,gold);
    box(0,0,h+.017,.77,.77,.059,.073,black);
    radial(4,t=>frame([0,0,0],t,()=>{
      if(h>.73)frame([0,-.498,h*.42],0,()=>{
        frame([0,0,0],Math.PI/4,()=>{
          box(0,0,0,.255,.255,.026,.012,bronze);box(0,0,.021,.191,.191,.023,.013,black);
          box(0,0,.04,.089,.089,.021,.009,hot)
        })
      },[0,-1,.00001]);
      box(.36,-.491,.149,.076,.048,h-.479,.018,gold);
      box(.255,0,h+.071,.046,.53,.022,.007,bronze);
    }));
    frame([0,0,h+.068],Math.PI/4,()=>{
      box(0,0,0,.3,.3,.039,.026,bright);box(0,0,.025,.213,.213,.04,.02,black)
      box(0,0,.06,.119,.119,.028,.01,hot)
    })
  })
}
function foundation(b){
  for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++){
    if(!i&&!j)continue;
    plinth(i,j,b?.78:1.02+.16*(j-i),b?sun:teal)
  }
  if(!b)for(let k of [-1,1])for(let j=-1;j<=0;j++){
    // Interlocking raised seams link each L.
    frame([0,0,0],k<0?0:Math.PI,()=>{
      let z=1.02+.16*(j+1.5)*(-k);
      box(-1,j+.5,z-.11,.32,.33,.29,.03,gold);
      box(-1,j+.5,z+.13,.147,.34,.066,.018,teal);
      if(!j){
        const joint=1.02+.24*(-k);
        box(-.5,1,joint-.1,.33,.32,.28,.03,gold);
        box(-.5,1,joint+.13,.34,.147,.066,.018,teal)
      }
    })
  }
}
function base(light=teal,n=12){
 turn([[0,.71],[.13,.83],[.21,.83],[.28,.73,bright],[.39,.64,black],[.57,.63,rock],
       [.62,.73,gold],[.76,.75,bronze],[.84,.67,bright],[.85,.49,black]],rock,n)
 band(.31,.698,.082,light,n);band(.46,.672,.064,gold,n);
 radial(n,t=>frame([0,0,0],t,()=>box(.64,0,.24,.164,.143,.43,.041,gold)))
}
function core(){
 base();
 band(.865,.59,.06,teal);
 gem(.81,.634,1.92,glass,7);
 radial(6,t=>frame([0,0,.67],t,()=>{
    loft([[[.33,-.18,0],[.72,-.12,0],[.72,.12,0],[.33,.18,0]],
          [[.59,-.158,.36],[.79,-.04,.35],[.79,.04,.35],[.59,.158,.36]],
          [[.76,-.012,.81],[.79,-.005,.82],[.79,.005,.82],[.76,.012,.81]]].map(p=>[p]),gold);
    frame([.787,0,.29],0,()=>gem(-.06,.076,.16,teal,4),[1,0,.14])
 }))
}
function cannon(){
  base(sun,6);
  band(.71,.685,.64,black,8);band(.91,.72,.096,teal,8);band(1.14,.72,.21,gold,8);
  frame([0,0,1.45],0,()=>{
    turn([[-.94,.28],[-.75,.63],[-.66,.7,bright],[-.34,.76],[-.25,.74,gold],[.28,.72,rock],[.47,.57,gold],[1.04,.54]],black,8);
    band(-.49,.78,.13,gold,8);band(-.29,.752,.085,teal,8)
    band(.51,.62,.19,bright,8);band(.75,.59,.13,sun,8);band(.89,.69,.29,gold,8,.069);
    band(1.013,.695,.066,bronze,8,.011);
    band(1.031,.698,.026,sun,8,.005);
    band(1.166,.572,.067,black,8);band(1.226,.492,.1,bright,8);
    band(1.318,.406,.043,bronze,8);band(1.36,.357,.038,sun,8);
    gem(1.19,.336,.64,amber,8);
    radial(8,(t,i)=>frame([0,0,0],t,()=>{
      box(.67,0,-.27,.227,.28,.7,.065,gold);
      box(.77,0,-.2,.053,.125,.49,.02,black);
      box(.792,0,-.15,.053,.066,.32,.013,teal);
      box(.615,0,.58,.096,.122,.49,.032,bronze);
      if(i%2===0 && i!==6)frame([.72,0,-.018],0,()=>{
        band(0,.415,.184,bright,8);band(.18,.333,.06,black,8);gem(.214,.263,.5,glass,6)
      },[1,0,0])
    }))
  },[.822,-.28,.49])
}
function model(id){
  vertices=[];
  if(id==='A'||id==='B'){
    foundation(id==='B');
    frame([0,0,id==='A'?.77:.856],0,id==='A'?core:cannon);
  }else if(id==='core')core();
  else if(id==='cannon')cannon();
  else if(['foe','boss','ice','fire','acid','arc'].includes(id))tower(id);
  else production(id);
}

const vs=`#version 300 es
layout(location=0) in vec3 pos;
layout(location=1) in vec3 normal;
layout(location=2) in vec3 albedo;
layout(location=3) in vec3 info;
uniform mat3 cam;
uniform vec3 focus;
uniform float width;
out vec3 p,n,c,s,bary;
void main(){
 bary=vec3(gl_VertexID%3==0,gl_VertexID%3==1,gl_VertexID%3==2);
 p=pos;n=normal;c=albedo;s=info;
 vec3 q=(p-focus)*cam;
 gl_Position=vec4(q.xy*2./width,-q.z*.12,1.);
}`;
const fs=`#version 300 es
precision highp float;
in vec3 p,n,c,s,bary;
uniform mat3 cam;
uniform vec3 source,tint;
out vec4 frag;
float hash(vec3 q){q=fract(q*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
vec3 fres(vec3 f,float d){return f+(1.-f)*pow(1.-max(0.,d),5.);}
vec3 N,V,F,C;
float nv;
vec3 lamp(vec3 l,vec3 power){
 vec3 L=normalize(l),H=normalize(L+V);
 float nl=max(.0,dot(N,L)),nh=max(.0,dot(N,H));
 float a=s.y*s.y+.035,k=a*.65,b=nh*nh*(a*a-1.)+1.;
 float spec=a*a/(3.14159*b*b*4.*mix(nl,1.,k)*mix(nv,1.,k));
 return power*nl*(C*(1.-s.x)*.48+spec*fres(F,dot(H,V)));
}
float strip(float x,float y,float w){return exp(-pow(abs(x-y)/w,2.));}
void main(){
 V=cam[2]; N=normalize(n);
 if(dot(N,V)<0.)N=-N;
 float grain=hash(floor(p*vec3(345.,345.,795.)));
 N=normalize(N+.014*(grain-.5));
 C=pow(c,vec3(2.2)); F=mix(vec3(.044),C,s.x);
 nv=clamp(dot(N,V),0.,1.);
 vec3 R=reflect(-V,N)*cam;
 float a=R.y+R.x*.29;
 vec3 env=vec3(.032,.048,.088)+vec3(.48,.66,.94)*smoothstep(.02,.7,R.y)
 +vec3(2.5,2.,1.35)*(strip(a,.58,.112)+.43*strip(a,-.53,.07))
 +vec3(.34,.55,.98)*strip(R.x,-.82,.087);
 vec3 D=source-p;
 vec3 color=env*fres(F,nv)+C*.19+
 lamp(cam*vec3(-.68,.85,.61),vec3(4.,3.28,2.85))+
 lamp(cam*vec3(.78,.37,-.53),vec3(6.,2.73,.66))+
 lamp(cam*vec3(-.75,.14,-.49),vec3(1.,3.8,6.))+
 lamp(cam*vec3(.65,-.24,.64),vec3(1.3,.83,.73))+
 tint*(.04+max(dot(normalize(D),N),0.))*.29/(.12+dot(D,D));
 color*=.80+.093*grain;
 if(s.x>.8){
    float brush=hash(floor(vec3(p.xy*27.,p.z*987.)));
    color*=vec3(1.05,.97,.91)*(.935+.11*brush);
 }
 if(s.z>0.)color+=C*s.z*1.7;
 if(s.z<0.){
  // Refracted bands and internal facet reflections inside the crystal.
  vec3 q=refract(-V,N,.68)*cam;
  float h=sin(dot(p,cam[1])*3.1+q.x*12.+q.y*8.)*.5+.5;
  float f=strip(q.x+q.y*.6,.1,.15)+strip(h,.86,.113);
  float edge=min(min(bary.x,bary.y),bary.z);
  float glint=pow(abs(sin(q.x*15.7+q.y*8.1+n.z*4.)),3.);
  float streak=strip(bary.x+bary.y*.6,.48,.045);
  float intensity=.015+glint*(.16+1.95*h)+.18*streak+.68*pow(h,9.);
  vec3 fire=vec3(1.,.18,.006);
  vec3 ice=vec3(.004,.84,1.);
  color=color*.045+(C.r>.5?fire:ice)*intensity;
  color+=(C.r>.5?vec3(.82,.025,.0):vec3(.0,.018,.38))*(1.-glint);
  color+=vec3(.78,1.,1.)*(.68*strip(edge,.0,.012)+.61*pow(1.-nv,3.)+.53*f*glint);
 }
 color=max(color,vec3(.0));
 color=color*(2.51*color+.03)/(color*(2.43*color+.59)+.14);
 frag=vec4(pow(color,vec3(.49)),1.);
}`;
const quad=`#version 300 es
out vec2 uv;
void main(){uv=vec2((gl_VertexID<<1)&2,gl_VertexID&2);gl_Position=vec4(uv*2.-1.,0.,1.);}`;
const ao=`#version 300 es
precision highp float;
in vec2 uv; out vec4 outp;
uniform sampler2D tex;
uniform highp sampler2D dep;
uniform float width;
void main(){
 vec4 c=texture(tex,uv);
 if(c.a==0.){outp=c;return;}
 float d=texture(dep,uv).r;
 vec2 delta=vec2(dFdx(d),dFdy(d))*vec2(textureSize(tex,0));
 float occ=0.;
 float start=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))))*6.28;
 for(int i=0;i<32;++i){
  float t=float(i)*2.4+start,r=(float(i)+1.)*.00194;
  vec2 v=r*vec2(cos(t),sin(t));
  float h=(d-texture(dep,uv+v).r+dot(v,delta))/.06/width;
  occ+=smoothstep(.09,.6,h/r)*(1.-smoothstep(.023,.23,h));
 }
 outp=vec4(c.rgb*exp(-occ*.054),1.);
}`;
function shader(gl,v,f){
 const prog=gl.createProgram();
 for(let [src,type] of [[v,gl.VERTEX_SHADER],[f,gl.FRAGMENT_SHADER]]){
   let sh=gl.createShader(type);gl.shaderSource(sh,src);gl.compileShader(sh);
   if(!gl.getShaderParameter(sh,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(sh));
   gl.attachShader(prog,sh)
 }
 gl.linkProgram(prog);if(!gl.getProgramParameter(prog,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(prog));
 gl.useProgram(prog);return key=>gl.getUniformLocation(prog,key)
}
function canvas(n){let c=document.createElement('canvas');c.width=c.height=n;return c}
function render(id,n){
 model(id);
 const A=id==='A',B=id==='B',hero=A||B,g=canvas(n),gl=g.getContext('webgl2',{antialias:false,preserveDrawingBuffer:true});
 if(!gl)throw Error('WebGL2 unavailable');
 const [w,a,e,z]=A?[5.18,.55,.522,1.398]:B?[4.91,.21,.355,1.36]:
 id==='pedestal'?[2.24,.39,.94,.44]:id==='portal'?[2.77,.13,1.09,.31]:
 beasts.includes(id)?[beasts.indexOf(id)>5?4.1:3.45,.13,.48,beasts.indexOf(id)>5?1.4:1.12]:
 ['railgun','tempest','cauldron','caldera'].includes(id)?[id==='railgun'?3.68:2.86,0,.93,.24]:
 id==='core'?[3.03,.43,.52,1.24]:id==='cannon'?[3.53,.21,.5,1.19]:id==='boss'?[3.65,0,.53,1.21]:[3.02,.24,.59,1.04];
 let right=[cos(a),sin(a),0],view=[sin(a)*cos(e),-cos(a)*cos(e),sin(e)],up=cross(view,right);
 let uni=shader(gl,vs,fs);
 gl.uniformMatrix3fv(uni('cam'),false,[...right,...up,...view]);gl.uniform1f(uni('width'),w);
 gl.uniform3fv(uni('focus'),[0,0,z]);gl.uniform3fv(uni('source'),B?[1,-.3,3]:[0,0,hero?2.35:1.6]);
 gl.uniform3fv(uni('tint'),B||id==='fire'?[1,.32,.025]:id==='acid'?[.14,1,.22]:[.03,.65,1]);
 const fb=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,fb);
 for(let i=0;i<2;i++){
   gl.activeTexture(gl.TEXTURE0+i);let t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);
   gl.texStorage2D(gl.TEXTURE_2D,1,i?gl.DEPTH_COMPONENT24:gl.RGBA8,n,n);
   gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.NEAREST);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.NEAREST);
   gl.framebufferTexture2D(gl.FRAMEBUFFER,i?gl.DEPTH_ATTACHMENT:gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,t,0)
 }
 gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(vertices),gl.STATIC_DRAW);
 for(let j=0;j<4;j++){gl.enableVertexAttribArray(j);gl.vertexAttribPointer(j,3,gl.FLOAT,false,48,j*12)}
 gl.enable(gl.DEPTH_TEST);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);gl.drawArrays(gl.TRIANGLES,0,vertices.length/12);
 gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.disable(gl.DEPTH_TEST);uni=shader(gl,quad,ao);
 gl.uniform1i(uni('tex'),0);gl.uniform1i(uni('dep'),1);gl.uniform1f(uni('width'),w);gl.drawArrays(gl.TRIANGLES,0,3);
 let out=canvas(n);out.getContext('2d').drawImage(g,0,0);
 if(gl.getError())throw Error('WebGL error');
 gl.getExtension('WEBGL_lose_context')?.loseContext();
 return out
}

function icon(id,n){
 const b=id==='B', art=render(id,n),out=canvas(n),g=out.getContext('2d'),k=n/1024;
 g.scale(k,k);
 function glow(x,y,r,c,h=r){
  g.save();g.translate(x,y);g.scale(1,h/r);
  let gr=g.createRadialGradient(0,0,0,0,0,r);gr.addColorStop(0,c);gr.addColorStop(1,c.slice(0,7)+'00');
  g.fillStyle=gr;g.fillRect(-r,-r,r*2,r*2);g.restore()
 }
 let seed=2743,rand=()=>((seed=seed*16807%2147483647)/2147483647);
 g.fillStyle='#040920';g.fillRect(0,0,1024,1024);
 glow(537,399,644,b?'#20386c':'#035b87');glow(242,393,407,b?'#9a3421':'#088f98');
 glow(788,480,358,b?'#fc9533':'#417bcd');glow(482,809,458,'#244777',213);
 glow(512,803,432,'#000015',146);
 g.globalCompositeOperation='lighter';
 for(let i=0;i<248;i++){
   let x=rand()*1024,y=rand()*1024,r=rand()**3*3+.5;
   glow(x,y,r*4,'#ff841c59');glow(x,y,r,'#ffe196',r*1.5)
 }
 g.globalCompositeOperation='source-over';g.shadowColor='#00071a';g.shadowBlur=29*k;g.shadowOffsetY=24*k;
 g.drawImage(art,0,0,1024,1024);g.shadowColor='transparent';
 g.globalCompositeOperation='lighter';g.globalAlpha=.128;
 g.filter='blur('+n*.019+'px)';g.drawImage(art,0,0,1024,1024);
 g.filter='none';g.globalAlpha=1;
 function flare(x,y,s,c){
   glow(x,y,s,c+'6e');glow(x,y,s*.92,c+'bf',s*.034);
   glow(x,y,s*.04,'#fffdea',s*.54);glow(x,y,s*.18,'#fffbe0')
 }
 if(!b){
   glow(512,298,222,'#00ccff41');flare(512,427,141,'#09edff');flare(512,153,82,'#50ffff');
   flare(248,535,63,'#ffad4b');flare(716,673,56,'#ffab59');
 }else{
   g.save();g.translate(748,231);g.rotate(-.62);
   glow(83,0,252,'#ff621694',75);
   for(let [h,c] of [[39,'#ff7515'],[17,'#ffbc31'],[7,'#fff7bc']]){
     g.fillStyle=c;g.beginPath();g.moveTo(-12,0);g.lineTo(17,-h);g.lineTo(264,0);g.lineTo(17,h);g.fill()
   }
   g.restore();flare(750,231,128,'#ff9315');flare(394,416,78,'#53ebff');flare(364,131,88,'#10edff');
 }
 for(let i=0;i<92;i++){
   let x=rand()*1024,y=rand()*1024;if(x>213&&x<804&&y<795)continue;
   g.save();g.translate(x,y);g.rotate(.35);let r=rand()*4+1;
   glow(0,0,r*4,'#ff76053d');glow(0,0,r*.62,'#ffb421',r*2.5);g.restore()
 }
 return out.toDataURL()
}


function brute(boss,accent){
 const armor=accent?[accent[0],.68,.3]:boss?[0x9b2253,.64,.33]:[0x6437ab,.51,.33],red=[0xff1039,.14,.26,2.2];
 for(let d of [-1,1]){
   frame([d*.359,-.06,0],0,()=>{
     box(0,0,0,.63,.91,.59,.14,black);box(0,-.21,.28,.658,.64,.32,.125,armor);
     band(.49,.35,.32,bronze,8)
   })
   frame([d*.93,-.23,.51],0,()=>{
     band(0,.4,.62,black,7);band(.22,.44,.113,armor,7);
     turn([[.49,.47],[.65,.59,bright],[.98,.5],[1.15,.19]],armor,7)
     if(boss)gem(1,.175,.49,bright,5)
   })
 }
 turn([[.45,.49],[.84,.77],[1.23,.81,armor],[1.63,.48]],black,8)
 frame([0,-.38,1.2],0,()=>{
   turn([[-.41,.39],[.09,.68],[.56,.68],[.81,.37]],armor,8)
   box(0,-.61,.098,1.065,.28,.514,.134,black);
   box(0,-.77,.1,.12,.071,.61,.031,gold);
   for(let d of [-1,1]){
     frame([d*.263,-.772,.34],0,()=>{
       box(0,0,0,.44,.126,.106,.039,red);
       box(0,0,.12,.536,.23,.116,.034,bronze)
     },[-.34*d,0,1])
     loft([[.32,.51,.228],[.59,.88,.196],[.95,1.13,.11],[1.39,1.05,.006]].map(([z,x,r])=>[ring(7,r,z).map(v=>add(v,[x*d,.02,0]))]),boss?bright:steel)
   }
   gem(.589,.246,.52,red,4)
 })
}
function tower(id){
 if(id==='boss'||id==='foe')return brute(id==='boss')
 let light={fire:sun,ice:teal,arc:teal,acid:mint}[id];
 base(light,8);
 if(id==='ice'){
    gem(.62,.546,1.94,glass,6);
    radial(5,t=>frame([0,0,.6],t,()=>frame([.48,0,0],0,()=>gem(0,.206,1.13,glass,5),[.32,0,1])));
 }else if(id==='arc'){
    band(.74,.326,1.16,bronze,10);
    for(let i=0;i<3;i++){
      band(.89+i*.27,.51-i*.045,.14,gold);band(1.03+i*.27,.344,.118,teal)
    }
    gem(1.51,.51,.945,glass,8);
    band(1.945,.531,.118,bright)
 }else{
    turn([[.64,.42],[.96,.745],[1.23,.78],[1.47,id==='acid'?.65:.91]],id==='acid'?black:bronze);
    band(1.355,id==='acid'?.76:.95,.154,bright);band(1.492,id==='acid'?.622:.821,.058,light);
    radial(7,t=>frame([0,0,0],t,()=>{
      frame([.677,0,0],0,()=>{if(id==='fire')gem(1.13,.17,.795,gold,4)
      else gem(1.55,.176,.328,mint)
    })}))
    if(id==='fire')gem(1.48,.45,.77,amber)
 }
}



const violet=[0x913cff,.35,.24,1.33],ruby=[0xea153e,.37,.22,1.4]
const beasts=['grunt','sprinter','shield','splitter','mender','swarm','juggernaut','titan','hydra','colossus']
function production(id){
 if(id==='pedestal'){base(bright,8);return}
 if(id==='portal'){
  turn([[0,.86],[.14,1],[.27,.92,bronze],[.28,.83,ruby],[.29,.75,gold],[.3,.66,violet],[.31,.62]],black,24)
  radial(8,t=>frame([0,0,0],t,()=>{box(.91,0,.13,.38,.22,.26,.06,gold);gemAt(.9,0,.33,.135,.5,violet)}))
  return
 }
 if(beasts.includes(id)){
  const k=beasts.indexOf(id),boss=k>5,light=[pink,sun,bright,violet,mint,ruby,sun,teal,mint,violet][k]
  if(k===5||k===3){
   gem(.1,.83,1.88,light)
   radial(k===3?6:3,t=>frame([0,0,0],t,()=>{gemAt(.72,0,.33,.32,1.62,black);gemAt(.78,0,.77,.26,.88,light)}))
   box(0,-.68,.89,.9,.24,.28,.06,black);box(0,-.82,1,.52,.11,.1,.03,white)
   return
  }
  brute(boss,light)
  if(k===2)frame([0,-1.23,1],0,()=>{band(0,1,.22,gold,6);band(.2,.84,.12,steel,6);gem(.28,.51,.42,amber)},[0,-1,.01])
  if(k===1)for(let d of [-1,1])frame([d*.9,0,.6],0,()=>gem(0,.29,1.92,sun),[d*.37,.52,1])
  if(k===4){box(0,-1.29,.48,.84,.16,.23,.04,mint);box(0,-1.29,.17,.22,.17,.84,.04,mint);band(2.55,.72,.09,mint)}
  if(boss){
   radial(7,t=>frame([0,-.22,0],t,()=>{gemAt(.55,0,1.86,.18,.98,gold);gemAt(.55,0,2.48,.14,.52,light)}))
   if(k===7)for(let d of [-1,1])gemAt(d*1.19,0,1,.4,1.97,glass)
   if(k===8)for(let d of [-1,1])frame([d*1.17,-.48,1.69],0,()=>{band(0,.59,.73,rock,7);box(0,-.51,.34,.77,.18,.14,.03,mint);gem(.58,.36,.89,mint)})
   if(k===9)radial(12,t=>frame([0,.6,1.53],t,()=>gemAt(1.61,0,0,.24,.48,violet),[0,-1,.001]))
  }
  return
 }
 if(['solar','frost','blight'].includes(id))return tower({solar:'fire',frost:'ice',blight:'acid'}[id])
 if(['spark','prism','blade','beacon'].includes(id)){
  const light={spark:teal,prism:pink,blade:bright,beacon:mint}[id]
  base(light,8)
  if(id==='spark')for(let j of [-.33,.33])frame([-.42,j,.99],0,()=>{band(0,.32,1.19,steel,8);band(.83,.35,.23,gold,8);gem(1,.29,.7,teal)},[1,-.4,.66])
  if(id==='prism'){gem(.65,.72,1.87,violet,5);band(1.51,.77,.125,bright,5);gemAt(0,-.6,1.25,.27,.64,pink)}
  if(id==='blade')frame([0,0,1.47],0,()=>{band(0,.76,.15,steel);radial(10,t=>frame([0,0,0],t,()=>box(.72,.16,0,.32,.48,.18,.06,bright)));gem(.1,.41,.52,amber)},[0,-1,.51])
  if(id==='beacon'){band(.65,.28,1.31,bright);gem(1.34,.47,1.34,mint);radial(4,t=>frame([0,0,0],t,()=>gemAt(.59,0,1,.16,.9,gold)))}
  return
 }
 if(id==='railgun'){
  frame([-.54,0,0],0,()=>{band(0,.55,1.66,black,8);band(.22,.62,.19,gold,8);band(1.32,.62,.28,bright,8)
   radial(6,t=>frame([0,0,0],t,()=>{box(.54,0,.39,.1,.14,1,.03,pink);box(.43,0,1.56,.18,.21,.5,.04,gold)}))
   gem(1.32,.46,.98,pink)},[1,-.35,.3]);return
 }
 const light=id==='tempest'?teal:id==='caldera'?sun:mint
 if(id==='tempest'){
   gem(-.7,.74,1.56,glass);radial(5,t=>frame([0,0,0],t,()=>{gemAt(.8,0,-.56,.21,1.23,gold);gemAt(.8,0,.28,.22,.69,teal)}))
 }else{
   turn([[-.44,.35],[-.12,.81],[.34,.94,bronze],[.48,1,bright],[.51,.75,light]],black,8)
   radial(8,t=>frame([0,0,0],t,()=>gemAt(.84,0,-.33,.18,1,light)))
   if(id==='caldera')gem(.23,.68,1.04,amber)
   else for(let j of [-.4,0,.4])gemAt(j,0,.33,.27,1-Math.abs(j),mint)
 }
}
function gemAt(x,y,z,r,h,c){frame([x,y,z],0,()=>gem(0,r,h,c))}
