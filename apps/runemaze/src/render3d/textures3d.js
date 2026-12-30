import * as T from '../vendor/three.module.min.js';
export { T };
export const PI = Math.PI,
  V = (...v) => new T.Vector3(...v);
export function random(seed = 721) {
  return () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
}
export function canvas(w, h = w) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c.getContext('2d',{willReadFrequently:true});
}
const maps = new Map(),
  materials = new Map(),
  geometry = new Map();
export function bake(kind) {
  if (maps.has(kind)) return maps.get(kind);
  const size = 128,
    rng = random(493),
    c = canvas(size),
    h = canvas(size),
    r = canvas(size);
  const grass = ['grass', 'moss', 'snow'].includes(kind),
    metal = kind === 'brass';
  const wood = kind === 'wood',
    stone = kind === 'stone' || kind === 'brick';
  for (const surface of [c, h, r]) {
    const albedo = surface === c,
      height = surface === h;
    const fill = (g, x, y, w, d) => {
      surface.fillStyle = 'rgb(' + [g, g, g].join(',') + ')';
      surface.fillRect(x, y, w, d);
    };
    fill(albedo ? 221 : height ? 118 : metal ? 112 : 231, 0, 0, size, size);
    for (let i = 0; i < 110; i++) {
      const x = rng() * size,
        y = rng() * size,
        s = rng() * 18 + 4;
      fill(
        albedo ? 199 + 50 * rng() : height ? 90 + rng() * 48 : metal ? 100 + rng() * 44 : 200 + rng() * 45,
        x,
        y,
        wood || metal ? 70 : s,
        wood || metal ? 2 : s * 0.6,
      );
    }
    if (kind === 'brick' || wood) {
      for (let y = 0; y < size; y += 32) {
        fill(albedo ? 90 : height ? 0 : 248, 0, y, size, 2.5);
        fill(albedo ? 255 : height ? 215 : 196, 0, y + 3, size, 1.6);
        if (!wood)
          for (let x = y % 64 ? 32 : 0; x < size; x += 64) {
            fill(albedo ? 106 : height ? 0 : 245, x, y, 2, 32);
            fill(albedo ? 248 : height ? 186 : 201, x + 2, y + 3, 1, 29);
          }
      }
    }
    for (let i = 0; i < 2200; i++) {
      const x = rng() * size,
        y = rng() * size,
        t = rng();
      surface.globalAlpha = 0.18 + 0.45 * rng();
      fill(
        albedo ? 125 + 145 * t : height ? 33 + 180 * t : metal ? 68 + 88 * t : 180 + 75 * t,
        x,
        y,
        wood || metal ? 3 + 15 * rng() : 1 + 2 * rng(),
        grass ? t * 6 : 1.25,
      );
    }
    surface.globalAlpha = 1;
  }
  if (stone || kind === 'lava') {
    for (let i = 0; i < (stone ? 4 : 22); i++) {
      let x = rng() * size,
        y = rng() * size,
        a = rng() * PI * 2;
      const crack = new Path2D();
      crack.moveTo(x, y);
      for (let j = 0; j < 6; j++) {
        a += rng() * 1.9 - 0.95;
        x += Math.sin(a) * 8;
        y += Math.cos(a) * 8;
        crack.lineTo(x, y);
      }
      for (const ctx of [c, h]) {
        ctx.strokeStyle = ctx === h ? 'black' : stone ? '#777' : '#ff5507';
        ctx.lineWidth = stone ? 0.8 : 3;
        ctx.stroke(crack);
        if (!stone && ctx === c) {
          ctx.lineWidth = 1;
          ctx.strokeStyle = '#ffed92';
          ctx.stroke(crack);
        }
      }
    }
  }
  const textures = [c, h, r].map((ctx, i) => {
    const m = new T.CanvasTexture(ctx.canvas);
    m.wrapS = m.wrapT = T.RepeatWrapping;
    if (!i) m.colorSpace = T.SRGBColorSpace;
    m.anisotropy = 4;
    return m;
  });
  const result = { map: textures[0], bumpMap: textures[1], roughnessMap: textures[2] };
  maps.set(kind, result);
  return result;
}
let lowPower=false
export function setLowPower(value){lowPower=value}
// Software WebGL uses vertex lighting on the same articulated, textured geometry.
function simpleMaterial(kind){
  const m=new T.MeshBasicMaterial({map:bake(kind).map,transparent:kind==='ice',opacity:kind==='ice'?.83:1})
  m.onBeforeCompile=shader=>{
    shader.vertexShader=shader.vertexShader.replace('#include <color_vertex>',`
      #include <color_vertex>
      vec3 n=normalize(mat3(instanceMatrix)*normal);
      float light=max(dot(n,normalize(vec3(-.7,1.,-.38))),0.);
      float rim=max(dot(n,normalize(vec3(.8,.5,.65))),0.);
      vColor.xyz*=vec3(.37,.41,.52)+vec3(1.12,.94,.66)*light+vec3(.45,.58,.78)*rim;
    `)
  }
  return m
}
export function mat(kind) {
  if (kind.isMaterial) return kind;
  if (!materials.has(kind)) {
    const metal = kind === 'brass',
      ice = kind === 'ice';
    const m =
      kind === 'lit'
        ? new T.MeshBasicMaterial()
        : lowPower ? simpleMaterial(kind) : new T.MeshStandardMaterial({
            ...bake(kind),
            metalness: metal ? 0.52 : 0.035,
            roughness: metal ? 0.73 : 0.94,
            bumpScale: metal ? 0.016 : kind === 'brick' ? 0.07 : 0.035,
            flatShading: true,
            transparent: ice,
            opacity: ice ? 0.83 : 1,
          });
    m.name = kind;
    materials.set(kind, m);
  }
  return materials.get(kind);
}
export function group(parent, x = 0, y = 0, z = 0) {
  const g = new T.Group();
  parent.add(g);
  g.position.set(x, y, z);
  return g;
}
function geo(id, make) {
  if (!geometry.has(id)) geometry.set(id, make());
  return geometry.get(id);
}
// Local Y runs up. Models look down +Z, with their pivot at the feet.
export function part(p, g, k, color, x, y, z, w, h, d) {
  const m = new T.Mesh(g, mat(k));
  m.position.set(x, y, z);
  m.scale.set(w, h, d);
  m.userData.tint = new T.Color(color);
  p.add(m);
  return m;
}
export const box = (p, k, c, x, y, z, w, h, d) =>
  part(
    p,
    geo('box', () => new T.BoxGeometry()),
    k,
    c,
    x,
    y,
    z,
    w,
    h,
    d,
  );
export const gem = (p, k, c, x, y, z, w, h = w, d = w) =>
  part(
    p,
    geo('gem', () => new T.OctahedronGeometry(0.5)),
    k,
    c,
    x,
    y,
    z,
    w,
    h,
    d,
  );
export const rock = (p, k, c, x, y, z, w, h = w, d = w) =>
  part(
    p,
    geo('rock', () => new T.DodecahedronGeometry(0.56)),
    k,
    c,
    x,
    y,
    z,
    w,
    h,
    d,
  );
export function cyl(p, k, c, x, y, z, r, h, top = 1, n = 8) {
  return part(
    p,
    geo('c' + n + ':' + top, () => new T.CylinderGeometry(top, 1, 1, n)),
    k,
    c,
    x,
    y,
    z,
    r,
    h,
    r,
  );
}
export function ring(p, k, c, x, y, z, r, t = 0.035, n = 16) {
  const a = part(
    p,
    geo('r' + n, () => new T.TorusGeometry(1, 0.09, 5, n)),
    k,
    c,
    x,
    y,
    z,
    r,
    r,
    t / 0.09,
  );
  return a;
}
export function rod(p, k, c, a, b, r, t = 1, n = 6) {
  const v = V(...b).sub(V(...a)),
    m = cyl(
      p,
      k,
      c,
      ...v
        .clone()
        .multiplyScalar(0.5)
        .add(V(...a))
        .toArray(),
      r,
      v.length(),
      t,
      n,
    );
  m.quaternion.setFromUnitVectors(V(0, 1, 0), v.normalize());
  return m;
}
export function bevel(p, k, c, x, y, z, w, h, d, cut = 0.1) {
  const g = geo('b' + cut, () => {
    const path = new T.Shape(),
      a = 0.5,
      b = 0.5 - cut;
    [
      [-b, -a],
      [b, -a],
      [a, -b],
      [a, b],
      [b, a],
      [-b, a],
      [-a, b],
      [-a, -b],
    ].forEach(([x, y], i) => (i ? path.lineTo(x, y) : path.moveTo(x, y)));
    path.closePath();
    const shape = new T.ExtrudeGeometry(path, {
      depth: 0.84,
      bevelSegments: 1,
      bevelThickness: 0.08,
      bevelSize: 0.035,
      curveSegments: 1,
    });
    shape.center();
    shape.rotateX(-PI / 2);
    const uv = shape.attributes.uv;
    for (let i = 0; i < uv.count; i++) if (i >= 36) uv.setY(i, uv.getY(i) * 0.65);
    return shape;
  });
  return part(p, g, k, c, x, y, z, w / 1.07, h, d / 1.07);
}
export function softMap(shadow) {
  const ctx = canvas(96),
    g = ctx.createRadialGradient(48, 48, 0, 48, 48, 48);
  for (const [v, a] of shadow
    ? [
        [0, 0.84],
        [0.55, 0.6],
        [1, 0],
      ]
    : [
        [0, 1],
        [0.14, 0.68],
        [0.4, 0.24],
        [1, 0],
      ])
    g.addColorStop(v, 'rgba(255,255,255,' + a + ')');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 96, 96);
  return new T.CanvasTexture(ctx.canvas);
}
const halo = new T.MeshBasicMaterial({
  map: softMap(false),
  transparent: true,
  depthWrite: false,
  blending: T.AdditiveBlending,
});
const shade = new T.MeshBasicMaterial({
  map: softMap(true),
  transparent: true,
  depthWrite: false,
  opacity: 0.74,
});
export function plane(p, k, c, x, y, z, w, d = w) {
  const m = part(
    p,
    geo('p', () => new T.PlaneGeometry()),
    k,
    c,
    x,
    y,
    z,
    w,
    d,
    1,
  );
  m.rotation.x = -PI / 2;
  return m;
}
export const ao = (p, x, z, w, d = w, y = 0.012) => plane(p, shade, 0x172125, x, y, z, w, d);
export function glow(p, c, x, y, z, w) {
  const m = plane(p, halo, c, x, y, z, w);
  m.userData.face = true;
  return m;
}
// Keep articulation on the CPU hierarchy. Submit a single instance buffer per geometry/material.
export function batch(scene, root) {
  const sets = new Map(),
    out = group(scene),
    rot = new T.Quaternion(),
    pos = V(),
    size = V(),
    matrix = new T.Matrix4();
  root.traverse((m) => {
    if (!m.isMesh) return;
    const key = m.geometry.id + '/' + m.material.id;
    if (!sets.has(key)) sets.set(key, []);
    sets.get(key).push(m);
  });
  const batches = [];
  for (const list of sets.values()) {
    const { geometry, material } = list[0],
      mesh = new T.InstancedMesh(geometry, material, list.length);
    mesh.frustumCulled = false;
    mesh.receiveShadow = !material.isMeshBasicMaterial;
    mesh.castShadow = mesh.receiveShadow;
    mesh.renderOrder = material === halo ? 5 : material === shade ? -1 : 0;
    list.forEach((m, i) => mesh.setColorAt(i, m.userData.tint));
    out.add(mesh);
    batches.push([mesh, list]);
  }
  function sync(camera) {
    root.updateMatrixWorld(true);
    for (const [mesh, list] of batches) {
      let count = 0;
      for (const m of list) {
        if (!m.visible) continue;
        if (m.userData.face) {
          m.matrixWorld.decompose(pos, rot, size);
          matrix.compose(pos, camera.quaternion, size);
          mesh.setMatrixAt(count, matrix);
        } else mesh.setMatrixAt(count, m.matrixWorld);
        if (mesh.userData[count] !== m.id) {
          mesh.setColorAt(count, m.userData.tint);
          mesh.instanceColor.needsUpdate = true;
          mesh.userData[count] = m.id;
        }
        count++;
      }
      mesh.count = count;
      mesh.instanceMatrix.needsUpdate = true;
    }
  }
  return {
    sync,
    dispose() {
      scene.remove(out);
      out.children.forEach((m) => m.dispose());
    },
  };
}

// Retain instance buffers across waves. Re-index only when the hierarchy changes.
export function liveBatch(scene, root) {
  const cache = new Map(), rot = new T.Quaternion(), pos=V(), size=V(), matrix=new T.Matrix4()
  let dirty=true
  function index(){
    for(const entry of cache.values())entry.parts.length=0
    root.traverse(m=>{
      if(!m.isMesh)return
      const id=m.geometry.id+'/'+m.material.id
      if(!cache.has(id))cache.set(id,{parts:[]})
      cache.get(id).parts.push(m)
    })
    for(const entry of cache.values()){
      const {parts,mesh}=entry
      if(!parts.length){mesh.visible=false;continue}
      if(!mesh||mesh.instanceMatrix.count<parts.length){
        if(mesh){scene.remove(mesh);mesh.dispose()}
        const {geometry,material}=parts[0]
        const next=entry.mesh=new T.InstancedMesh(geometry,material,2**Math.ceil(Math.log2(parts.length)))
        next.setColorAt(0,parts[0].userData.tint)
        next.instanceMatrix.setUsage(T.DynamicDrawUsage)
        next.frustumCulled=false
        next.castShadow=next.receiveShadow=!material.isMeshBasicMaterial
        next.renderOrder=material===halo?5:material===shade?-1:0
        scene.add(next)
      }
      entry.mesh.visible=true
    }
    dirty=false
  }
  return {
    invalidate(){dirty=true},
    sync(camera){
      if(dirty)index()
      root.updateMatrixWorld(true)
      for(const {mesh,parts} of cache.values()){
        if(!parts.length)continue
        let n=0
        for(const m of parts){
          if(!m.visible)continue
          if(m.userData.face){
            m.matrixWorld.decompose(pos,rot,size)
            matrix.compose(pos,camera.quaternion,size)
            mesh.setMatrixAt(n,matrix)
          }else mesh.setMatrixAt(n,m.matrixWorld)
          mesh.setColorAt(n++,m.userData.tint)
        }
        mesh.count=n
        mesh.instanceMatrix.needsUpdate=mesh.instanceColor.needsUpdate=true
      }
    },
    dispose(){for(const {mesh} of cache.values()){scene.remove(mesh);mesh.dispose()}cache.clear()}
  }
}
