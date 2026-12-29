import { T, PI, group, box, cyl, gem, bevel, ao, glow, ring, rock } from './textures3d.js';
const dirs = [
  [0, 1],
  [1, 0],
  [0, -1],
  [-1, 0],
];
export const key = ([x, z]) => x + ',' + z;
export function pads(blocks) {
  const has = new Set(blocks.map(key)),
    found = [];
  for (const [x, z] of blocks) {
    if (
      [
        [x + 1, z],
        [x, z + 1],
        [x + 1, z + 1],
      ].every((p) => has.has(key(p)))
    )
      found.push([x + 0.5, z + 0.5]);
  }
  return found;
}
export const runes = {
  fire: 0xff3216,
  frost: 0x19caff,
  venom: 0x12f69c,
  storm: 0xb34aff,
  arcane: 0xff69cc,
  gold: 0xffc22e,
};
const gold = 0xffbc45,
  dark = 0x272337,
  face = 0xdac39b;
export function emblem(p, type) {
  const c = runes[type];
  cyl(p, 'brass', gold, 0, 0.768, 0, 0.313, 0.073);
  cyl(p, 'stone', dark, 0, 0.813, 0, 0.265, 0.04);
  if (type === 'gold') {
    cyl(p, 'brass', gold, 0, 0.85, 0, 0.185, 0.068, 1, 12);
    box(p, 'lit', 0xffffa5, 0, 0.9, 0, 0.147, 0.032, 0.147).rotation.y = PI / 4;
  } else {
    const n = type === 'arcane' ? 4 : type === 'storm' ? 2 : 3;
    for (let i = 0; i < n; i++) {
      const a = group(p);
      a.rotation.y = (i * PI * 2) / n;
      gem(a, 'lit', c, 0.104, 0.934, 0, 0.134, 0.31, 0.147).rotation.z = -0.41;
    }
    gem(p, 'brass', c, 0, 0.94, 0, 0.284, 0.44, 0.27);
    gem(p, 'lit', 0xfffddb, 0, 1.09, 0, 0.088, 0.205, 0.09);
  }
  glow(p, c, 0, 1, 0, 0.81);
}
function wall(root, x, z, adj, type, ghost, theme) {
  const face = [0xdac39b,0xa5cadd,0xb5dea0,0xffb18c,0xb89ded,0xf4d67a,0xecafb9,0x77dbc0][theme];
  const p = group(root, x, 0, z);
  const stone = ghost || 'stone',
    brick = ghost || 'brick';
  if (!ghost) ao(p, 0, 0, 1.65);
  bevel(p, stone, 0x847662, 0, 0.103, 0, 0.989, 0.2, 0.989);
  bevel(p, brick, 0xab967f, 0, 0.39, 0, 0.857, 0.46, 0.857);
  bevel(p, stone, face, 0, 0.678, 0, 0.966, 0.16, 0.966);
  for (let i = 0; i < 4; i++) {
    const a = group(p);
    a.rotation.y = (i * PI) / 2;
    if (!ghost && adj[i] && !adj[(i + 1) % 4]) {
      box(a, 'stone', 0xab9070, 0.362, 0.801, 0.42, 0.21, 0.11, 0.458);
    }
    if (adj[i]) {
      box(a, brick, 0xab967f, 0, 0.409, 0.437, 0.845, 0.443, 0.222);
      box(a, stone, face, 0, 0.689, 0.445, 0.95, 0.141, 0.181);
    } else {
      bevel(a, stone, 0xcebb9b, 0, 0.8, 0.366, 0.806, 0.087, 0.201);
      if (!ghost) rock(a, 'moss', 0x687539, -0.169, 0.597, 0.445, 0.34, 0.11, 0.12);
    }
    if (!adj[i] || !adj[(i + 1) % 4]) {
      const corner = !adj[i] && !adj[(i + 1) % 4];
      bevel(
        a,
        stone,
        corner ? 0xffe6b4 : face,
        0.331,
        corner ? 0.913 : 0.879,
        0.331,
        corner ? 0.299 : 0.232,
        corner ? 0.33 : 0.249,
        corner ? 0.299 : 0.232,
      );
    }
  }
  if (type && !ghost) emblem(p, type);
  if (ghost) {
    const color = ghost === ghosts[0] ? 0x62ffba : 0xffa52d;
    for (let j = 0; j < 4; j++) {
      const m = group(p);
      m.rotation.y = (j * PI) / 2;
      box(m, 'lit', color, 0, 0.957, 0.445, 0.91, 0.04, 0.042);
      box(m, 'lit', color, 0.445, 0.516, 0.445, 0.04, 0.907, 0.04);
    }
  }
}
const ghosts = [0x00ff92, 0xff941f, 0xffcf38].map(
  (color) =>
    new T.MeshStandardMaterial({
      color,
      emissive: color,
      emissiveIntensity: 0.52,
      transparent: true,
      opacity: 0.39,
      depthWrite: false,
    }),
);
export function masonry(root, blocks, preview = [], valid = true, occupied = [], marks=null, theme=0) {
  const used = new Set(occupied.map(key)),
    all = valid ? [...blocks, ...preview] : blocks;
  const has = new Set(all.map(key)),
    newCells = new Set(preview.map(key)),
    pulse = [];
  const old = pads(blocks);
  const padList = pads(all);
  const upgrades = padList.filter((p) => !old.some((t) => key(t) === key(p)));
  [...blocks, ...preview].forEach(([x, z], i) => {
    const id = key([x, z]),
      isGhost = newCells.has(id) && i >= blocks.length;
    const kind = marks ? (!used.has(id) && marks[id]) : i % 3 === 0 && !used.has(id) ? Object.keys(runes)[Math.floor(i / 3) % 6] : null;
    wall(
      root,
      x,
      z,
      dirs.map(([a, b]) => has.has(key([x + a, z + b]))),
      kind,
      isGhost ? ghosts[valid ? 0 : 1] : null,theme,
    );
  });
  for (const [x, z] of padList) {
    if(occupied.some(([u,v])=>Math.abs(x-u)<=.5&&Math.abs(z-v)<=.5)&&!used.has(key([x,z])))continue;
    const previewPad = upgrades.some((p) => key(p) === key([x, z]));
    const p = group(root, x, previewPad ? 1.07 : 0.89, z);
    if (!previewPad) {
      cyl(p, 'stone', dark, 0, 0.11, 0, 1.09, 0.39, 0.92);
      for (const y of [-0.02, 0.258]) cyl(p, 'brass', gold, 0, y, 0, 1.092, 0.094);
      cyl(p, 'stone', 0x383044, 0, 0.335, 0, 0.962, 0.112);
    } else {
      cyl(p, ghosts[2], 0xffc23c, 0, 0.08, 0, 1.08, 0.124);
      glow(p, 0xff9519, 0, 0.2, 0, 1.2);
      for (let i = 0; i < 4; i++) {
        const a = group(p);
        a.rotation.y = (i * PI) / 2;
        box(a, 'lit', 0xffe655, 0, 0.299, 0.942, 1.96, 0.097, 0.104);
        gem(a, 'lit', 0xffea55, 0.942, 0.291, 0.942, 0.22, 0.492, 0.22);
        gem(a, 'lit', 0xffda31, 0, 0.319, 0.49, 0.28, 0.073, 0.647);
      }
      pulse.push(p);
    }
    for (let j = 0; j < 8; j++) {
      const a = group(p);
      a.rotation.y = ((j + 0.5) * PI) / 4;
      box(a, 'lit', 0xffcf3a, 0, previewPad ? 0.18 : 0.398, 0.89, 0.69, 0.039, 0.051);
      gem(a, 'brass', gold, 0, 0.289, 1, 0.24, 0.46, 0.25);
      gem(a, 'lit', 0xffef8a, 0, 0.34, 1.077, 0.12, 0.28, 0.18);
    }
    for (let j = 0; j < 14; j++) {
      const a = j * 2.4;
      pulse.push(gem(p, 'lit', 0xffde58, Math.cos(a), 0.5, Math.sin(a), 0.046, 0.115, 0.046));
    }
  }
  return {
    upgrades,
    update(t) {
      ghosts[0].opacity=.38+.12*Math.sin(t*5);
      pulse.forEach((m, i) => {
        if (m.isGroup) m.scale.setScalar(1 + 0.055 * Math.sin(t * 4));
        else m.position.y = 0.31 + ((t * 0.64 + i * 0.29) % 1.15);
      });
    },
  };
}
