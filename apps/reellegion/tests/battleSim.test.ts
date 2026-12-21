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
  expect(tank).toMatchObject({ hp: 1013, shield: 425, atk: 33, interval: 31 })
  expect(archer).toMatchObject({ hp: 191, shield: 0, atk: 118, interval: 23 })
  expect(tank.hp + tank.shield).toBeGreaterThan(7 * (archer.hp + archer.shield))
  expect(archer.atk).toBeGreaterThan(3 * tank.atk)
  expect(archer.dps).toBeGreaterThan(4 * tank.dps)
})
