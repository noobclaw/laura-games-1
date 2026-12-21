import { it, expect } from 'vitest'
import {
  applyAction,
  armySnapshot,
  attributes,
  branches,
  createState,
  emptyMeta,
  fighter,
  simulateBattle,
  waveArmy,
  enemyStats,
  bases,
  cores,
  relics,
  decrees,
  metaTree,
  type Base,
  type Fighter,
  type Promotion,
} from '../src/core'
function promoted(unitId: Base, promotionId: Promotion, col = 2, row = 1): Fighter {
  return { ...fighter(unitId), promotionId, level: 3, col, row }
}
function army(...army: Fighter[]) {
  return armySnapshot({ ...createState(), army })
}
it('produces 50 byte-identical replays with stable hashes, damage, positions and events', () => {
  const left = army(
    promoted('bolt_marksman', 'gale_volley', 0),
    promoted('aegis_pawn', 'bastion_golem'),
    promoted('ember_weaver', 'sun_cleric', 1),
  )
  const right = waveArmy(10)
  const simulate = () => simulateBattle(431, left, right, {})
  const first = simulate()
  expect(first.events.some((e) => e.type === 'projectile')).toBe(true)
  for (let i = 0; i < 50; i++) {
    const r = simulate()
    expect(r.replayHash).toBe(first.replayHash)
    expect(JSON.stringify(r)).toBe(JSON.stringify(first))
  }
})
it('fits eight promoted units, maximum gear and synergies under 2 KB in plain JSON', () => {
  const s = createState(1, { ...emptyMeta(), nodes: metaTree.map((t) => t[0]) })
  s.army = Array.from({ length: 8 }, (_, i) => ({
    ...promoted('lance_rider', 'vanguard_charger', i % 3, i % 3),
    bonusHp: 12345678.45,
    bonusAtk: 98765432.15,
  }))
  s.coreIds = Object.keys(cores)
  s.relicIds = Object.keys(relics)
  s.decreeIds = Object.keys(decrees).slice(0, 10)
  for (const team of [armySnapshot(s), waveArmy(20)])
    expect(Buffer.byteLength(JSON.stringify(team))).toBeLessThan(2048)
})
it('breaks zero-damage stalemates with sudden death after 40 seconds', () => {
  const team = army(fighter('aegis_pawn'))
  const r = simulateBattle(0, team, team, { damageCap: 0 })
  expect(r.events.some((e) => e.type === 'overtime' && e.tick > 1200)).toBe(true)
  expect(r.ticks).toBeLessThanOrEqual(1800)
  expect(r.survivingHp).toEqual([0, 0])
})
it.each([
  [5, 'ram'],
  [10, 'eruption'],
  [15, 'snare'],
  [20, 'eclipse'],
] as const)('fires wave %i signature %s', (wave, kind) => {
  const r = simulateBattle(
    88,
    army({ ...fighter('aegis_pawn'), bonusHp: waveArmy(wave).budget![0] * 10 }),
    waveArmy(wave),
    {},
  )
  expect(r.events.some((e) => e.type === 'boss_skill')).toBe(true)
  expect(r.events.some((e) => e.type === kind)).toBe(true)
})
it('blinks to the rear and applies group shields and healing under pressure', () => {
  const left = army(
    promoted('aegis_pawn', 'bastion_golem'),
    promoted('ember_weaver', 'sun_cleric', 1),
    promoted('clockwork_blade', 'shade_blink', 0),
  )
  const r = simulateBattle(71, { ...left, passive: { hp: 20 } }, waveArmy(14), {})
  expect(r.events.find((e) => e.type === 'blink')?.target).toBe(6)
  for (const type of ['shield', 'heal', 'block', 'hit', 'death'])
    expect(r.events.some((e) => e.type === type)).toBe(true)
})
it('inherits 50% across classes of donor attributes and validates the level three choice', () => {
  let s = createState()
  const u = fighter('bolt_marksman')
  s.bench = [u, u, u]
  for (let i = 0; i < 3; i++)
    s = applyAction(s, { type: 'ABSORB_UNIT', index: 0, target: 0 }).nextState
  expect(s.army[0].bonusHp).toBeCloseTo(attributes(u).hp * 0.5 * 3)
  expect(s.army[0].bonusAtk).toBeCloseTo(attributes(u).atk * 0.5 * 3)
  expect(applyAction(s, { type: 'START_BATTLE' }).nextState).toBe(s)
  for (const promotionId of branches.aegis_pawn)
    expect(
      applyAction(s, { type: 'CHOOSE_PROMOTION', index: 0, promotionId }).nextState.army[0]
        .promotionId,
    ).toBe(promotionId)
})
it('limits both life damage and shield removal per second before overtime', () => {
  const strong = army({ ...fighter('bolt_marksman'), bonusAtk: 100000, bonusHp: 50000 })
  const defender = army(fighter('aegis_pawn'))
  defender.passive = { shield: 0.6 }
  const r = simulateBattle(9, strong, defender, { damageCap: 0.1, shieldShredCap: 0.2 })
  const buckets = new Map<number, { hp: number; shield: number }>()
  for (const e of r.events.filter((e) => e.target === 1 && e.tick <= 1200)) {
    const t = Math.floor((e.tick - 1) / 30)
    const value = buckets.get(t) ?? { hp: 0, shield: 0 }
    if (e.type === 'block') value.shield += e.value
    if (e.type === 'hit' || e.type === 'crit') value.hp += e.value
    buckets.set(t, value)
  }
  expect([...buckets.values()].some((v) => v.hp === 18 && v.shield === 36)).toBe(true)
  expect([...buckets.values()].every((v) => v.hp <= 18 && v.shield <= 36)).toBe(true)
})
it('plays opening charge, meteor, burn, chain, barrel and mint effects in the same engine', () => {
  const a = army(
    promoted('lance_rider', 'vanguard_charger'),
    promoted('lance_rider', 'volt_lancer', 2, 0),
    promoted('ember_weaver', 'nova_archmage', 0),
    promoted('alch_tinker', 'boom_sapper', 1),
    promoted('alch_tinker', 'gilded_forger', 0, 2),
  )
  const b = army(...[0, 1, 2].map((row) => ({ ...fighter('aegis_pawn'), row, bonusHp: 5000 })))
  const r = simulateBattle(24, a, b, {})
  for (const type of ['charge', 'chain', 'meteor', 'burn', 'barrel', 'gold'])
    expect(
      r.events.some((e) => e.type === type),
      type,
    ).toBe(true)
  expect(r.gold[0]).toBeGreaterThan(0)
})

it('separates Lv8 opening durability, attack and sustained DPS under identical conditions', () => {
  function measure(unitId: Base) {
    const u = { ...fighter(unitId), xp: 13, level: 8 }
    const left = { ...army(u), passive: {} }
    const dummy = {
      ...army({ ...fighter('aegis_pawn'), bonusHp: 1e6 }),
      passive: {},
      budget: [1e6, 1],
    }
    const r = simulateBattle(42, left, dummy, {})
    const [, , hp, shield] = r.keyframes[0].units[0]
    const attacks = r.events.filter((e) => e.type === 'attack' && e.source === 0)
    const interval = attacks[1].tick - attacks[0].tick
    const atk = Math.round(attributes(u).atk)
    const dps =
      r.events
        .filter((e) => e.source === 0 && e.tick <= 900 && ['hit', 'crit'].includes(e.type))
        .reduce((total, e) => total + e.value, 0) / 30
    return { hp, shield, atk, interval, dps }
  }
  const tank = measure('aegis_pawn'),
    archer = measure('bolt_marksman')
  console.info('Lv8 vs dummy, first 30 seconds', { tank, archer })
  expect(tank).toMatchObject({ hp: 729, shield: 379, atk: 31, interval: 31 })
  expect(archer).toMatchObject({ hp: 232, shield: 0, atk: 85, interval: 20 })
  for (const ratio of [
    (tank.hp + tank.shield) / (archer.hp + archer.shield),
    archer.dps / tank.dps,
  ]) {
    expect(ratio).toBeGreaterThanOrEqual(3.5)
    expect(ratio).toBeLessThanOrEqual(5)
  }
})

it('bounds every deployed campaign enemy through Ascension 10, including both furnaces', () => {
  for (let wave = 1; wave <= 20; wave++) {
    for (let tier = 0; tier <= 10; tier++) {
      const snapshot = waveArmy(wave, tier)
      for (const { hp, atk } of enemyStats(snapshot)) {
        expect(Math.min(hp, atk)).toBeGreaterThan(0)
        expect(Math.max(hp, atk)).toBeLessThanOrEqual(300000)
      }
    }
  }
  expect(waveArmy(1).budget).toEqual([48, 5])
  for (const [wave, hp, atk] of [
    [5, 828, 322],
    [10, 3840, 1888],
    [15, 13800, 11960],
    [20, 41400, 37720],
  ]) {
    const deployed = enemyStats(waveArmy(wave))
    expect(deployed[0]).toEqual({ hp, atk })
    if (wave === 10) expect(deployed[1]).toEqual(deployed[0])
  }
  for (const wave of [21, 22, 30])
    expect(waveArmy(wave).budget).toEqual(
      waveArmy(20).budget!.map((n) => Math.round(n * 1.18 ** (wave - 20))),
    )
})

function duel(hero: Fighter, rank = 0, boss: number | null = null) {
  const left = army({ ...hero, bonusHp: 30000 })
  left.manuals = bases.map((id) => (id === hero.unitId ? rank : 0))
  const right = army({ ...fighter('aegis_pawn'), bonusHp: 90000, bonusAtk: 80 })
  right.boss = boss
  const battle = () => simulateBattle(42, left, right)
  const r = battle()
  expect(r.replayHash).toBe(battle().replayHash)
  return r
}
it('stuns for 18 ticks and gives bosses 45 ticks of immunity after a 9 tick bash', () => {
  const hero = promoted('aegis_pawn', 'bastion_golem')
  for (const boss of [null, 0]) {
    const { events } = duel(hero, 12, boss)
    const stuns = events.filter((e) => e.type === 'stun')
    expect(stuns.length).toBeGreaterThan(2)
    for (const [i, e] of stuns.entries()) {
      expect(e.value).toBe(boss === null ? 18 : 9)
      if (i && boss !== null) expect(e.tick - stuns[i - 1].tick).toBeGreaterThanOrEqual(54)
      expect(
        events.some(
          (a) =>
            a.source === 1 && a.type === 'attack' && a.tick > e.tick && a.tick < e.tick + e.value,
        ),
      ).toBe(false)
    }
  }
})
it('refreshes 60 tick chill and slows movement and attack by 30%', () => {
  const plain = duel(fighter('bolt_marksman'))
  const cold = duel(fighter('bolt_marksman'), 1)
  expect(cold.events.find((e) => e.type === 'chill')?.value).toBe(60)
  const moved = (r: typeof cold) => r.keyframes[2].units[1][0] - r.keyframes[3].units[1][0]
  expect(moved(cold) / moved(plain)).toBeCloseTo(0.7, 1)
  const attacks = cold.events.filter((e) => e.type === 'attack' && e.source === 1)
  expect(attacks[2].tick - attacks[1].tick).toBeCloseTo(31 / 0.7, 0)
})
it('stacks venom to twelve with scaling damage every fifteen ticks', () => {
  const r = duel(promoted('clockwork_blade', 'shade_blink'), 1)
  const stacks = r.events.filter((e) => e.type === 'venom')
  const dots = r.events.filter((e) => e.type === 'poison')
  expect(Math.max(...stacks.map((e) => e.value))).toBe(12)
  expect(dots[0].tick).toBe(stacks[0].tick + 15)
  expect(dots[1].tick - dots[0].tick).toBe(15)
  expect(dots[9].value).toBeGreaterThan(dots[0].value)
})
it('drains only actual damage and never heals past max HP', () => {
  const r = duel(promoted('clockwork_blade', 'twin_reaper'))
  const drains = r.events.filter((e) => e.type === 'lifesteal')
  expect(drains.length).toBeGreaterThan(0)
  for (const e of drains) {
    const hit = r.events.find(
      (h) => h.tick === e.tick && h.source === 0 && ['crit', 'hit'].includes(h.type),
    )!
    expect(e.target).toBe(e.source)
    expect(e.value).toBeLessThanOrEqual(Math.round(hit.value * 0.15))
  }
  expect(r.keyframes.every((f) => f.units[0][2] <= r.keyframes[0].units[0][2])).toBe(true)
})
it.each([
  [6, 'ambush'],
  [8, 'thorns'],
  [4, 'swarm'],
] as const)('executes wave %i %s deterministically', (wave, trait) => {
  const left = army(
    { ...fighter('aegis_pawn'), bonusHp: 30000, bonusAtk: 100 },
    { ...fighter('bolt_marksman'), col: 0, bonusHp: 20000 },
  )
  const right = waveArmy(wave)
  expect(right.waveTrait).toBe(trait)
  const r = simulateBattle(7, left, right)
  expect(simulateBattle(7, left, right)).toEqual(r)
  const plain = simulateBattle(7, left, { ...right, waveTrait: undefined })
  if (trait === 'ambush') {
    const jumps = r.events.filter((e) => e.type === 'ambush')
    expect(jumps).toHaveLength(2)
    expect(jumps.every((e) => e.tick === 0 && e.target === 1)).toBe(true)
    expect(r.keyframes[1].units[2][0]).toBeLessThan(100)
  } else if (trait === 'thorns') {
    const reflected = r.events.filter((e) => e.type === 'thorns')
    expect(reflected.length).toBeGreaterThan(0)
    expect(reflected.every((e) => e.target === 0 && e.source >= 2 && e.source <= 4)).toBe(true)
  } else expect(r.keyframes[1].units[2][0]).toBeLessThan(plain.keyframes[1].units[2][0])
})
