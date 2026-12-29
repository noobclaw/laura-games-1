import { T, PI, V, group, box, cyl, rod, rock, gem, ring, plane, glow, random } from './textures3d.js';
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
export function attack(root, type) {
  const p = group(root),
    rng = random(12),
    steps = [];
  const laser = type === 'railgun',
    zap = type === 'arc' || type === 'tempest',
    acid = type === 'blight' || type === 'cauldron';
  const tint = laser ? 0xff1697 : zap ? 0xb577ff : acid ? 0x89ff19 : type === 'frost' ? 0x40ecff : 0xff660a;
  const strand = (k, c) => cyl(p, k, c, 0, 0, 0, 1, 1, 1, 5);
  if (laser) {
    const rays = [strand(beam, tint), strand('lit', 0xff36bf), strand('lit', 0xfff4db)];
    const burst = glow(p, 0xff68c9, 0, 0, 0, 1.6),
      shock = ring(p, 'lit', 0xffad4a, 0, 0, 0, 0.48);
    const halos = Array.from({ length: 18 }, () => glow(p, 0xac155f, 0, 0, 0, 0.91));
    steps.push((t, a, b) => {
      burst.position.copy(a);
      shock.position.copy(a);
      shock.lookAt(b);
      shock.scale.setScalar(0.29 + t * 0.63);
      rays.forEach((m, i) => line(m, a, b, [0.197, 0.088, 0.044][i] * (1 + 0.09 * Math.sin(t * 39))));
      halos.forEach((m, i) => m.position.copy(a).lerp(b, i / 18));
    });
  } else if (zap) {
    const chains = Array.from({ length: 3 }, (_, j) =>
      Array.from({ length: j ? 5 : 10 }, () => [strand('lit', 0xefe5ff), strand(beam, 0x9155ff)]),
    );
    steps.push((t, a, b) => {
      const rnd = random(Math.floor(t * 18));
      chains.forEach((chain, j) => {
        let last = a.clone().lerp(b, j * 0.21);
        const end = b.clone();
        if (j) end.x += j === 1 ? 1 : -1;
        const start = last;
        chain.forEach(([m, n], i) => {
          const q = start.clone().lerp(end, (i + 1) / chain.length);
          if (i < chain.length - 1) q.add(V(rnd() * 0.54 - 0.27, rnd() * 0.5 - 0.25, rnd() * 0.55 - 0.275));
          line(m, last, q, j ? 0.017 : 0.034);
          line(n, last, q, j ? 0.054 : 0.12);
          last = q;
        });
      });
    });
  } else if (type === 'solar') {
    const cone = cyl(p, beam, 0xff4d04, 0, 0, 0, 1, 1, 5);
    steps.push((t, a, b) => line(cone, a, b, 0.23));
    for (let i = 0; i < 51; i++) {
      const angle = rng() * 2 * PI,
        r = rng(),
        m = gem(p, i % 4 === 0 ? beam : 'lit', r > 0.58 ? 0xff3304 : i % 2 ? 0xffaa08 : 0xffec63, 0, 0, 0, 1);
      steps.push((t, a, b) => {
        const f = (i * 0.617 + t * 1.61) % 1,
          s = 0.166 + 0.536 * Math.sin(f * PI);
        const q = a
          .clone()
          .lerp(b, f)
          .add(V(Math.cos(angle), Math.sin(angle), 0.3).multiplyScalar(r * f * 1.05));
        line(
          m,
          q,
          q.clone().add(
            b
              .clone()
              .sub(a)
              .normalize()
              .multiplyScalar(s * 1.65),
          ),
          s * 0.61,
        );
      });
    }
  } else if (type === 'frost' || acid) {
    const nova = group(p);
    if (acid) cyl(nova, ribbon, 0x70de0a, 0, 0.024, 0, 0.953, 0.034, 1, 20);
    for (let i = 0; i < 2; i++)
      ring(nova, i ? beam : 'lit', tint, 0, 0.063, 0.01, 1 - i * 0.181, 0.036, 28).rotation.x = PI / 2;
    for (let i = 0; i < 17; i++) {
      const a = i * 2.4,
        x = Math.sin(a),
        z = Math.cos(a);
      if (acid) {
        const m = rock(nova, 'lit', 0xc7ff4a, x * rng(), 0.05, z * rng(), 0.144);
        steps.push((t) => (m.position.y = 0.065 + 0.21 * ((t * 2 + i * 0.44) % 1)));
      } else {
        const m = gem(
          nova,
          'ice',
          i % 2 ? 0xcaffff : 0x00deff,
          x,
          0.392,
          z,
          0.32,
          0.66 + rng() * 0.88,
          0.243,
        );
        m.rotation.z = -x * 0.65;
        m.rotation.x = z * 0.65;
      }
    }
    glow(nova, tint, 0, 0.148, 0, 2.48);
    if (!acid)
      for (let i = 0; i < 11; i++) {
        const a = (i * PI * 2) / 11;
        gem(nova, 'lit', 0x9cffff, Math.cos(a), 0.4, Math.sin(a), 0.111, 0.674, 0.126).rotation.z =
          -Math.cos(a) * 0.494;
      }
    steps.push((t, a, b) => {
      nova.position.set(b.x, 0.048, b.z);
      nova.scale.setScalar(0.831 + 0.65 * t);
    });
  } else if (type === 'caldera') {
    const ball = group(p),
      pit = group(p);
    rock(ball, 'lava', 0xe24119, 0, 0, 0, 0.894);
    for (let i = 0; i < 11; i++)
      gem(
        ball,
        'lit',
        0xff940a,
        0.33 * Math.cos(i * 2.41),
        0.27 * Math.sin(i),
        0.31 * Math.sin(i * 2.41),
        0.134,
        0.24,
        0.17,
      );
    glow(ball, 0xff7d13, 0, 0.329, 0.234, 1.92);
    ring(ball, 'lit', 0xff7d15, 0, 0, 0, 0.416).rotation.x = -0.67;
    cyl(pit, 'lava', 0xdb5126, 0, 0.021, 0, 0.81, 0.061);
    for (let j = 0; j < 8; j++) {
      const m = group(pit);
      m.rotation.y = j * 0.79;
      rod(m, 'lit', 0xff8805, [0, 0.061, 0], [0.78, 0.061, 0.21], 0.044, 0.2);
      rock(m, 'stone', 0x532539, 0.78, 0.059, 0.13, 0.213);
    }
    function arc(m, t, a, b) {
      m.position.copy(a).lerp(b, t);
      m.position.y += Math.sin(t * PI) * 2.18;
    }
    steps.push((t, a, b) => {
      arc(ball, t, a, b);
      ball.rotation.z = t * 8;
      pit.position.set(b.x, 0.048, b.z);
    });
    for (let i = 1; i < 17; i++) {
      const m = rock(p, i % 2 ? beam : 'lit', i % 3 ? 0xff4207 : 0xffb011, 0, 0, 0, 0.56 - i * 0.03);
      steps.push((t, a, b) => arc(m, Math.max(0, t - i * 0.024), a, b));
    }
  } else {
    const m = gem(p, 'lit', 0xffd352, 0, 0, 0, 0.183, 0.44, 0.18);
    steps.push((t, a, b) => m.position.copy(a).lerp(b, t));
  }
  const flash = glow(p, tint, 0, 0, 0, 1.68);
  for (let i = 0; i < 24; i++) {
    const debris = i % 6 === 0;
    const m = rock(
      p,
      debris ? 'stone' : 'lit',
      debris ? 0x633c31 : i % 2 ? tint : 0xffef86,
      0,
      0,
      0,
      0.052 + rng() * 0.083,
      0.15,
      0.062,
    );
    const u = V(rng() - 0.5, rng(), rng() - 0.5).multiplyScalar(1.75);
    steps.push((t, a, b) => {
      const s = debris ? t : (t * 2 + i * 0.318) % 1;
      m.position.copy(b).addScaledVector(u, s);
      m.position.y -= s * s * 1.42;
      m.rotation.set(i + 8 * s, 7 * s, s * 12);
      m.visible = m.position.y > 0;
    });
  }
  return (phase, a, b) => {
    p.scale.setScalar(phase > 1 ? 0.00001 : 1);
    if (phase > 1) return;
    flash.position.copy(b);
    steps.forEach((f) => f(phase, a, b));
  };
}
