import { expect, it } from 'vitest'
import {
  applyAction,
  armySnapshot,
  attributes,
  computeStateHash,
  cores,
  createState,
  decrees,
  deserializeAndHealSave,
  emptyMeta,
  fighter,
  metaTree,
  relics,
  serializeSave,
  simulateBattle,
  levelAt,
  xpForLevel,
  bases,
  branches,
  enemyStats,
  packTraits,
  unpackTraits,
  type Base,
  type Fighter,
  type TraitId,
} from '../src/core'

const signatures: [Base, TraitId][] = [
  ['aegis_pawn', 'bulwark'],
  ['bolt_marksman', 'pierce'],
  ['lance_rider', 'swift'],
  ['ember_weaver', 'scorch'],
  ['clockwork_blade', 'lethal'],
  ['alch_tinker', 'midas'],
  ['wild_jester', 'chaos'],
]
const absorb = { type: 'ABSORB_UNIT', index: 0, target: 0 } as const
it.each(signatures)('imprints %s as %s up to five times', (base, trait) => {
  let s = createState()
  s.army[0] = { ...s.army[0], level: 3, xp: 3, promotionId: 'bastion_golem', locked: true }
  s.bench = Array.from({ length: 6 }, () => fighter(base))
  for (let i = 1; i <= 6; i++) {
    const { nextState, events } = applyAction(s, absorb)
    expect(nextState.army[0].traits).toEqual({ [trait]: Math.min(i, 5) })
    expect(events.filter((e) => e.type === 'imprint')).toEqual(
      i > 5 ? [] : [{ type: 'imprint', target: 0, trait, stacks: i }],
    )
    s = nextState
  }
})
it('protects a locked donor, accepts a locked recipient and undoes both actions exactly', () => {
  const s = createState()
  s.army = [
    {
      ...fighter('bolt_marksman'),
      level: 3,
      promotionId: 'star_cannon',
      xp: 3,
      traits: { pierce: 1, lethal: 2, chaos: 2 },
      bonusAtk: 50,
      col: 0,
    },
    {
      ...fighter('aegis_pawn'),
      level: 2,
      xp: 2,
      traits: { lethal: 2, midas: 1, swift: 1, scorch: 2 },
    },
  ]
  const before = computeStateHash(s)
  const lock = { type: 'TOGGLE_LOCK_UNIT', index: 1 } as const
  const locked = applyAction(s, lock).nextState
  expect(applyAction(locked, lock).nextState.army[1].locked).toBe(false)
  const hash = computeStateHash(locked)
  for (const [index, target] of [
    [1, 0],
    [0, 0],
    [-1, 1],
    [0, 2],
  ]) {
    const rejected = applyAction(locked, { type: 'FUSE_ALLY', index, target })
    expect(rejected.nextState).toBe(locked)
    expect(rejected.events).toEqual([])
  }
  const { nextState, events } = applyAction(locked, { type: 'FUSE_ALLY', index: 0, target: 1 })
  expect(computeStateHash(locked)).toBe(hash)
  expect(nextState.army).toHaveLength(1)
  expect(nextState.army[0]).toMatchObject({ locked: true, xp: 3, level: 3 })
  expect(nextState.army[0].traits).toEqual({ lethal: 4, midas: 1, swift: 1, scorch: 2, pierce: 2 })
  expect(nextState.army[0].bonusAtk).toBeCloseTo(attributes(s.army[0]).atk * 0.5)
  expect(events).toContainEqual(expect.objectContaining({ type: 'promotion', index: 0 }))
  expect(events.filter((e) => e.type === 'imprint')).toEqual([
    { type: 'imprint', target: 0, trait: 'pierce', stacks: 2 },
    { type: 'imprint', target: 0, trait: 'lethal', stacks: 4 },
  ])
  const restored = applyAction(deserializeAndHealSave(serializeSave(nextState)), {
    type: 'UNDO',
  }).nextState
  expect(computeStateHash(restored)).toBe(hash)
  expect(computeStateHash(applyAction(restored, { type: 'UNDO' }).nextState)).toBe(before)
})
it('keeps existing traits stackable at five without emitting a false imprint', () => {
  const s = createState()
  s.army[0].traits = { lethal: 1, chaos: 1, midas: 3, scorch: 1, swift: 1 }
  s.bench = [fighter('aegis_pawn'), fighter('wild_jester')]
  const result = applyAction(s, absorb)
  expect(result.events.some((e) => e.type === 'imprint')).toBe(false)
  expect(result.nextState.army[0].traits).toEqual(s.army[0].traits)
  expect(applyAction(result.nextState, absorb).nextState.army[0].traits?.chaos).toBe(2)
})
it('repairs malformed traits and lock flags, and preserves legacy and valid units', () => {
  const s = createState()
  const traits = {
    fake: 1,
    swift: NaN,
    scorch: 99,
    pierce: 1.9,
    lethal: 2,
    chaos: 3,
    midas: 2,
    bulwark: 2,
  }
  const healed = deserializeAndHealSave({
    ...s,
    army: [{ ...s.army[0], locked: 'true', traits }],
    bench: [{ ...fighter('lance_rider'), traits: { chaos: -5, lethal: null }, locked: 1 }],
  })
  expect(healed.army[0].traits).toEqual({ bulwark: 2, pierce: 1, scorch: 5, lethal: 2, midas: 2 })
  expect(healed.army[0].locked).toBeUndefined()
  expect(healed.bench[0]).toEqual(fighter('lance_rider'))
  expect(deserializeAndHealSave(serializeSave(s))).toEqual(s)
  expect(armySnapshot(s).traits).toBeUndefined()
})
it('packs eight fully geared, locked and imprinted heroes below 2048 bytes', () => {
  const s = createState(1, { ...emptyMeta(), nodes: metaTree.map((t) => t[0]) }, 1)
  s.army = Array.from({ length: 8 }, (_, i) => ({
    ...fighter('clockwork_blade', 2),
    level: 101,
    xp: 200,
    promotionId: 'twin_reaper',
    bonusHp: 99999998.99,
    bonusAtk: 99999998.99,
    locked: true,
    col: i % 3,
    row: Math.floor(i / 3),
    traits: { swift: 5, scorch: 5, lethal: 5, midas: 5, chaos: 5 },
  }))
  s.magnetStacks = 10
  s.manuals = Object.fromEntries(bases.map((id) => [id, 999]))
  s.crownReady = s.flameReady = true
  s.coreIds = Object.keys(cores)
  s.relicIds = Object.keys(relics)
  s.decreeIds = Object.keys(decrees)
  Object.assign(s.meta, {activeTheme:'eclipse', collectorPass:true, adCount:12,
    receipts:Object.fromEntries(Array.from({length:12}, (_,i)=>['video/100/supply-'+i,true]))})
  const army = armySnapshot(s)
  expect(army.units).toHaveLength(8)
  expect(army.traits).toHaveLength(8)
  expect(army.manuals).toEqual(Array(7).fill(999))
  const json = JSON.stringify(army)
  const wire = JSON.stringify({roundSeed:Number.MAX_SAFE_INTEGER, army, left:false})
  console.info('Full roster bytes', Buffer.byteLength(json), 'wire bytes', Buffer.byteLength(wire))
  expect(Buffer.byteLength(wire)).toBeLessThan(2048)
  expect(Buffer.byteLength(json)).toBeLessThan(2048)
  for (const bits of JSON.parse(json).traits) expect(unpackTraits(bits)).toEqual(s.army[0].traits)
})
const team = (...army: Fighter[]) => armySnapshot({ ...createState(), army })
it('triggers all seven imprints in 50 byte-identical replays after a JSON round trip', () => {
  const left = team(
    {
      ...fighter('bolt_marksman'),
      bonusHp: 10000,
      traits: { bulwark: 2, pierce: 2, swift: 3, scorch: 2, lethal: 3 },
    },
    { ...fighter('clockwork_blade'), bonusHp: 5000, row: 0, traits: { chaos: 2, midas: 3 } },
  )
  const right = team(
    { ...fighter('aegis_pawn'), bonusHp: 30000, bonusAtk: 150 },
    { ...fighter('bolt_marksman'), col: 0, bonusHp: 30000, bonusAtk: 80 },
  )
  const replay = () => simulateBattle(1, JSON.parse(JSON.stringify(left)), right)
  const r = replay()
  const events = (source: number, type: string) =>
    r.events.filter((e) => e.source === source && e.type === type)
  const opening = r.keyframes[0].units[0]
  expect(opening[3]).toBe(Math.round(opening[2] * 0.24))
  expect(events(0, 'pierce')[0]).toMatchObject({ target: 3, value: 11 })
  expect(events(0, 'burn').length).toBeGreaterThan(0)
  expect(events(0, 'crit')[0].value).toBe(Math.round(21 * 2.45))
  expect(events(0, 'double').length).toBeGreaterThan(0)
  const attacks = events(0, 'attack')
  expect(attacks[1].tick - attacks[0].tick).toBe(Math.round(28 / 1.54))
  expect(r.gold[0]).toBeGreaterThan(0)
  expect(events(1, 'gold')).toHaveLength(r.gold[0])
  const thirds = events(1, 'attack')
    .filter((_, i) => i % 3 === 2)
    .map((e) => e.tick)
  for (const kind of ['shield', 'heal', 'spark']) {
    expect(events(1, kind).length).toBeGreaterThan(0)
    for (const e of events(1, kind)) expect(thirds).toContain(e.tick)
  }
  const bytes = JSON.stringify(r)
  for (let i = 0; i < 50; i++) expect(JSON.stringify(replay())).toBe(bytes)
})
it('pierces a fraction of armor and splashes only the nearest unit behind in either direction', () => {
  const archer = team({ ...fighter('bolt_marksman'), bonusAtk: 79, traits: { pierce: 2 } })
  archer.passive = { crit: -1, range: 5 }
  const targets = team(
    ...[2, 1, 0].map((col) => ({ ...fighter('bolt_marksman'), col, bonusHp: 1500 })),
  )
  targets.passive = { armor: 0.5, range: 5 }
  for (const right of [false, true]) {
    const r = right ? simulateBattle(9, targets, archer) : simulateBattle(9, archer, targets)
    const hits = r.events.filter(
      (e) => e.source === (right ? 3 : 0) && ['hit', 'pierce'].includes(e.type),
    )
    const first = right ? 0 : 1
    expect(hits[0]).toMatchObject({ target: first, value: 68 })
    expect(hits[1]).toMatchObject({ type: 'pierce', target: first + 1, value: 34 })
    expect(hits[2].tick).toBeGreaterThan(hits[0].tick)
  }
})
it('shares life and shield limits across all trait damage within each second', () => {
  const attack = team({
    ...fighter('bolt_marksman'),
    bonusAtk: 10000,
    bonusHp: 50000,
    traits: { swift: 3, scorch: 3, lethal: 3, pierce: 3, chaos: 3 },
  })
  const defend = team(
    ...[2, 0].map((col) => ({ ...fighter('aegis_pawn'), col, traits: { bulwark: 3 } })),
  )
  defend.passive = {}
  const r = simulateBattle(1, attack, defend, { damageCap: 0.1, shieldShredCap: 0.2 })
  const totals = new Map<string, number>()
  for (const e of r.events) {
    if (
      e.source ||
      e.tick > 1200 ||
      !['block', 'hit', 'crit', 'pierce', 'burn', 'spark'].includes(e.type)
    )
      continue
    const shield = e.type === 'block'
    const key = [e.target, Math.ceil(e.tick / 30), shield].join('/')
    const total = (totals.get(key) ?? 0) + e.value
    totals.set(key, total)
    expect(total).toBeLessThanOrEqual(shield ? 36 : 18)
  }
  expect(totals.size).toBeGreaterThan(10)
})

it('uses three independent bits for each of the seven signatures', () => {
  const traits = { bulwark: 5, pierce: 4, swift: 3, scorch: 2, lethal: 1, midas: 4, chaos: 5 }
  expect(packTraits(traits)).toBe(0o5412345)
  expect(unpackTraits(packTraits(traits))).toEqual(traits)
})

it('keeps M7 timing up to Mythic and increases XP costs thereafter without a ceiling', () => {
  expect([0, 1, 2, 3, 4, 5, 7, 9, 11, 17, 19, 1999].map(levelAt)).toEqual([
    1, 2, 2, 3, 3, 4, 5, 6, 7, 10, 10, 40,
  ])
  let s = createState()
  Object.assign(s.army[0], { level: 3, xp: 3, promotionId: 'bastion_golem' })
  for (let level = 4; level <= 23; level++) {
    s.bench = Array.from({ length: (xpForLevel(level) - xpForLevel(level - 1)) / 2 }, () =>
      fighter('aegis_pawn'),
    )
    s = applyAction(s, { type: 'ABSORB_ALL_BENCH', target: 0 }).nextState
    expect(s.army[0].level).toBe(level)
  }
})

it.each([
  ['aegis_pawn', 2, 0.65, 'bulwark'],
  ['ember_weaver', 1, 0.5, 'scorch'],
] as const)(
  'transfers the stats and signature of %s from bench and field',
  (id, xp, ratio, trait) => {
    const donor = { ...fighter(id, 1), row: 0 }
    for (const ally of [false, true]) {
      const s = createState()
      if (ally) s.army.push(donor)
      else s.bench.push(donor)
      const action = ally ? ({ type: 'FUSE_ALLY', index: 1, target: 0 } as const) : absorb
      const u = applyAction(s, action).nextState.army[0]
      expect(u.xp).toBe(xp)
      expect(u.traits).toEqual({ [trait]: 1 })
      expect(u.bonusHp).toBeCloseTo(attributes(donor).hp * ratio)
      expect(u.bonusAtk).toBeCloseTo(attributes(donor).atk * ratio)
    }
  },
)
it('bulk feed grants each bonus, queues one promotion above Lv3 and undoes atomically', () => {
  const s = createState()
  s.bench = Array.from({ length: 6 }, () => fighter('aegis_pawn'))
  s.coreIds = ['resonant_anvil']
  s.relicIds = ['magnet']
  const all = { type: 'ABSORB_ALL_BENCH', target: 0 } as const
  const { nextState: fed, events } = applyAction(s, all)
  expect(fed.bench).toHaveLength(0)
  expect(fed.army[0]).toMatchObject({
    xp: 18,
    level: 10,
    bonusHp: 864,
    bonusAtk: 72,
    traits: { bulwark: 5 },
  })
  expect([fed.gold, fed.magnetStacks]).toEqual([22, 6])
  expect(events.filter((e) => e.type === 'promotion')).toHaveLength(1)
  expect(applyAction(fed, { type: 'START_BATTLE' }).nextState).toBe(fed)
  const promoted = applyAction(fed, {
    type: 'CHOOSE_PROMOTION',
    index: 0,
    promotionId: 'bastion_golem',
  }).nextState
  expect(promoted.army[0].promotionId).toBe('bastion_golem')
  expect(applyAction(promoted, all).nextState).toBe(promoted)
  expect(
    applyAction(deserializeAndHealSave(serializeSave(fed)), { type: 'UNDO' }).nextState,
  ).toEqual(s)
})

it('migrates old saves, sanitizes ranks and preserves undo across a shop reload', () => {
  const start = createState()
  start.gold = 100
  const shop = applyAction(start, { type: 'OPEN_SHOP' }).nextState
  const id = bases.find((key) => shop.offers.includes(key))!
  const buy = { type: 'BUY_MANUAL', id } as const
  const first = applyAction(shop, buy).nextState
  expect(first.gold).toBe(93)
  expect(first.manuals).toEqual({ [id]: 1 })
  expect(applyAction(first, buy).nextState).toBe(first)
  const poor = { ...shop, gold: 6 }
  expect(applyAction(poor, buy).nextState).toBe(poor)
  expect(
    applyAction(deserializeAndHealSave(serializeSave(first)), { type: 'UNDO' }).nextState,
  ).toEqual(shop)
  const legacy = deserializeAndHealSave({
    ...shop,
    manuals: undefined,
    undo: [{ ...start, manuals: undefined }],
  })
  expect(legacy.manuals).toEqual({})
  expect(legacy.undo[0].manuals).toEqual({})
  expect(
    deserializeAndHealSave({ ...shop, manuals: { unknown: 2, aegis_pawn: -1, lance_rider: 2.7 } })
      .manuals,
  ).toEqual({ lance_rider: 2 })
})
it.each(bases)('stacks %s manuals and carries their bonus through either promotion', (id) => {
  const buy = { type: 'BUY_MANUAL', id } as const
  let s = createState()
  s.gold = 100
  s.army = [fighter(id), { ...fighter(id), row: 0 }]
  s.bench = [fighter(id), fighter(id)]
  s.phase = 'shop'
  for (let n = 1; n <= 2; n++) {
    s.offers = [id]
    s = applyAction(s, buy).nextState
    expect(s.manuals[id]).toBe(n)
  }
  s = applyAction(s, { type: 'CLOSE_SHOP' }).nextState
  s = applyAction(s, { type: 'ABSORB_ALL_BENCH', target: 0 }).nextState
  for (const promotionId of branches[id]) {
    const promoted = applyAction(s, { type: 'CHOOSE_PROMOTION', index: 0, promotionId }).nextState
    const saved = deserializeAndHealSave(serializeSave(promoted))
    const snap = armySnapshot(saved)
    expect(snap.manuals?.[bases.indexOf(id)]).toBe(2)
    expect(saved.army[0].promotionId).toBe(promotionId)
    snap.passive = {}
    const deployed = enemyStats(snap)
    saved.army.forEach((u, i) => {
      const base = attributes(u)
      expect(deployed[i]).toEqual({
        hp: Math.round(base.hp * 1.36),
        atk: Math.round(base.atk * 1.36),
      })
    })
  }
})
it('applies signature class bonuses per rank and preserves role breakthroughs', () => {
  const stats = (id: Base) => attributes(fighter(id), 2)
  expect(stats('aegis_pawn')).toMatchObject({ stun: 0.16, shield: 0.16 })
  expect(stats('bolt_marksman')).toMatchObject({ speed: 1.2, chill: true })
  expect(stats('lance_rider')).toMatchObject({ lifesteal: 0.2, move: 0.16 })
  expect(stats('ember_weaver').potency).toBe(0.4)
  expect(stats('clockwork_blade')).toMatchObject({ crit: 0.16, poison: 2 })
  expect(stats('alch_tinker')).toMatchObject({ poison: 2, bounty: 0.5 })
  expect(stats('wild_jester')).toMatchObject({ lifesteal: 0.16, crit: 0.16 })
  expect(attributes({ ...fighter('aegis_pawn'), level: 6 })).toMatchObject({
    stun: 0.12,
    shield: 0.4,
  })
  expect(
    attributes({ ...fighter('ember_weaver'), level: 6, promotionId: 'sun_cleric' }).lifesteal,
  ).toBe(0.27)
  const mythic = attributes({
    ...fighter('bolt_marksman', 2),
    level: 10,
    bonusHp: 100,
    bonusAtk: 55,
  })
  expect(mythic.hp).toBe(
    Math.round((114 * 1.6 * (1 + 9 * 0.11) + 100 * (1 + 9 * 0.11 * 0.35)) * 1.35),
  )
  expect(mythic.atk).toBe(
    Math.round((21 * 1.6 * (1 + 9 * 0.36) + 55 * (1 + 9 * 0.36 * 0.35)) * 1.35),
  )
  expect(mythic.mythic).toBe(true)
})
