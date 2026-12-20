import { bases, branches, type Base } from '../core'

const gold = '#ffba38',
  ice = '#98faff',
  steel = '#cedffb',
  dark = '#171c3b',
  ink = '#090c21',
  white = '#fff6cb'
const colors = ['#398aff', '#28d596', '#ff5c40', '#ff902c', '#ac66ff', '#1de2e5']
const path = (d: string, fill: string, stroke = ink, w = 3) =>
  `<path d="${d}" fill="${fill}" stroke="${stroke}" stroke-width="${w}"/>`
const dot = (x: number, y: number, r: number, c: string, w = 3) =>
  `<circle cx="${x}" cy="${y}" r="${r}" stroke-width="${w}" fill="${c}"/>`
const pair = (s: string) => s + `<g transform="translate(100 0) scale(-1 1)">${s}</g>`
const diamond = (x: number, y: number, r: number, c: string) =>
  path(`M${x} ${y - r}l${r * 0.78} ${r} -${r * 0.78} ${r} -${r * 0.78} -${r}Z`, c, ink, 2)
function gear(c: string) {
  return (
    Array.from(
      { length: 8 },
      (_, i) => `<g transform="rotate(${45 * i} 50 50)">${path('M40 30V8H60V30', c)}</g>`,
    ).join('') +
    dot(50, 50, 33, c) +
    dot(50, 50, 21, dark) +
    diamond(50, 50, 19, ice)
  )
}
const wing =
  path('M43 42Q22 40 3 9Q2 31 12 39L5 36Q9 51 20 55L11 54Q18 71 40 72Z', gold) +
  path('M32 48L11 26L23 47L15 44L31 61Z', white, 'none')
const crown = path('M23 34L14 9L38 21L50 3L62 21L86 9L77 34Z', gold) + diamond(50, 21, 9, '#fa4458')
const sword =
  path('M16 82L53 45M10 60L37 88', 'none', ink, 10) +
  path('M16 82L53 45M10 60L37 88', 'none', gold, 5) +
  path('M24 62L71 12L95 5L88 28L38 76Z', steel) +
  path('M35 71L89 11L84 26L38 73Z', '#668be0', 'none')
const shield =
  path('M9 53L33 45L55 54L50 80L32 94L13 80Z', gold) +
  path('M15 58L33 52L49 58L44 76L32 86L19 76Z', '#3175c4', ink, 2) +
  diamond(32, 68, 11, white)
const hammer =
  path('M15 88L63 36', 'none', ink, 16) +
  path('M15 88L63 36', 'none', gold, 9) +
  path('M31 25L53 4L96 47L74 69Z', steel) +
  path('M40 32L60 12L84 36L64 56Z', gold) +
  diamond(62, 34, 11, ice)
const book = pair(
  path('M50 28Q23 14 5 22V81Q26 75 50 87Z', gold) +
    path('M50 24Q29 10 11 15V74Q30 68 50 81Z', white) +
    path('M20 32L42 37M20 45L42 50M20 58L36 62', 'none', '#a35b2d'),
)
const clock =
  dot(50, 52, 41, gold) +
  dot(50, 52, 33, dark) +
  path('M50 26V52L70 62', 'none', ice, 6) +
  dot(50, 52, 6, white)
const coin =
  dot(50, 50, 40, gold) +
  dot(50, 50, 31, '#d96b0c') +
  dot(50, 50, 27, gold, 0) +
  diamond(50, 50, 22, white)
const owl =
  pair(path('M45 28L9 10L17 46Q-6 78 23 88L50 93Z', '#aa562b')) +
  dot(50, 64, 29, gold) +
  path('M31 68L50 81L69 68L50 90Z', white) +
  pair(dot(32, 45, 19, white) + dot(34, 46, 11, dark) + dot(36, 42, 4, 'white', 0)) +
  dot(68, 45, 22, '#38f2e633', 5) +
  dot(68, 45, 22, 'none', 2).replace('cx=', 'stroke="#ffca60" cx=') +
  path('M86 55Q97 75 80 84', 'none', gold) +
  path('M40 58L50 72L60 58L50 52Z', '#ff8724') +
  pair(path('M50 34L18 17L30 34Z', gold)) +
  diamond(50, 22, 11, ice)
const symbols: Record<string, string> = {
  coin,
  crown,
  wild_gear: gear(gold),
  owl,
  hammer,
  book,
  clock,
  sword,
  gear: gear(steel),
  shield,
  heart:
    path('M50 90L10 51C-11 9 37 2 50 29C66 0 112 12 90 51Z', '#ef4444') +
    dot(26, 33, 7, '#ffbab8', 0),
  shard: diamond(50, 50, 44, '#a855f7') + diamond(50, 42, 24, '#f6ceff'),
}
function boss(id: number) {
  const fire =
    path('M23 69Q8 47 28 26L33 38Q50 23 44 2Q79 18 74 49L85 33Q91 75 61 88Z', '#ff5419') +
    path('M44 74Q31 62 52 34L66 73Z', '#ffef72')
  if (id === 0)
    return (
      pair(
        path('M45 39Q16 -9 4 31Q0 59 26 61L23 47Q8 26 30 35Z', '#cf6530') +
          dot(23, 79, 17, dark) +
          dot(23, 79, 9, gold),
      ) +
      path('M19 35L50 17L81 35L70 87H30Z', '#913936') +
      pair(path('M25 41L47 50V61L31 55Z', gold)) +
      path('M29 64H71L66 91H34Z', '#c98858') +
      pair(dot(41, 77, 4, ink))
    )
  if (id === 1)
    return (
      fire +
      path('M9 41H91L85 92H15Z', '#94454b') +
      path('M20 48H80V83H20Z', '#ff6718') +
      pair(path('M29 49V82M43 49V82', 'none', ink, 6) + path('M14 27L47 39V55L16 45Z', gold))
    )
  if (id === 2)
    return (
      pair(path('M40 44L9 7L6 54L16 32L27 49L4 62L7 96L24 71L35 91L43 64Z', '#8a4cc6')) +
      gear('#6e40bd') +
      dot(50, 50, 17, '#ef3480') +
      diamond(50, 50, 13, white)
    )
  return (
    pair(wing.replace(gold, '#8d3ec2')) +
    path('M50 12L81 35L70 65L93 93H7L30 65L19 35Z', dark) +
    crown +
    pair(path('M27 39L47 46V56L34 53Z', '#f674ff')) +
    diamond(50, 73, 17, '#e355ff')
  )
}
function soldier(base: Base, tier: number, enemy: boolean) {
  const i = bases.indexOf(base),
    c = enemy
      ? '#ee4859'
      : tier === 2
        ? ['#ff552e', '#54ccff', '#43efff', '#b069ff', '#ee4697', gold][i]
        : colors[i]
  const metal = tier ? gold : steel
  const cape = path('M39 39L14 84L51 75L78 86L64 40Z', c)
  const boots = pair(path('M31 66L47 69L44 91H22L23 82L31 79Z', metal))
  const armor =
    path('M26 47L50 40L73 49L65 76L50 82L33 76Z', c) +
    path('M32 60L50 70L68 60L62 74L50 78L36 74Z', '#0005', 'none') +
    diamond(50, 62, 9, gold)
  const helm =
    path(
      [
        'M24 43V28Q45 -2 74 22L80 43L63 58L34 53Z',
        'M18 45L25 18L9 9L47 12Q77 12 80 44L53 60Z',
        'M22 44L23 19L47 7L76 21L79 43L53 58Z',
        'M21 43L47 7L78 41L69 56H34Z',
        'M15 50L32 18L64 9L83 50L60 62Z',
        'M21 44V24Q48 -1 76 23L79 44L61 57L35 54Z',
      ][i],
      c,
    ) +
    path('M51 14L69 22L75 35L51 39Z', '#14164b40', 'none') +
    path('M32 24L47 17', 'none', '#fff8', 3) +
    path('M27 33L52 39L76 31L72 48L55 55L32 47Z', dark) +
    pair(path('M34 38L49 43V47L37 45Z', enemy ? '#ff906c' : ice, 'none')) +
    path('M27 30L50 36L72 27', 'none', metal, 4)
  const tool = [
    path('M70 84L83 13L94 5L95 24L78 85Z', steel) + path('M63 63L91 68', 'none', gold, 6) + shield,
    path('M69 14Q109 51 64 92L50 54Z', 'none', ink, 5) +
      path('M69 14Q109 51 64 92', 'none', gold, 8) +
      path('M39 60L96 49L84 60Z', white),
    path('M26 90L94 14', 'none', ink, 9) +
      path('M26 90L94 14', 'none', gold, 4) +
      path('M63 32L97 5L84 43L77 32Z', ice) +
      path('M46 84L62 56L76 62L83 48L96 82L83 87L74 74L67 95Z', metal) +
      dot(83, 69, 3, ink, 0),
    path('M72 92L83 28', 'none', ink, 8) +
      path('M72 92L83 28', 'none', gold, 4) +
      diamond(83, 27, 18, c) +
      dot(82, 25, 5, white, 0) +
      path('M9 36L28 24L24 5L55 11L74 31L50 37Z', c),
    path('M31 68L3 54L11 70L3 79L36 75Z', c) +
      path('M57 80L97 27L89 65Z', steel) +
      path('M52 70L72 88', 'none', gold, 6),
    pair(dot(35, 39, 11, gold) + dot(35, 39, 7, ice)) +
      path('M73 45H87V58Q109 87 80 90Q50 87 73 58Z', metal) +
      dot(80, 75, 10, c, 1),
  ][i]
  const original = cape + boots + armor + helm + tool
  if (!tier) return original
  const brow = [
    [crown, pair(path('M26 31L7 3L12 36L30 42Z', gold)) + diamond(50, 26, 16, '#ff5324')],
    [
      path('M21 29L5 3L41 12L50 25L72 13L51 37Z', white) + diamond(46, 26, 9, gold),
      path('M18 26L37 6H67L79 27L54 20Z', steel) + dot(56, 26, 12, gold) + dot(56, 26, 7, ice),
    ],
    [
      path('M25 24Q-3 7 26 5L69 9L51 20L35 13Z', '#fc4750') + diamond(49, 25, 13, gold),
      pair(path('M23 28L7 6L42 22L36 34Z', ice)) + diamond(50, 21, 12, gold),
    ],
    [
      dot(48, 14, 12, gold) + dot(48, 14, 7, white, 1),
      path('M6 32L37 18L53 3L74 30L48 23Z', '#8136e9') + diamond(54, 15, 9, white),
    ],
    [
      path('M27 32L12 7L49 23L74 9L56 36Z', dark) + diamond(45, 23, 10, '#ba72ff'),
      pair(path('M42 29L28 3L21 29Z', gold)),
    ],
    [path('M17 23Q34 -3 66 14L79 28L46 20L14 34Z', gold) + dot(47, 16, 8, '#ff4030'), crown],
  ][i][tier - 1]
  const extra = [
    [
      path('M8 43L25 29L43 45L37 86L25 96L8 84Z', gold) +
        path('M14 50L25 42L37 50L31 81L25 86L14 78Z', dark) +
        diamond(25, 64, 11, ice),
      path('M3 75L21 37L27 63L46 47L35 86Z', c) + path('M12 72L21 60L31 80Z', white),
    ],
    [
      path('M21 55L94 38L85 47M23 62L97 55L88 63M25 69L91 71L83 77', 'none', white, 3),
      path('M46 55L90 38L91 71L50 75Z', dark) +
        dot(84, 55, 16, steel) +
        dot(84, 55, 10, ink) +
        diamond(84, 55, 8, ice),
    ],
    [
      path('M11 47L5 5L37 36Z', gold) + path('M56 64L81 59L75 79Z', '#db3442'),
      path('M72 10L49 37H64L54 65L87 25H70Z', ice),
    ],
    [
      dot(81, 26, 17, gold) + path('M77 14H85V22H93V30H85V38H77V30H69V22H77Z', white, ink, 1),
      dot(83, 27, 14, '#822aea') + diamond(83, 27, 13, ice) + dot(13, 52, 8, '#ff5f2f'),
    ],
    [
      path('M32 56L4 36L19 66L5 81Z', '#ba72ff') + path('M6 60L31 70L2 71Z', ice),
      path('M41 85L4 20L10 70Z', steel) + path('M14 82L42 66', 'none', gold, 6),
    ],
    [
      path('M5 53H36V91H5Z', '#a74124') +
        path('M6 60H35M6 84H35', 'none', steel, 5) +
        diamond(20, 72, 8, gold) +
        path('M20 52L13 42', 'none', gold, 4) +
        dot(11, 39, 5, '#ff5d31'),
      dot(20, 67, 18, gold) + diamond(20, 67, 11, white),
    ],
  ][i][tier - 1]
  const wings = pair(wing.replace(gold, tier === 1 ? gold : c))
  const mantle = pair(path('M30 54L3 32L10 60L4 81L36 74Z', tier === 1 ? metal : c))
  return (
    (i === 1 || i === 3 || i === 2 ? wings : mantle) +
    original +
    brow +
    diamond(50, 66, 10, white) +
    extra
  )
}
const svgCache = new Map<string, string>()
function vector(key: string, enemy = false) {
  const id = key.replace(/^gold_/, '')
  const code = id + enemy
  if (!svgCache.has(code)) {
    const base = bases.find((b) => b === id || branches[b].some((x) => x === id))
    const tier = base && id !== base ? (branches[base][0] === id ? 1 : 2) : 0
    const art =
      symbols[id] ??
      (id.startsWith('boss')
        ? boss(+id[4])
        : base
          ? soldier(base === 'wild_jester' ? 'alch_tinker' : base, tier, enemy)
          : gear(gold))
    svgCache.set(
      code,
      `<svg xmlns="http://www.w3.org/2000/svg" width="320" height="320" viewBox="0 0 100 100" stroke="${ink}" stroke-linejoin="round" stroke-linecap="round">${art}</svg>`,
    )
  }
  return svgCache.get(code)!
}
const cache = new Map<string, HTMLImageElement>()
function fallback(key: string, enemy = false) {
  const k = key + enemy
  if (!cache.has(k)) {
    const img = new Image()
    img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(vector(key, enemy))
    cache.set(k, img)
  }
  return cache.get(k)!
}

const names: Record<string, string> = {
  owl: 'sir_rivet',
  coin: 'coin',
  wild_gear: 'wild_gear',
  crown: 'crown',
  boss0: 'boss_ram',
  boss1: 'boss_furnace',
  boss2: 'boss_weaver',
  boss3: 'boss_sovereign',
}
for (const base of bases) for (const form of [base, ...branches[base]]) names[form] = 'ally_' + form
const studio = new Map<string, HTMLImageElement>()
const files = new Set([...Object.values(names), ...bases.map((id) => 'enemy_' + id)])
export async function preloadSprites() {
  await Promise.all(
    [...files].map(async (id) => {
      const img = new Image()
      img.src = './assets/sprites/' + id + '.webp'
      await img.decode()
      studio.set(id, img)
    }),
  )
}
function illustration(key: string, enemy: boolean) {
  const name = names[key.replace(/^gold_/, '')]
  return name && studio.get(enemy ? name.replace(/^ally_/, 'enemy_') : name)
}
export function sprite(key: string, enemy = false) {
  const img = illustration(key, enemy)
  if (!img) return vector(key, enemy)
  const tier = bases.find((b) => branches[b].some((x) => x === key))
  const style = tier ? (branches[tier][0] === key ? ' dawn' : ' dusk') : ''
  return `<img class="illustration${style}" draggable="false" src="${img.src}" alt="">`
}
export function texture(key: string, enemy = false) {
  return illustration(key, enemy) || fallback(key, enemy)
}
const masks = new WeakMap<HTMLImageElement, HTMLCanvasElement>()
export function silhouette(img: HTMLImageElement) {
  const cached = masks.get(img)
  if (cached) return cached
  const canvas = document.createElement('canvas')
  canvas.width = img.naturalWidth
  canvas.height = img.naturalHeight
  const c = canvas.getContext('2d')!
  c.drawImage(img, 0, 0)
  c.globalCompositeOperation = 'source-in'
  c.fillStyle = 'white'
  c.fillRect(0, 0, canvas.width, canvas.height)
  masks.set(img, canvas)
  return canvas
}
