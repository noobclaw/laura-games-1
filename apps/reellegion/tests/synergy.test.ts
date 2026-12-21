import { expect, it } from 'vitest'
import {
  applyAction,
  armySnapshot,
  createState,
  createRng,
  deserializeAndHealSave,
  fighter,
  lockedReplay,
  serializeSave,
  simulateBattle,
  waveArmy,
  type GameState,
  type Tile,
} from '../src/core'

const spin = (s: GameState) => applyAction(s, { type: 'SPIN' })
const absorb = (s: GameState) =>
  applyAction(s, { type: 'ABSORB_UNIT', index: 0, target: 0 }).nextState
const reload = (s: GameState) => deserializeAndHealSave(serializeSave(s))
// Position a known row-major window under the next seeded stop, without overriding the RNG.
function grid(s: GameState, rows: string) {
  const rng = createRng(s.rng)
  const symbols: Tile[] = [
    'aegis_pawn',
    'bolt_marksman',
    'lance_rider',
    'ember_weaver',
    'clockwork_blade',
    'alch_tinker',
    'coin',
  ]
  s.strips = s.strips.map((strip, col) => {
    const start = rng.int(strip.length),
      out = strip.slice()
    for (let i = 0; i < 3; i++) out[(start + i) % strip.length] = symbols[+rows[i * 3 + col]]
    return out
  })
  return s
}
function battle(relic: string, wave = 8) {
  const s = createState()
  s.relicIds = [relic]
  const a = armySnapshot(s)
  a.passive = { hp: 10, crit: -1 }
  return { a, b: waveArmy(wave) }
}
it('magnet stacks across the deployed army, survives saves and reverses with undo', () => {
  const s = createState()
  s.relicIds = ['magnet']
  s.army.push({ ...fighter('bolt_marksman'), row: 0 })
  s.bench = [fighter('aegis_pawn'), fighter('aegis_pawn')]
  const once = absorb(s),
    twice = reload(absorb(once))
  expect(armySnapshot(twice).passive.hp).toBeCloseTo(0.18)
  expect(armySnapshot(twice).passive.atk).toBeCloseTo(0.08)
  expect(armySnapshot(once).passive.atk).toBe(0.04)
  const promoted = applyAction(twice, {
    type: 'CHOOSE_PROMOTION',
    index: 0,
    promotionId: 'bastion_golem',
  }).nextState
  expect(
    lockedReplay(applyAction(promoted, { type: 'START_BATTLE' }).nextState).keyframes[0]
      .units[1][2],
  ).toBe(Math.round(114 * 1.18))
  expect(applyAction(twice, { type: 'UNDO' }).nextState).toEqual(once)
})
it('consolation banks misses then doubles unit and coin lines only once', () => {
  let s = createState()
  s.coreIds = ['consolation']
  for (let i = 1; i <= 2; i++) {
    s = spin(grid(s, '012345234')).nextState
    expect(s.pity).toBe(i)
  }
  const payout = spin(grid(reload(s), '000666123')).nextState
  expect(payout.army).toHaveLength(3)
  expect(payout.gold).toBe(s.gold - 3 + 12)
  expect(payout.pity).toBe(0)
  expect(spin(grid(payout, '000666123')).nextState.army).toHaveLength(4)
})
it('golden_lever refunds the exact cost at 25% and caps even consecutive winning rolls', () => {
  let triggers = 0
  for (let seed = 1; seed <= 100; seed++) {
    const s = createState(seed)
    s.coreIds = ['golden_lever']
    s.wave = 2
    s.spins = 1
    s.strips = s.strips.map(() => Array(8).fill('coin'))
    const rng = createRng(seed)
    for (let i = 0; i < 4; i++) rng.next()
    const bonus = rng.next() < 0.25
    const { events, nextState } = spin(s)
    const payouts = events.filter((e) => e.type === 'payout')
    expect(payouts).toHaveLength(bonus ? 2 : 1)
    expect(payouts.map((e) => e.goldGained)).toEqual(bonus ? [77, 75] : [75])
    expect(nextState.gold).toBe((bonus ? 10 : 8) + (bonus ? 2 : 1) * (8 * 9 + 3))
    expect(nextState.spins).toBe(2)
    if (bonus) triggers++
  }
  expect(triggers).toBeGreaterThan(0)
  expect(triggers).toBeLessThan(100)
})
it('crown adds 4G on two lines, shielding only the next battle', () => {
  const s = createState()
  s.relicIds = ['crown']
  const { nextState: win, events } = spin(grid(s, '000111234'))
  expect(events[0].goldGained).toBe(4)
  expect(win.gold).toBe(14)
  const locked = reload(applyAction(win, { type: 'START_BATTLE' }).nextState)
  const unit = lockedReplay(locked).keyframes[0].units[0]
  expect(unit[3]).toBe(Math.round(unit[2] * (0.18 + 0.11)))
  expect(applyAction(locked, { type: 'RESOLVE_BATTLE' }).nextState.crownReady).toBe(false)
})
it('crossfire doubles diagonal gold and scorches every foe on opening once', () => {
  const s = createState()
  s.wave = 9
  s.army[0].bonusHp = waveArmy(9).budget![0]
  s.coreIds = ['crossfire']
  const win = spin(grid(s, '612364456')).nextState
  expect(win.gold).toBe(18)
  const locked = applyAction(win, { type: 'START_BATTLE' }).nextState
  const replay = lockedReplay(reload(locked))
  expect(
    replay.events.filter((e) => e.tick === 0 && e.type === 'flame_wave').map((e) => e.target),
  ).toEqual(waveArmy(9).units.map((_, i) => i + 1))
  expect(replay.events.some((e) => e.type === 'burn')).toBe(true)
  expect(applyAction(locked, { type: 'RESOLVE_BATTLE' }).nextState.flameReady).toBe(false)
})
it('comet ignites and jumps exactly once for 40% of critical damage', () => {
  const { a, b } = battle('comet')
  a.passive.crit = 1
  b.synergies.ironwall = 0
  const { events } = simulateBattle(5, a, b)
  const crit = events.find((e) => e.type === 'crit' && e.source === 0)!
  const sparks = events.filter((e) => e.tick === crit.tick && e.type === 'spark')
  expect(sparks).toHaveLength(1)
  expect(sparks[0].target).not.toBe(crit.target)
  expect(sparks[0].value).toBe(Math.round(crit.value * 0.4))
  expect(events.some((e) => e.type === 'burn' && e.target === crit.target)).toBe(true)
})
it('fang heals the killer and only the nearest ally by 12% of their own maximum', () => {
  const { a, b } = battle('fang')
  a.passive.hp = 0
  a.units.push(
    { ...fighter('aegis_pawn'), row: 0, bonusHp: 20 },
    { ...fighter('bolt_marksman'), col: 0, row: 2 },
  )
  a.units[0].bonusAtk = 40
  b.units = [fighter('aegis_pawn'), { ...fighter('aegis_pawn'), row: 0 }]
  b.budget = [290, 62]
  b.passive.crit = -1
  const { events } = simulateBattle(7, a, b)
  const kill = events.find((e) => e.type === 'death' && e.source === 0)!
  expect(
    events.filter((e) => e.tick === kill.tick && e.type === 'heal').map((e) => [e.target, e.value]),
  ).toEqual([
    [0, 22],
    [1, 24],
  ])
})
it('bell stacks from shields and heals, capping speed at +40% each battle', () => {
  const { a, b } = battle('bell', 5)
  b.budget = [10000, 65]
  a.units[0].promotionId = 'sun_cleric'
  a.units[0].unitId = 'ember_weaver'
  a.units[0].level = 3
  a.passive.shield = 0.01
  const { events } = simulateBattle(9, a, b)
  const stacks = events.filter((e) => e.type === 'haste')
  expect(stacks.map((e) => e.value)).toEqual([1, 2, 3, 4, 5])
  expect(events.some((e) => e.type === 'heal')).toBe(true)
  const shots = events.filter(
    (e) => e.source === 0 && e.type === 'attack' && e.tick > stacks[4].tick,
  )
  expect(shots[1].tick - shots[0].tick).toBe(Math.round(27 / 1.45))
})
it('thorn emits a shield-break nova once and reflects 18% of direct damage', () => {
  const { a, b } = battle('thorn', 4)
  b.budget = [286, 31]
  a.passive.shield = 0.01
  const { events } = simulateBattle(11, a, b)
  expect(events.filter((e) => e.type === 'nova')).toHaveLength(1)
  expect(events.some((e) => e.type === 'spike')).toBe(true)
  const reflected = events.find((e) => e.type === 'reflect')!
  const hit = events.find(
    (e) =>
      e.tick === reflected.tick &&
      e.source === reflected.target &&
      ['hit', 'crit'].includes(e.type),
  )!
  expect(reflected.value).toBe(Math.round(hit.value * 0.18))
})
it('ruby copies only promoted champions at 35% HP and ATK without mutating the roster', () => {
  const { a, b } = battle('ruby')
  b.synergies.ironwall = 0 // Isolate the echo multiplier from shields and armor.
  a.units[0] = { ...fighter('aegis_pawn'), level: 3, promotionId: 'cinder_zealot' }
  a.units.push(fighter('lance_rider'))
  const r = simulateBattle(3, a, b)
  expect(r.initial[0].units.map((u) => u.echoOf)).toEqual([undefined, undefined, 0])
  expect(a.units).toHaveLength(2)
  expect(r.keyframes[0].units[2][2]).toBeCloseTo(r.keyframes[0].units[0][2] * 0.35, 0)
  expect(r.events.find((e) => e.type === 'hit' && e.source === 2)?.value).toBe(
    Math.round(Math.round(26 * 1.36) * 0.35),
  )
  expect(simulateBattle(3, a, b)).toEqual(r)
})
it('hot_cast gilds one fresh unit tile every third spin across waves and reloads', () => {
  let s = createState(27)
  s.coreIds = ['hot_cast']
  s.gold = 100
  for (let i = 1; i <= 6; i++) {
    if (i === 3)
      s = applyAction(applyAction(s, { type: 'START_BATTLE' }).nextState, {
        type: 'RESOLVE_BATTLE',
      }).nextState
    const next = spin(s)
    expect(spin(reload(s))).toEqual(next)
    s = next.nextState
    expect(s.strips.flat().filter((t) => t.startsWith('gold_'))).toHaveLength(Math.floor(i / 3))
  }
})
it('resonant_anvil gives 1 extra XP and 2G on each absorb', () => {
  const s = createState()
  s.coreIds = ['resonant_anvil']
  s.bench = [fighter('lance_rider')]
  const n = absorb(s)
  expect([n.army[0].xp, n.gold]).toEqual([2, 12])
  expect(applyAction(n, { type: 'UNDO' }).nextState).toEqual(s)
})
