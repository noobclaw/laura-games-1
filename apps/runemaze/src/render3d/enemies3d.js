import { PI, group, rock, gem, box, cyl, rod, bevel, ao, glow } from './textures3d.js';
export const bosses = {
  juggernaut: 'Furnace Juggernaut',
  titan: 'Glacial Titan',
  hydra: 'Hollow Hydra',
  colossus: 'Obsidian Colossus',
};
const gold = 0xffbb4c,
  bone = 0xffe5b0,
  red = 0xc01c29;
export function enemy(root, type, basalt=false) {
  const iron=basalt?0x927e94:0x493b4b, steel=basalt?0xd6ecff:0x758596;
  const boss = !!bosses[type],
    hound = type === 'sprinter',
    bug = type === 'swarm',
    shield = type === 'shield',
    mage = type === 'mender';
  const ice = type === 'titan',
    hydra = type === 'hydra',
    hot = type === 'colossus' || type === 'juggernaut',
    golem = type === 'splitter' || ice || hot;
  const skin = ice
    ? 0x70d6ff
    : hot
      ? 0x5c3340
      : golem
        ? 0x9957cc
        : hydra || mage
          ? 0x289b70
          : hound
            ? 0xaf1934
            : 0x9ec44f;
  const light = ice ? 0xb7ffff : hot ? 0xff590a : golem ? 0xf48aff : hydra || mage ? 0x63ff84 : 0xff9c16;
  const p = group(root),
    body = group(p),
    legs = [],
    arms = [],
    shards = [];
  p.scale.setScalar(boss ? 2.2 : bug ? 0.66 : shield ? 1.16 : 1.08);
  ao(p, 0, 0, 1.29, 1);
  const limb = (a, x, z, s) => {
    const leg = group(a, x, 0.351, z);
    legs.push([leg, s]);
    rock(leg, 'wood', 0x512f2c, 0, -0.112, 0, 0.19, 0.289, 0.179);
    bevel(leg, 'brass', iron, 0, -0.253, 0.044, 0.221, 0.187, 0.298);
  };
  function face(a, w, h, helmet) {
    a.rotation.x = -0.46;
    rock(a, 'stone', shield ? iron : skin, 0, 0, 0, w, h, w * 0.82);
    for (const s of [-1, 1]) {
      box(a, 'lit', light, 0.126 * s, 0.016, w * 0.418, 0.166, 0.079, 0.085).rotation.z = s * 0.19;
      if (!shield && !golem)
        gem(a, 'grass', skin, w * 0.49 * s, 0.045, 0, 0.34, 0.169, 0.16).rotation.z = s * 0.42;
      if (!shield) cyl(a, 'stone', bone, 0.117 * s, -0.078, w * 0.423, 0.044, 0.14, 0, 5);
    }
    if (helmet) {
      cyl(a, 'brass', iron, 0, h * 0.314, 0, w * 0.57, 0.272, 0.65);
      cyl(a, 'brass', shield ? gold : steel, 0, 0.098, 0, w * 0.61, 0.088);
      box(a, 'brass', steel, 0, 0.123, w * 0.436, 0.081, 0.301, 0.099);
      if (shield) {
        rock(a, 'grass', red, 0, 0.396, -0.096, 0.161, 0.4, 0.56);
        for (let j = -1; j <= 1; j++)
          box(a, 'brass', gold, j * 0.081, -0.101, w * 0.403, 0.036, 0.153, 0.078);
      } else
        for (const s of [-1, 1]) rod(a, 'stone', bone, [s * 0.232, 0.134, 0], [s * 0.444, 0.428, 0], 0.12, 0);
    }
  }
  if (hound || bug) {
    rock(body, 'brass', iron, 0, 0.373, 0, 0.532, 0.499, 0.861);
    for (const s of [-1, 1]) {
      if (hound) {
        limb(body, 0.15 * s, 0.27, s);
        limb(body, 0.15 * s, -0.27, -s);
      } else
        for (let j = -1; j <= 1; j++) {
          const a = group(body, 0.16 * s, 0.347, 0.204 * j);
          legs.push([a, s * (j === 0 ? -1 : 1)]);
          rod(a, 'brass', iron, [0, 0, 0], [0.24 * s, 0.086, 0], 0.068);
          rod(a, 'brass', iron, [0.24 * s, 0.086, 0], [0.36 * s, -0.32, 0.06], 0.076, 0.08);
        }
      gem(body, 'stone', bug ? 0x453350 : red, 0.119 * s, 0.527, -0.061, 0.3, 0.346, 0.857);
      gem(body, 'lit', bug ? 0xba34ec : 0xff330a, 0.19 * s, 0.594, 0.013, 0.074, 0.136, 0.484);
    }
    face(group(body, 0, 0.425, 0.416), 0.427, 0.374, false);
    if (hound) {
      rod(body, 'grass', red, [0, 0.43, -0.29], [0, 0.7, -0.97], 0.126, 0);
      rock(body, 'stone', iron, 0, 0.327, 0.689, 0.262, 0.2, 0.28);
    }
  } else {
    for (const s of [-1, 1]) limb(body, 0.161 * s, 0, s);
    if (hydra) {
      rock(body, 'grass', skin, 0, 0.518, 0, 0.86, 0.68, 0.87);
      for (let i = -1; i <= 1; i++) {
        const a = group(body, i * 0.123, 0.5, 0);
        shards.push(a);
        const h = i ? 0.55 : 0.816;
        rod(a, 'grass', skin, [0, 0, 0], [i * 0.329, h, 0.141], 0.165, 0.72);
        const head = group(a, i * 0.329, h, 0.166);
        head.rotation.y = i * 0.52;
        face(head, 0.404, 0.392, false);
        for (let j = 0; j < 3; j++)
          gem(head, 'brass', gold, 0.112 * (j - 1), 0.16, -0.046, 0.126, 0.314, 0.103);
      }
    } else {
      rock(
        body,
        golem ? 'stone' : 'brass',
        golem ? skin : iron,
        0,
        0.542,
        0,
        golem ? 0.734 : 0.559,
        0.632,
        0.372,
      );
      cyl(body, 'brass', gold, 0, 0.411, 0, 0.265, 0.088);
      if (!mage) face(group(body, 0, 0.882, 0.028), 0.538, 0.549, !golem || type === 'juggernaut');
      for (const s of [-1, 1]) {
        const a = group(body, 0.321 * s, 0.674, 0);
        arms.push(a);
        rock(a, 'brass', golem ? iron : steel, 0, -0.153, 0.046, 0.233, 0.422, 0.279);
        rock(a, 'brass', golem ? skin : iron, 0, -0.302, 0.135, 0.261, 0.238, 0.257);
        if (golem) {
          const shard = group(body, 0.43 * s, 0.803, 0);
          shards.push(shard);
          rock(shard, hot ? 'lava' : 'stone', skin, 0, 0, 0, 0.427, 0.398, 0.43);
          gem(shard, 'lit', light, 0, 0.047, 0.184, 0.114, 0.352, 0.088);
          for (let j = 0; j < 3; j++)
            gem(
              shard,
              'stone',
              hot ? iron : skin,
              s * j * 0.08,
              0.21,
              j * 0.09 - 0.08,
              0.212,
              0.54 - j * 0.064,
              0.181,
            ).rotation.z = -0.48 * s;
        } else rock(a, 'brass', shield ? gold : iron, 0, 0, 0, 0.334, 0.288, 0.38);
      }
      if (golem) {
        gem(body, 'lit', light, 0, 0.58, 0.205, 0.266, 0.378, 0.15);
        glow(body, light, 0, 0.581, 0.24, 0.72);
        for (let j = -2; j <= 2; j++) {
          const x = 0.103 * j;
          if (boss)
            gem(body, 'brass', hot ? gold : skin, x, 1.156, 0, 0.161, 0.606 - Math.abs(x), 0.224).rotation.z =
              -x * 2;
          gem(body, 'lit', light, x, 1.157, 0.068, 0.068, 0.55 - Math.abs(x), 0.073).rotation.z = -x * 2;
          if (hot) box(body, 'lit', light, x, 0.534, 0.182, 0.027, 0.341, 0.04).rotation.z = x * 2;
        }
      } else if (mage) {
        cyl(body, 'moss', 0x12694f, 0, 0.37, 0, 0.398, 0.62, 0.52);
        rock(body, 'moss', 0x15926b, 0, 0.94, 0, 0.716, 0.723, 0.607);
        rock(body, 'stone', iron, 0, 0.876, 0.21, 0.49, 0.516, 0.281);
        for (const s of [-1, 1]) gem(body, 'lit', light, 0.082 * s, 0.916, 0.348, 0.08, 0.105, 0.068);
        cyl(arms[1], 'wood', 0x844929, 0.132, 0, 0.203, 0.045, 1.32);
        for (const y of [0.462, 0.866]) cyl(arms[1], 'brass', gold, 0.132, y, 0.203, 0.187, 0.075);
        gem(arms[1], 'lit', light, 0.132, 0.667, 0.203, 0.255, 0.436, 0.266);
        glow(arms[1], light, 0.132, 0.67, 0.23, 0.86);
      } else if (shield) {
        for (let j = -2; j <= 2; j++) {
          const a = group(body, j * 0.165, 0.575, 0.559 - 0.032 * j * j);
          a.rotation.y = j * 0.272;
          bevel(a, 'brass', gold, 0, 0, 0, 0.218, 0.94 - Math.abs(j) * 0.084, 0.133);
          box(a, 'brass', 0x67213a, 0, 0, 0.077, 0.172, 0.803 - Math.abs(j) * 0.09, 0.048);
        }
        gem(body, 'brass', gold, 0, 0.6, 0.675, 0.33, 0.563, 0.129);
      } else {
        rod(arms[1], 'wood', 0x6c4525, [0, -0.31, 0.057], [0.19, 0.147, 0.469], 0.052);
        bevel(arms[1], 'brass', steel, 0.201, 0.092, 0.447, 0.103, 0.427, 0.369).rotation.x = 0.53;
        box(arms[1], 'brass', bone, 0.201, 0.014, 0.611, 0.112, 0.359, 0.044).rotation.x = 0.53;
      }
    }
  }
  return {
    p,
    boss,
    update(t, x, z, angle) {
      const phase = t * (boss ? 5 : hound ? 15 : 9),
        s = Math.sin(phase);
      p.position.set(x, 0, z);
      p.rotation.y = angle;
      body.position.y = 0.058 * Math.abs(s);
      body.rotation.z = 0.073 * s;
      body.rotation.x = hound ? 0.13 : -0.098;
      body.scale.y = 1 + 0.043 * Math.cos(phase * 2);
      for (const [m, d] of legs) m.rotation.x = 0.62 * s * d;
      arms.forEach((m, i) => (m.rotation.x = 0.339 * s * (i ? 1 : -1)));
      shards.forEach((m, i) => (m.position.y = (hydra ? 0.5 : 0.808) + 0.074 * Math.sin(i * 3 + t * 3)));
    },
  };
}
