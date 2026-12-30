import { T, PI, group, cyl, box, rod, gem, rock, ring, glow, batch, canvas } from './textures3d.js';
import { enemy, shades } from './enemies3d.js'
export const tints = {
  spark: 0xffca44,
  solar: 0xff5411,
  frost: 0x55faff,
  arc: 0xb583ff,
  prism: 0xff70d1,
  blight: 0x6eff44,
  blade: 0xffbc40,
  beacon: 0xffef42,
  railgun: 0xff40cc,
  caldera: 0xff4612,
  tempest: 0x977aff,
  cauldron: 0x72ff26,
};
const iron = 0x242238,
  gold = 0xffb944,
  brass = 0xcc7233,
  blue = 0x276075,
  steel = 0x8397ad;
export function tower(root, type, level = 2, branch) {
  const p = group(root),
    big = ['railgun', 'caldera', 'tempest', 'cauldron'].includes(type);
  const c = tints[type],
    spin = [],
    float = [];
  const metal = (a, col, y, r, h, t = 1) => cyl(a, 'brass', col, 0, y, 0, r, h, t);
  const jewel = (a, col, x, y, z, w, h, d) => gem(a, 'lit', col, x, y, z, w, h, d);
  const radial = (a, n, build) => {
    for (let i = 0; i < n; i++) {
      const m = group(a);
      m.rotation.y = (i * PI * 2) / n;
      build(m, i);
    }
  };
  p.scale.setScalar(type==='railgun'?1.26:big ? 1.55 : 1.08);
  cyl(p, 'brick', 0x938676, 0, 0.13, 0, 0.502, 0.26, 0.82);
  metal(p, iron, 0.257, 0.468, 0.19);
  metal(p, gold, 0.37, 0.51, 0.08, 0.9);
  radial(p, 8, (m, i) => {
    box(m, 'brass', i % 2 ? iron : brass, 0, 0.228, 0.428, 0.21, 0.22, 0.12);
    jewel(m, c, 0, 0.234, 0.501, 0.092, 0.136, 0.08);
  });
  const turn = group(p, 0, 0.403, 0);
  metal(turn, blue, 0.095, 0.382, 0.2, 0.87);
  for (let i = 0; i < level; i++) metal(turn, gold, 0.032 + i * 0.07, 0.399 - i * 0.013, 0.036);
  if (big) radial(turn, 16, (m) => box(m, 'brass', gold, 0, 0.04, 0.441, 0.099, 0.14, 0.114));
  const head = group(turn, 0, 0.16, 0);
  const muzzle = group(head, 0, 0.64, 0.39);
  function orbit(r, y, tilt, col = gold) {
    const a = group(head, 0, y, 0);
    spin.push(a);
    const hoop = ring(a, 'brass', col, 0, 0, 0, r, 0.043);
    hoop.rotation.x = tilt;
    for (const side of [-1, 1]) jewel(a, c, r * side, 0, 0, 0.127, 0.17, 0.143);
  }
  function core(y, w, h) {
    const m = group(head, 0, y, 0);
    float.push(m);
    gem(m, 'ice', c, 0, 0, 0, w, h, w);
    jewel(m, 0xffffef, 0, 0.04, 0, w * 0.5, h * 0.84, w * 0.5);
    glow(m, c, 0, 0, 0.13, w * 2.25);
  }
  if (type === 'spark') {
    box(head, 'wood', 0xad5431, 0, 0.24, 0, 0.264, 0.29, 1.19);
    for (const s of [-1, 1]) {
      rod(head, 'wood', 0xa65528, [0, 0.3, 0.32], [0.61 * s, 0.35, 0.06], 0.099, 0.77);
      rod(head, 'brass', gold, [0.61 * s, 0.35, 0.06], [0.69 * s, 0.38, -0.28], 0.092, 0.33);
      rod(head, 'brass', steel, [0.69 * s, 0.38, -0.28], [0, 0.423, -0.47], 0.015);
    }
    rod(head, 'brass', iron, [0, 0.44, -0.54], [0, 0.44, 0.64], 0.062);
    jewel(head, c, 0, 0.44, 0.7, 0.194, 0.17, 0.45);
    muzzle.position.set(0, 0.44, 0.88);
  } else if (type === 'railgun') {
    const gun = group(head, 0, 0.38, 0);
    gun.rotation.x = -0.074;
    box(gun, 'brass', iron, 0, 0, -0.24, 0.86, 0.57, 0.56);
    for (const s of [-1, 1]) {
      const x = s * 0.244;
      box(gun, 'brass', blue, x, 0.02, 0.42, 0.289, 0.365, 1.62);
      box(gun, 'brass', gold, x, 0.217, 0.42, 0.268, 0.075, 1.69);
      box(gun, 'brass', iron, x, 0.26, 0.402, 0.141, 0.05, 1.41);
      box(gun, 'lit', c, x, 0.291, 0.402, 0.055, 0.029, 1.27);
      for (const z of [-0.27, 0.07, 0.98, 1.22]) {
        box(gun, 'brass', gold, x, 0, z, 0.342, 0.469, 0.088);
        box(gun, 'brass', iron, x, 0, z - 0.069, 0.32, 0.437, 0.063);
      }
      cyl(gun, 'brass', gold, 0.444 * s, 0, -0.22, 0.246, 0.174).rotation.z = PI / 2;
      gem(gun, 'brass', gold, 0.354 * s, 0.24, -0.36, 0.25, 0.43, 0.44).rotation.x = -0.67;
    }
    rod(gun, 'lit', 0xffdcff, [0, 0.12, -0.24], [0, 0.12, 1.36], 0.059);
    jewel(gun, c, 0, 0.32, -0.38, 0.405, 0.507, 0.425);
    glow(gun, c, 0, 0.15, 1.26, 0.87);
    muzzle.position.set(0, 0.589, 1.36);
  } else if (type === 'solar') {
    metal(head, brass, 0.21, 0.26, 0.52, 1.54);
    metal(head, iron, 0.43, 0.426, 0.115);
    for (const s of [-1, 1]) {
      rod(head, 'brass', gold, [0.23 * s, 0.45, 0.07], [s * 0.476, 0.94, -0.416], 0.164, 0);
      box(head, 'brass', brass, s * 0.24, 0.59, 0.1, 0.227, 0.332, 0.66).rotation.x = 0.23;
      jewel(head, 0xffec42, s * 0.302, 0.731, 0.323, 0.146, 0.135, 0.19);
      rod(head, 'brass', gold, [0.183 * s, 0.355, 0.474], [0.18 * s, 0.565, 0.557], 0.078, 0);
    }
    box(head, 'brass', gold, 0, 0.32, 0.324, 0.555, 0.128, 0.568);
    for (let i = 0; i < 7; i++)
      jewel(
        head,
        i % 2 ? 0xffbd15 : 0xff4007,
        0.18 * Math.sin(i * 4),
        0.73,
        0.19 * Math.cos(i * 4),
        0.26,
        0.65 + i * 0.073,
        0.262,
      ).rotation.z = 0.32 * Math.sin(i);
    glow(head, c, 0, 0.78, 0.29, 1.44);
    muzzle.position.set(0, 0.63, 0.59);
  } else if (type === 'blight' || type === 'cauldron' || type === 'caldera') {
    const hot = type === 'caldera',
      pot = group(head, 0, 0.085, 0);
    pot.rotation.x = hot ? 0.53 : 0.16;
    metal(pot, iron, 0.294, 0.307, 0.56, 1.69);
    for (const h of [0.17, 0.39, 0.576]) metal(pot, hot ? brass : gold, h, 0.373 + h * 0.32, 0.077);
    radial(pot, 8, (m) => {
      box(m, 'brass', hot ? iron : blue, 0, 0.293, 0.408, 0.125, 0.574, 0.119).rotation.x = 0.311;
      jewel(m, c, 0, 0.32, 0.475, 0.067, 0.33, 0.107).rotation.x = 0.311;
      if (big) cyl(m, 'brass', gold, 0, 0.646, 0.465, 0.081, 0.314, 0);
    });
    metal(pot, iron, 0.617, 0.487, 0.063);
    cyl(pot, 'lit', c, 0, 0.654, 0, 0.384, 0.029);
    for (let i = 0; i < 7; i++) {
      const m = rock(
        pot,
        'lit',
        i % 2 ? c : hot ? 0xffda34 : 0xcfff52,
        0.23 * Math.sin(i * 4),
        0.685 + (i % 3) * 0.074,
        0.23 * Math.cos(i * 4),
        0.185,
      );
      float.push(m);
    }
    glow(pot, c, 0, 0.8, 0, 1.32);
    muzzle.position.set(0, 0.887, 0.25);
  } else if (type === 'blade') {
    const rotor = group(head, 0, 0.594, 0);
    spin.push(rotor);
    metal(head, brass, 0.291, 0.186, 0.64);
    radial(rotor, 5, (m) => {
      gem(m, 'brass', steel, 0.32, 0, 0, 0.74, 0.136, 0.279).rotation.y = 0.34;
      gem(m, 'brass', gold, 0.49, 0.016, -0.16, 0.25, 0.155, 0.51).rotation.y = -0.456;
    });
    jewel(head, c, 0, 0.725, 0, 0.345, 0.35, 0.345);
  } else {
    const coil = type === 'arc' || type === 'tempest',
      ice = type === 'frost',
      sun = type === 'beacon';
    metal(head, iron, 0.291, 0.284, 0.62, 0.53);
    if (coil)
      for (let j = 0; j < 6; j++)
        metal(head, j % 2 ? brass : gold, 0.13 + j * 0.091, 0.324 - 0.019 * j, 0.061);
    if (ice || sun || big)
      radial(head, 4, (m) => {
        rod(m, 'brass', iron, [0.19, 0.065, 0], [0.415, 0.51, 0], 0.129, 0.81);
        rod(m, 'brass', sun ? gold : blue, [0.415, 0.51, 0], [0.307, 0.986, 0], 0.102, 0);
        jewel(m, c, 0.42, 0.52, 0, 0.119, 0.3, 0.116);
      });
    if (!ice) {
      if(branch){
        metal(head,gold,.587,.366,.062)
        radial(head,4,m=>jewel(m,c,.305,.691,0,.088,.26,.126))
      }else{
        orbit(0.476, 0.837, 1.03);
        orbit(0.401, 0.875, -0.53, sun ? gold : brass);
        if(type==='prism')orbit(.448,.849,.08)
      }
    }
    if (sun) cyl(head, 'brass', gold, 0, 0.81, 0, 0.249, 1.171, 0.22, 4);
    core(0.936, ice ? 0.508 : 0.42, ice || big ? 1.21 : 0.684);
    muzzle.position.set(0, 1.024, 0.04);
  }
  if(branch==='A'){
    metal(turn,gold,.21,.455,.13)
    radial(turn,8,(m,i)=>{
      box(m,'brass',i%2?gold:brass,0,.318,.393,.169,.2,.121)
      jewel(m,c,0,.33,.459,.081,.124,.056)
    })
    gem(turn,'brass',gold,0,.29,.443,.31,.42,.15)
    jewel(turn,c,0,.3,.505,.18,.26,.072)
  }
  if(branch==='B'){
    metal(turn,iron,.215,.432,.17)
    cyl(turn,'lit',c,0,.22,0,.443,.052)
    for(const side of [-1,1]){
      const fin=group(turn,side*.368,.21,-.14)
      fin.rotation.x=-.19
      box(fin,'brass',blue,0,.25,0,.17,.61,.217)
      box(fin,'brass',gold,0,.47,0,.19,.075,.239)
      jewel(fin,c,0,.672,0,.192,.42,.196)
      jewel(fin,c,0,.25,.114,.077,.31,.057)
    }
  }
  const rest = float.map((m) => m.position.y);
  return {
    p,
    muzzle,
    update(t, angle, kick = 0) {
      turn.rotation.y = angle;
      head.position.z = -0.151 * kick;
      head.rotation.x = -0.122 * kick;
      spin.forEach((m, i) => (m.rotation.y = t * (i % 2 ? -1.9 : 1.44)));
      float.forEach((m, i) => {
        m.position.y = rest[i] + 0.079 * Math.sin(t * 3 + i);
        m.rotation.y = t;
      });
    },
  };
}
// One offscreen multisampled atlas, read back once for all card portraits.
export function thumbnails(renderer) {
  const ids=[...Object.keys(tints),...Object.keys(shades)]
  const size = 128,
    cols = 4,
    rows = Math.ceil(ids.length/cols),
    w = cols * size,
    h = rows * size,
    atlas = canvas(w, h);
  const target = new T.WebGLRenderTarget(w, h, { samples: 4 });
  target.texture.colorSpace = T.SRGBColorSpace;
  const scene = new T.Scene(),
    cam = new T.OrthographicCamera(-1, 1, 1, -1, 0.05, 24);
  const sun = new T.DirectionalLight(0xffdda0, 3.4),
    rim = new T.DirectionalLight(0x8ddfff, 2.6);
  sun.position.set(-4, 7, 3);
  rim.position.set(5, 4, -4);
  scene.add(new T.HemisphereLight(0xfff3cf, 0xd5c1ec, 1.9), sun, rim);
  renderer.setRenderTarget(target);
  renderer.setClearAlpha(0);
  const result = {};
  ids.forEach((id, i) => {
    const root = new T.Group(),
      model = tints[id]?tower(root,id,3):enemy(root,id);
    if(tints[id])model.update(.35,-.77)
    else model.update(.35,0,0,-.42)
    const k = model.p.scale.x,
      y = (tints[id]?.93:id==='wisp'?1.6:id==='banner'?1:id==='swarm'?.385:.73)*k;
    cam.position.set(0, y + 3, 7);
    cam.lookAt(0, y, 0);
    cam.zoom = 1 / ((id === 'railgun'||id==='banner' ? 1.175 : tints[id]?1.035:id==='swarm'?.685:.92) * k);
    cam.updateProjectionMatrix();
    if(id==='swarm')root.traverse(m=>{
      if(m.isMesh&&m.material.name)m.userData.tint.multiplyScalar(1.95)
    })
    const b = batch(scene, root);
    b.sync(cam);
    target.viewport.set((i % cols) * size, Math.floor(i / cols) * size, size, size);
    target.scissor.copy(target.viewport);
    target.scissorTest = true;
    renderer.setRenderTarget(target);
    renderer.render(scene, cam);
    b.dispose();
  });
  const pixels = new Uint8Array(w * h * 4);
  renderer.readRenderTargetPixels(target, 0, 0, w, h, pixels);
  renderer.setRenderTarget(null);
  target.dispose();
  atlas.putImageData(new ImageData(new Uint8ClampedArray(pixels.buffer), w, h), 0, 0);
  const ctx = canvas(size)
  ids.forEach((id, i) => {
    ctx.resetTransform()
    ctx.clearRect(0,0,size,size)
    ctx.translate(0, size);
    ctx.scale(1, -1);
    ctx.drawImage(atlas.canvas, (i % cols) * size, Math.floor(i / cols) * size, size, size, 0, 0, size, size);
    result[id] = ctx.canvas.toDataURL();
  });
  return result;
}
