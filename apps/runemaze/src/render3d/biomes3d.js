import {
  T,
  PI,
  V,
  group,
  random,
  box,
  rock,
  gem,
  cyl,
  ring,
  rod,
  bevel,
  ao,
  glow,
  plane,canvas,softMap,
} from './textures3d.js';
const climates = [
  // zenith, haze, depths, sun, ambient, cliff, ledge, tile, pine, needle, stream
  [
    0x339de8, 0xffe8b7, 0x3f99c1, 0xffda92, 0xfff9ed, 0x855340, 0x76be3a, 0x68b94a, 0x07564d, 0x21a05b,
    0x47f6f8,
  ],
  [
    0x182348, 0x988ac4, 0x304d85, 0xffdec7, 0xabccff, 0x515978, 0xc6e7ff, 0xa0bace, 0x19476a, 0x4385ad,
    0x7beaff,
  ],
  [
    0x231743, 0xb88195, 0x194855, 0xffc277, 0xc8c0ff, 0x403453, 0x468c6a, 0x5e8871, 0x153c49, 0x33a47e,
    0x51fac8,
  ],
  [
    0x210e2b, 0xff6829, 0x610f23, 0xffad67, 0xffc0c8, 0x423345, 0x563840, 0x68515b, 0x361b29, 0xcc4931,
    0xff5410,
  ],
];
const brass = 0xffbb44,
  slate = 0x273044,
  bone = 0xe7dabb;
function atmosphere(scene, b) {
  const sky = new T.Mesh(
    new T.SphereGeometry(65, 32, 16),
    new T.ShaderMaterial({
      side: T.BackSide,
      // Pin the sky to the far plane even when portrait framing backs the camera past radius 65.
      depthWrite: true,
      uniforms: {
        sky: { value: new T.Color(b[0]) },
        haze: { value: new T.Color(b[1]) },
        abyss: { value: new T.Color(b[2]) },
        time: { value: 0 },
      },
      vertexShader: `varying vec4 clip;
    void main(){ clip=projectionMatrix*modelViewMatrix*vec4(position,1.); gl_Position=clip.xyww; }`,
      fragmentShader: `varying vec4 clip; uniform vec3 sky,haze,abyss;uniform float time;
    float hash(vec2 p){vec3 q=fract(p.xyx*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
    float noise(vec2 p){vec2 a=floor(p),u=fract(p);u=u*u*(3.-2.*u);
      return mix(mix(hash(a),hash(a+vec2(1,0)),u.x),mix(hash(a+vec2(0,1)),hash(a+1.),u.x),u.y);}
    void main(){
      vec2 uv=.5+.5*clip.xy/clip.w;
      vec2 p=uv*vec2(4.,6.)+vec2(.013*time,0.);
      float f=noise(p)*.52+noise(p*2.3)*.27+noise(p*5.)*.14+noise(p*11.)*.07;
      float y=uv.y+f*.16-.08;
      vec3 col=mix(abyss,sky,smoothstep(.15,.99,y));
      float mist=smoothstep(.35,.79,f+.07*sin(uv.y*27.));
      col=mix(col,haze,.56*exp(-28.*pow(abs(y-.72),2.))+.25*mist);
      float ray=noise(vec2((uv.x-.44*uv.y)*19.,.005*time));
      col+=haze*(.19*ray*uv.y+.88*exp(-7.*length(uv-vec2(.19,.84))));
      float cloud=smoothstep(.54,.77,f+.048*noise(p*8.));
      col=mix(col,haze*1.22,cloud*.51);
      // Two fog-softened ridgelines on the opaque sky mesh. Nothing intersects
      // the island or produces stacked transparent faces at oblique angles.
      float ridge=.45+.14*abs(sin(10.*uv.x+.5))+.05*noise(vec2(39.*uv.x,1.));
      float back=.55+.11*abs(sin(16.*uv.x+2.))+.05*noise(vec2(51.*uv.x,3.));
      float veil=smoothstep(.28,.63,y)*(1.-.66*cloud);
      col=mix(col,mix(sky,haze,.38),.36*veil*(1.-smoothstep(back-.004,back+.004,uv.y)));
      col=mix(col,mix(abyss,haze,.19),.51*veil*(1.-smoothstep(ridge-.003,ridge+.003,uv.y)));
      gl_FragColor=vec4(col*(1.-.31*length(uv-.5)),1.);
      #include <colorspace_fragment>
    }`,
    }),
  );
  scene.add(sky);
  sky.renderOrder = -10;
  sky.frustumCulled = false;
  sky.onBeforeRender = (_r, _s, camera) => {
    sky.position.copy(camera.position);
    sky.updateMatrixWorld();
  };
  return sky.material.uniforms.time;
}
// A single feathered water curtain per lip. Vertical UVs carry the opacity gradient.
const fallMap=canvas(64,128)
const taper=fallMap.createLinearGradient(0,0,0,128)
for(const [stop,alpha] of [[0,1],[.32,.97],[.56,.74],[.8,.23],[1,0]])
  taper.addColorStop(stop,'rgba(255,255,255,'+alpha+')')
fallMap.fillStyle=taper;fallMap.fillRect(0,0,64,128)
const curtain=new T.MeshBasicMaterial({map:new T.CanvasTexture(fallMap.canvas),transparent:true,depthWrite:false,side:T.DoubleSide})
const spray=new T.MeshBasicMaterial({map:softMap(false),transparent:true,opacity:.51,depthWrite:false})
const sheen=new T.ShaderMaterial({
  transparent:true,depthWrite:false,uniforms:{seconds:{value:0}},
  vertexShader:`varying vec2 water; varying vec3 tint;
    void main(){
      vec4 p=instanceMatrix*vec4(position,1.);
      water=p.xz; tint=instanceColor;
      gl_Position=projectionMatrix*modelViewMatrix*p;
    }`,
  fragmentShader:`varying vec2 water; varying vec3 tint; uniform float seconds;
    void main(){
      vec2 q=water+vec2(.13,.08)*seconds;
      float swell=sin(6.*q.x+3.*sin(3.*q.y))+cos(8.*q.y+sin(4.*q.x));
      float ripple=sin(24.*q.y+swell*2.3+sin(5.*q.x));
      float band=smoothstep(.75,1.,ripple)*smoothstep(.1,1.9,swell);
      gl_FragColor=vec4(tint,.16+.07*swell+.38*band);
      #include <colorspace_fragment>
    }`
})
export function biome(scene, solid, live, chapter, run) {
  const b = climates[chapter - 1],
    ice = chapter === 2,
    bog = chapter === 3,
    lava = chapter === 4;
  const rng = random(133),
    pick = (a) => a[Math.floor(rng() * a.length)],
    vary = (c, v = 0.3) => new T.Color(c).multiplyScalar(1 - v / 2 + rng() * v);
  const time = atmosphere(scene, b),
    trees = [],
    flames = [],
    motes = [],
    falls = [],puffs=[],
    portals = [];
  scene.fog = new T.FogExp2(b[1], 0.006);
  const sun = new T.DirectionalLight(b[3], ice ? 2.05 : lava ? 2.4 : bog ? 2 : 3.05);
  sun.position.set(-9, 13, -6);
  sun.castShadow = true;
  Object.assign(sun.shadow.camera, { left: -11, right: 11, top: 11, bottom: -11, near: 0.5, far: 40 });
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.normalBias = 0.026;
  sun.shadow.bias = -0.00022;
  const rim = new T.DirectionalLight(ice ? 0x6caaff : 0x99dfff, ice ? 1.5 : lava ? 1.65 : 0.96);
  rim.position.set(6, 4, 5);
  scene.add(sun, rim, new T.HemisphereLight(b[4], lava ? 0xff5627 : 0x8d7992, ice ? 1.1 : 1.42));
  function torch(x, y, z, lantern = false, power = 3) {
    const p = group(solid, x, y, z);
    cyl(p, 'stone', slate, 0, 0.12, 0, 0.23, 0.24, 0.74);
    cyl(p, 'brass', 0x795032, 0, 0.47, 0, 0.09, 0.6);
    for (const h of [0.25, 0.68, 0.86]) cyl(p, 'brass', brass, 0, h, 0, 0.155, 0.08);
    cyl(p, 'brass', slate, 0, 0.79, 0, 0.13, 0.24, 1.7);
    for (let i = 0; i < 4; i++) {
      const t = group(p);
      t.rotation.y = (i * PI) / 2;
      rod(t, 'brass', slate, [0.14, 0.78, 0], [0.19, lantern ? 1.33 : 1.05, 0], 0.035, 0.65);
    }
    const flame = group(live, x, y + 0.9, z);
    flames.push(flame);
    if (lantern) cyl(p, 'brass', brass, 0, 1.39, 0, 0.29, 0.22, 0.13, 4);
    rock(flame, 'lit', 0xff6707, 0, 0.13, 0, 0.34, 0.5, 0.32);
    gem(flame, 'lit', 0xffefa2, 0, 0.3, 0.03, 0.22, 0.58, 0.22).rotation.z = -0.16;
    glow(flame, 0xff680d, 0, 0.2, 0.12, 1.68);
    glow(flame, 0xffac30, 0, 0.21, 0.1, 0.78);
    if (power) {
      const l = new T.PointLight(0xff660e, power, 3.4, 1.7);
      l.position.set(x, y + 1.08, z);
      scene.add(l);
      flame.userData = { l, power };
    }
  }
  function pine(parent, x, y, z, h, far = false) {
    const p = group(parent, x, y, z);
    p.scale.setScalar(h);
    p.rotation.y = rng() * PI;
    cyl(p, 'wood', 0x693b28, 0, 0.24, 0, 0.074, 0.52, 0.6, 6);
    const oak = !ice && !far && rng() < 0.24 && Math.abs(z) < 6.6;
    if (oak) {
      for (let i = 0; i < 7; i++) {
        const tx = 0.225 * Math.sin(i * 2.4),
          tz = 0.225 * Math.cos(i * 2.4),
          ty = 0.53 + rng() * 0.29;
        rod(p, 'wood', 0x503421, [0, 0.18, 0], [tx, ty, tz], 0.045, 0.7);
        rock(p, 'grass', vary(i % 3 ? b[8] : bog ? 0x997094 : 0xb9d63c, 0.67), tx, ty, tz, 0.52, 0.5, 0.52);
      }
    } else
      for (let i = 0; i < 4; i++) {
        const r = 0.32 - i * 0.055;
        cyl(
          p,
          'grass',
          vary(i === 0 ? b[8] : b[9], 0.55),
          0,
          0.39 + 0.161 * i,
          0,
          r,
          0.45 - i * 0.025,
          0,
          7,
        ).rotation.y = i;
        if (ice)
          cyl(p, 'snow', 0xe3f8ff, 0, 0.46 + 0.161 * i, 0, r * 0.87, 0.37 - i * 0.018, 0, 7).rotation.y = i;
      }
    if (!far) {
      trees.push(p);
      ao(solid, x, z, h * 0.87, h * 0.87, y + 0.025);
    }
  }
  function spire(p, x, y, z, s, hot = lava) {
    for (let i = -1; i < 2; i++) {
      const h = (i === 0 ? 1.52 : 0.87) * s;
      const a = group(p, x + i * s * 0.27, y, z + rng() * 0.21);
      a.rotation.z = -i * 0.35;
      cyl(a, hot ? 'lava' : 'ice', hot ? 0x402b41 : 0x69eaff, 0, h * 0.36, 0, s * 0.21, h * 0.72, 0.8, 5);
      cyl(a, hot ? 'stone' : 'ice', hot ? 0x342439 : 0xcdffff, 0, h * 0.84, 0, s * 0.168, h * 0.32, 0, 5);
      gem(a, 'lit', hot ? 0xff5416 : 0xb8ffff, 0, h * 0.38, s * 0.17, 0.07, h * 0.62, 0.08);
    }
    glow(p, hot ? 0xff3e0a : 0x50dfff, x, y + 0.3, z + 0.16, s);
  }
  // Fractured overhangs. Each lip has its own strata, rubble and ground cover.
  function cliff(x, z, w, y = 0) {
    const depth = 1.6 + rng() * 2.9;
    for (let j = 0; j < 3; j++) {
      const s = w * (1.05 - j * 0.12);
      const m = rock(
        solid,
        'stone',
        vary(b[5], 0.65),
        x + 0.12 * j * (rng() - 0.5),
        y - 0.25 - depth * (0.38 + j * 0.26),
        z,
        s,
        depth * 0.77,
        s,
      );
      m.rotation.y = rng() * 3;
    }
    rock(solid, 'stone', vary(b[5]), x, y - 0.57, z, w * 1.12, 1.04, w * 1.12);
    rock(solid, ice ? 'snow' : lava ? 'lava' : 'moss', vary(b[6]), x, y - 0.13, z, w * 1.13, 0.53, w * 1.13);
    if (lava) {
      rod(
        solid,
        'lit',
        0xff5113,
        [x, y - 0.12, z + 0.48 * w],
        [x + 0.08, y - depth * 0.68, z + w * 0.38],
        0.05,
        0.2,
      );
      glow(solid, 0xff3406, x, y - 1.55, z + 0.47 * w, 1.8);
    }
  }
  bevel(solid, 'stone', b[5], 0, -1.13, 0, 10.1, 1.99, 14.1);
  bevel(solid, 'moss', lava ? 0x372838 : ice ? 0x67859b : 0x163f32, 0, -0.25, 0, 9.43, 0.33, 13.38, 0.025);
  for (let x = -4; x <= 4; x++)
    for (let z = -6; z <= 6; z++) {
      if(run?.grid[z+6][x+4]===3){
        const tint=lava?0xff6408:bog?0x29edad:0x29ceff
        box(solid,'lit',lava?0xce3411:bog?0x086459:0x116492,x,-.077,z,1,.025,1)
        plane(live,sheen,tint,x,-.058,z,1)
        for(const [a,d] of [[1,0],[-1,0],[0,1],[0,-1]])if(run.grid[z+6+d]?.[x+4+a]!==3){
          bevel(solid,'stone',b[5],x+a*.45,-.05,z+d*.45,a?.13:1,.13,d?.13:1,.06)
          bevel(solid,'stone',lava?0xae4727:ice?0x9cbac9:0x648e78,x+a*.415,-.028,z+d*.415,a?.07:1,.054,d?.07:1,.04)
        }
        continue
      }
      bevel(
        solid,
        ice || lava ? 'stone' : 'grass',
        vary(b[7], 0.26),
        x,
        -0.116,
        z,
        0.977,
        0.23,
        0.977,
        0.052,
      );
      if (x < 4 && z < 6)
        box(
          solid,
          'stone',
          ice ? 0xeafaff : lava ? 0xd27d50 : 0xc8c07d,
          x + 0.5,
          0.001,
          z + 0.5,
          0.124,
          0.029,
          0.124,
        ).rotation.y = PI / 4;
      for (let i = 0; i < 5; i++) {
        const dx = x + rng() * 0.89 - 0.445,
          dz = z + rng() * 0.89 - 0.445;
        rock(
          solid,
          ice ? 'snow' : 'moss',
          vary(ice ? 0xe6fbff : b[6], 0.7),
          dx,
          0.001,
          dz,
          0.05 + rng() * 0.15,
          0.025,
          0.062,
        );
      }
      if (ice && rng() < 0.54) rock(solid, 'snow', 0xe0f6ff, x + 0.26, 0.006, z - 0.31, 0.57, 0.06, 0.32);
    }
  const keepX=(run?.core[0]??4)-4
  const frontFalls=[-3,3].map(x=>Math.abs(x-keepX)>=2.5?x:Math.abs(keepX)===1?Math.sign(x)*4:keepX-Math.sign(keepX)*3)
  const nearPortal=(x,z)=>(run?.spawns||[[4,0]]).some(([column,row])=>
    Math.hypot(x-(column-4),z-(row-7.45))<2.65)
  function wild(x, z, s) {
    if(nearPortal(x,z)||z>6&&Math.abs(x-keepX)<2.05)return
    if (lava || (ice && rng() < 0.17)) spire(solid, x, 0.04, z, s * 0.86);
    else pine(live, x, 0.07, z, s * (1.22 + rng()));
    if (bog) {
      for (let i = 0; i < 4; i++) {
        const a = group(solid, x + rng() - 0.5, 0.13, z + rng() - 0.5);
        a.scale.setScalar(0.5 + rng());
        cyl(a, 'wood', bone, 0, 0.17, 0, 0.054, 0.34);
        rock(a, 'lit', i % 2 ? 0x45ffd7 : 0xff9f32, 0, 0.35, 0, 0.37, 0.21, 0.37);
        glow(a, i % 2 ? 0x0affbd : 0xff9b11, 0, 0.36, 0, 0.78);
      }
      for (let i = 0; i < 5; i++) {
        const a = group(solid, x, 0.04, z);
        a.rotation.y = i * 1.22;
        rod(a, 'wood', 0x5a3744, [0, 0.39, 0], [0.53, 0.12, 0.24], 0.14, 0.58);
        rod(a, 'wood', 0x5a3744, [0.53, 0.12, 0.24], [1, 0.03, 0.05], 0.083, 0.2);
      }
    }
  }
  function cascade(x, z, angle, width) {
    // Foam and its water column share the same depth pass, including cached terrain.
    const p = group(solid, x, 0.137, z)
    p.rotation.y = angle;
    const h=5.15,length=Math.hypot(h,.579)
    const veil=plane(p,curtain,lava?0xff5a0c:0x52cfea,0,-h/2,1.36,width,length)
    veil.rotation.x=-Math.atan2(.579,h)
    for(let i=0;i<13;i++){
      const m=plane(p,spray,lava?0xffbd65:0xd6faff,(rng()-.5)*width*1.6,-3.2-rng()*1.65,1.72+rng()*.42,1)
      m.userData.face=true
      puffs.push({m,y:m.position.y,size:1.65+rng()*1.4})
    }
    for (let j = 0; j < 9; j++) {
      const xx = ((j - 4) * width) / 9;
      const c = pick(lava ? [0xff3708, 0xff9710, 0xff2900] : [b[10], 0x7fdff6, 0x48b9d4]);
      box(p, 'lit', c, xx, -0.047, 0.294, width / 8, 0.13, 1.626);
      const sheet=group(p,xx,.012,1.069)
      sheet.rotation.x=-Math.atan2(.579,h)
      plane(sheet,curtain,c,0,-length/2,.013,width/9,length).rotation.x=0
      const m=plane(sheet,curtain,lava?0xffed67:0xe2ffff,0,-.5,.032,.039,.59+rng()*.82)
      m.rotation.x=0
      falls.push({m,length});
    }
    for (let i = 0; i < 14; i++)
      rock(p, 'lit', lava ? 0xffb113 : 0xdcffff, (rng() - 0.5) * width, 0, 1.075, 0.206, 0.21 * rng(), 0.24);
    for (const side of [-1, 1]) {
      for (let j = 0; j < 5; j++) {
        const edge = group(p, side * width * (0.53 + Math.sin(j * 7.83) * 0.054), -0.061, j * 0.341 - 0.414);
        rock(edge, 'stone', b[5], 0, 0, 0, 0.291, 0.326, 0.382);
        rock(edge, ice ? 'snow' : 'moss', b[6], 0, 0.113, 0, 0.31, 0.194, 0.331);
      }
    }
    glow(p, b[10], 0, -2, 1.32, 2.19);
  }
  for (const side of [-1, 1]) {
    for (let j = -7; j <= 7; j++) {
      const x = side * (5.09 + rng() * 0.35);
      cliff(x, j, 1.65 + rng() * 0.55, -0.09);
      if (j === side * 2) {
        cascade(x, j, (side * PI) / 2, 1.26);
        continue;
      }
      if (j === -3 || j === 4) {
        torch(side * 4.85, 0.06, j, bog, ice || lava ? 11 : 6);
        continue;
      }
      wild(x, j, (0.65 + rng() * 0.7) * (j < -5 ? 0.59 : 1));
      if (rng() < 0.7) wild(x + 0.57 * side, j + 0.37, 0.65);
    }
    for (let i = -4; i <= 4; i++) {
      const z = side * (7.08 + rng() * 0.32);
      cliff(i, z, 1.94, -0.11);
      if (frontFalls.includes(i) && side === 1) {
        cascade(i, z, 0, 1.08);
        continue;
      }
      if (Math.abs(i) > 1) wild(i, z, side > 0 ? 0.56 : Math.abs(i) === 2 ? 1.05 : 0.49);
    }
  }
  for (let i = -4; i <= 4; i++) {
    for (let j = 0; j < 9; j++) {
      const x = i + rng() - 0.5,
        z = 7.87 + rng() * 0.24;
      if (frontFalls.some(f=>Math.abs(x-f)<.67)) continue;
      const h = 0.25 + rng() * 0.86;
      if (lava) rod(solid, 'lit', 0xff6505, [x, -0.11, z], [x, -h - 1, z + 0.08], 0.066, 0.2);
      else {
        rock(solid, ice ? 'snow' : 'moss', vary(b[6], 0.59), x, -0.21, z, 0.45, 0.4, 0.39);
        rod(
          solid,
          ice ? 'ice' : 'grass',
          ice ? 0xa0deff : vary(b[8]),
          [x, -0.15, z],
          [x + 0.052, -h, z + 0.13],
          0.072,
          0.26,
        );
      }
    }
  }
  if (lava) {
    // Open seams between the basalt pillars on both shelves.
    for (const side of [-1, 1]) {
      const p = group(solid, side * 4.689, 0.141, 0);
      for (let i = 0; i < 26; i++) {
        const x = 0.132 * Math.sin(i * 2.3),
          z = i * 0.5 - 6.5;
        rod(p, 'lit', 0xff4104, [x, 0, z], [0.132 * Math.sin((i + 1) * 2.3), 0, z + 0.5], 0.112);
        rod(p, 'lit', 0xffcc33, [x, 0.098, z], [0.132 * Math.sin((i + 1) * 2.3), 0.098, z + 0.5], 0.028);
        if (i % 2 === 0) glow(p, 0xff4c0c, x, 0.2, z, 1.3);
      }
    }
  }
  for (let i = 0; i < 450; i++) {
    const s = rng() < 0.5 ? 1 : -1,
      x = (4.65 + rng() * 1.16) * s,
      z = rng() * 14 - 7;
    if(nearPortal(x,z))continue
    if (i % 5 === 0) rock(solid, 'stone', vary(b[5]), x, 0.13, z, 0.39, 0.42, 0.42);
    else
      gem(
        solid,
        'grass',
        pick(
          lava ? [0xe96018, 0x35182b] : ice ? [0xffffff, 0xa8e7ff] : [0xffc645, 0xee8670, 0xc3df42, 0x70b43b],
        ),
        x,
        0.224,
        z,
        0.112,
        0.18 + rng() * 0.19,
        0.14,
      ).rotation.z = rng() - 0.5;
  }
  function arch(p, r, c, ruin = false) {
    for (const s of [-1, 1]) {
      for (let j = 0; j < 4; j++) bevel(p, 'brick', vary(c), s * r, 0.162 + j * 0.32, 0, 0.42, 0.31, 0.58);
      for (const h of [0.12, 1.21]) bevel(p, 'stone', c, s * r, h, 0, 0.58, 0.21, 0.69);
    }
    for (let j = 0; j <= 10; j++) {
      if (ruin && j > 5 && j < 9) continue;
      const a = (j * PI) / 10;
      box(
        p,
        'stone',
        vary(c),
        Math.cos(a) * r,
        1.28 + Math.sin(a) * r,
        0,
        j === 5 ? 0.55 : 0.4,
        r * 0.316,
        0.54,
      ).rotation.z = a;
    }
  }
  for (const s of [-1, 1]) {
    if(run?.spawns.some(([x])=>Math.abs(x-4-s*4.11)<1.6))continue
    const p = group(solid, s * 4.11, 0.05, -6.96);
    p.rotation.y = -s * 0.45;
    arch(p, 0.73, ice ? 0xc3d6e9 : 0xb3a37f, s > 0);
    for (let i = 0; i < 7; i++) rock(p, 'moss', b[6], s * 0.71, 0.2 + i * 0.15, 0.24, 0.26, 0.28, 0.32);
  }
  function portal(x, violet) {
    const color = violet ? 0xbb44ff : 0xff243f;
    for (let i = 0; i < 3; i++) {
      cliff(x, -7.8 - i * 0.54, 1.8, -0.39);
      bevel(solid, 'brick', slate, x, -0.14, -6.8 - i * 0.62, 2.33, 0.37, 0.65);
    }
    for (const s of [-1, 1]) {
      for (let j = 0; j < 4; j++)
        bevel(solid, 'stone', 0x967054, x + s * 1.124, 0.2, -7.89 + j * 0.34, 0.215, 0.329, 0.325);
    }
    const p = group(solid, x, 0, -8.02);
    arch(p, 0.98, 0x514050);
    const vortex = group(live, x, 1.19, -7.91);
    vortex.scale.y = 1.22;
    portals.push(vortex);
    cyl(p, 'stone', 0x251326, 0, 1.17, 0, 0.923, 0.13, 1, 24).rotation.x = PI / 2;
    for (let j = 0; j < 4; j++) {
      const a = ring(vortex, 'lit', color, 0, 0, 0.08, 0.89 - j * 0.183, 0.05, 24);
      a.scale.y *= 1 - j * 0.085;
      a.rotation.z = j;
    }
    glow(p, color, 0, 1.1, 0.31, 3.6);
    gem(p, 'lit', 0xffddad, 0, 1.25, 0.4, 0.27, 0.9, 0.24);
    for (const s of [-1, 1]) {
      cyl(p, 'stone', slate, 1.25 * s, 1.6, 0, 0.35, 2.85, 0, 5).rotation.z = s * 0.18;
      gem(p, 'lit', color, 1.27 * s, 1.84, 0.29, 0.23, 1.6, 0.28).rotation.z = s * 0.18;
      torch(x + 1.02 * s, 0.02, -6.84, false, 0);
    }
    gem(p, 'brass', brass, 0, 2.52, 0, 0.63, 0.83, 0.6);
    gem(p, 'lit', color, 0, 2.56, 0.25, 0.36, 0.52, 0.4);
    const l = new T.PointLight(color, 6, 4);
    l.position.set(x, 1, -6.9);
    scene.add(l);
  }
  (run?.spawns||[[4,0]]).forEach(([x],i)=>portal(x-4,i>0))
  // Tufts and wildflowers cluster along the lip instead of crossing the buildable grid.
  const blooms = random(812);
  if (!lava && !ice)
    for (let i = 0; i < 92; i++) {
      const x = (i % 2 ? 1 : -1) * (4.552 + blooms() * 0.52),
        z = blooms() * 13 - 6.5;
      if (nearPortal(x,z)||Math.abs(z - Math.sign(x) * 2) < 0.62) continue;
      const m = group(solid, x, 0.061, z);
      for (let j = -1; j <= 1; j++)
        gem(
          m,
          'grass',
          j === 0 ? 0xbac438 : 0x55a328,
          j * 0.073,
          0.133,
          0.01,
          0.102,
          blooms() * 0.24 + 0.194,
          0.092,
        ).rotation.z = -j * 0.45;
      if (i % 3 !== 0) rock(m, 'lit', i % 4 === 0 ? 0xff8574 : 0xffdf59, 0, 0.319, 0, 0.128, 0.094, 0.116);
    }
  const keep = group(solid, keepX, 0, 7.23);
  for (let i = 0; i < 3; i++)
    bevel(
      keep,
      'stone',
      i === 1 ? brass : bone,
      0,
      0.06 + i * 0.14,
      0,
      3.28 - 0.24 * i,
      0.17,
      1.81 - 0.18 * i,
    );
  for (const s of [-1, 1]) {
    const p = group(keep, 1.05 * s, 0.33, 0);
    cyl(p, 'brick', bone, 0, 0.48, 0, 0.37, 1.15, 0.92);
    for (const y of [0.2, 0.91, 1.1]) cyl(p, 'brass', brass, 0, y, 0, 0.414, 0.1);
    cyl(p, 'stone', 0x124864, 0, 1.53, 0, 0.54, 0.85, 0.05);
    cyl(p, 'brass', brass, 0, 1.98, 0, 0.123, 0.4, 0);
    box(p, 'stone', slate, 0, 0.62, 0.355, 0.135, 0.36, 0.055);
    box(p, 'grass', 0x0c988f, 0.21 * s, 2.02, 0, 0.37, 0.19, 0.05).rotation.z = -s * 0.19;
  }
  cyl(keep, 'brass', brass, 0, 0.56, 0, 0.76, 0.27, 0.81);
  ring(keep, 'brass', brass, 0, 1.24, 0, 0.71).rotation.x = -0.49;
  for (let i = 0; i < 12; i++) {
    const a = (i * PI) / 6;
    gem(keep, 'brass', brass, Math.cos(a) * 0.79, 1.24 + Math.sin(a) * 0.75, 0, 0.15, 0.36, 0.18).rotation.z =
      a - PI / 2;
  }
  gem(keep, 'brass', 0xff980c, 0, 1.26, 0, 0.93, 1.56, 0.89);
  gem(keep, 'lit', 0xffef94, 0, 1.44, 0.24, 0.51, 1.1, 0.53);
  glow(keep, 0xffad24, 0, 1.49, 0.48, 2.54);
  for (let i = 0; i < 148; i++) {
    const s = (lava ? 0.054 : 0.029) + rng() * 0.052;
    const m = gem(
      live,
      'lit',
      ice ? 0xffffff : lava ? 0xff9810 : 0xfff590,
      rng() * 26 - 13,
      0,
      rng() * 22 - 11,
      s,
      s * 1.52,
      s,
    );
    if (lava && i % 4 === 0) glow(m, 0xff4608, 0, 0, 0, 6);
    motes.push(m);
  }
  return (t) => {
    time.value = t;sheen.uniforms.seconds.value=t*(lava?.43:1)
    puffs.forEach(({m,y,size},i)=>{
      m.position.y=y+.19*Math.sin(.92*t+i)
      m.scale.set(size+.24*Math.sin(t+i),size*.8,1)
    })
    trees.forEach((m, i) => (m.rotation.z = 0.041 * Math.sin(t * 1.8 + i * 0.72)));
    flames.forEach((m, i) => {
      m.scale.y = 1 + 0.15 * Math.sin(t * 11 + i * 9) + 0.13 * Math.sin(t * 17 + i);
      const { l, power } = m.userData;
      if (l) l.intensity = power * m.scale.y;
    });
    falls.forEach(({m,length}, i) => {
      const f=(t*.8+i*.68)%1
      m.position.y=-.4-f*length*.61
      m.scale.x=.075*Math.sin(f*PI)
    });
    portals.forEach((m) => (m.rotation.z = t * 0.7));
    motes.forEach((m, i) => {
      m.position.y = (((i * 1.79 + t * (lava ? 1.7 : 0.33)) % 10) - 4) * (ice ? -1 : 1);
      m.rotation.z = t + i;
    });
  };
}
