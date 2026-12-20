import { it, expect } from 'vitest'
import {
  applyAction,
  armySnapshot,
  bases,
  blueprints,
  createState,
  deserializeAndHealSave,
  fighter,
  nudgeCap,
  serializeSave,
  shrineAt,
  shrines,
  simulateBattle,
  waveArmy,
  type GameState,
} from '../src/core'

const load = (s: GameState) => deserializeAndHealSave(serializeSave(s))
const visit = (s: GameState, choice: number) =>
  applyAction(s, { type: 'VISIT_SHRINE', choice }).nextState
function shrine(id: (typeof shrines)[number]) {
  const s = createState(13)
  s.phase = 'shrine'
  s.gold = 20
  s.wave = [4, 8, 14, 18].find((wave) => shrineAt({ ...s, wave }) === id)!
  return s
}
it('offers exactly one of each shrine after waves 3,7,13,17, saves the offer and prevents rerolls', () => {
  const seen = []
  for (const wave of [3, 7, 13, 17]) {
    const s = createState(13)
    s.wave = wave
    const locked = applyAction(s, { type: 'START_BATTLE' }).nextState
    const offer = applyAction(locked, { type: 'RESOLVE_BATTLE' }).nextState
    expect(offer.phase).toBe('shrine')
    seen.push(shrineAt(offer))
    expect(load(offer)).toEqual(offer)
    expect(applyAction(offer, { type: 'OPEN_SHOP' }).nextState).toBe(offer)
    const next = visit(offer, 2)
    expect(next.phase).toBe('prepare')
    expect(visit(next, 0)).toBe(next)
    expect(applyAction(next, { type: 'UNDO' }).nextState).toBe(next)
  }
  expect(new Set(seen)).toEqual(new Set(shrines))
})
it('preserves the anvil heart floor and gilds two distinct stops without changing the input', () => {
  const s = shrine('anvil')
  const n = visit(s, 0)
  expect(n.hearts).toBe(2)
  expect(n.strips.flat().filter((t) => t.startsWith('gold_'))).toHaveLength(2)
  expect(s.strips).toEqual(blueprints[0].strips)
  expect(visit(s, 1).gold).toBe(32)
  expect(visit(s, 2).gold).toBe(20)
  s.hearts = 1
  expect(visit(s, 0)).toBe(s)
})
it('trades one relic or buys a unique core using a save-stable draw', () => {
  const s = shrine('pawn')
  expect(visit(s, 0)).toBe(s)
  s.relicIds = ['magnet']
  s.nudges = 3
  s.magnetStacks = 3
  expect(load(visit(s, 0))).toMatchObject({ relicIds: [], magnetStacks: 0, nudges: 5, gold: 42 })
  expect(visit(s, 1)).toEqual(visit(load(s), 1))
  expect(visit(s, 1).coreIds).toHaveLength(1)
  expect(visit(s, 1).gold).toBe(12)
  expect(visit(s, 2).gold).toBe(20)
})
it('duplicates the highest level unit or awards XP to the entire field', () => {
  const s = shrine('mirror')
  s.army.push({ ...fighter('wild_jester'), xp: 2, level: 2, col: 0 })
  expect(visit(s, 0)).toMatchObject({ gold: 10, bench: [s.army[1]] })
  expect(visit(s, 1)).toMatchObject({
    gold: 14,
    army: [
      { level: 2, xp: 1 },
      { level: 3, xp: 3 },
    ],
  })
  expect(visit(s, 2).gold).toBe(26)
  s.gold = 5
  expect(visit(s, 1)).toBe(s)
})
it('resolves both vault outcomes deterministically and expires temporary capacity', () => {
  const s = shrine('vault')
  expect([24, 48]).toContain(visit(s, 0).gold)
  expect(visit(load(s), 0)).toEqual(visit(s, 0))
  expect(visit(s, 1).gold).toBe(30)
  const n = load(visit(s, 2))
  expect(nudgeCap(n)).toBe(5)
  const battle = applyAction(n, { type: 'START_BATTLE' }).nextState
  expect(nudgeCap(applyAction(battle, { type: 'RESOLVE_BATTLE' }).nextState)).toBe(3)
})
it('heals the exact legacy teaching layout without dropping other forged strips', () => {
  const s = createState()
  s.wave = 2
  s.strips = ['012345', '301524', '014235'].map((row) => Array.from(row, (i) => bases[+i]))
  expect(load(s).strips).toEqual(blueprints[0].strips)
  s.strips[0][0] = 'gold_aegis_pawn'
  expect(load(s).strips).toEqual(s.strips)
})
it('auto-deploys to open ranks, allows further spins, and awakens by the second guided fuse', () => {
  let s = createState()
  s.tutorial = 'spin'
  expect(applyAction(s, { type: 'START_BATTLE' }).nextState.phase).toBe('combat')
  s = applyAction(s, { type: 'SPIN' }).nextState
  expect(s.army.map((u) => u.col)).toEqual([2, 0, 2, 2])
  expect(applyAction(s, { type: 'SPIN' }).nextState.spins).toBe(2)
  s = applyAction(s, { type: 'NUDGE', col: 1, direction: -1 }).nextState
  expect(new Set(s.army.map((u) => u.col * 3 + u.row)).size).toBe(6)
  expect(s.bench.length).toBe(2)
  for (let i = 0; i < 2; i++)
    s = applyAction(s, { type: 'ABSORB_UNIT', index: 0, target: 0 }).nextState
  expect(s.army[0].level).toBe(3)
})
it('resolves jester ricochets, triple cards, shields, and gold-scaled team attack', () => {
  const s = createState(7, undefined, 5)
  expect(s.army[0].unitId).toBe('wild_jester')
  s.army[0].bonusHp = 50000
  s.army.push({ ...fighter('aegis_pawn'), bonusHp: 50000, row: 0 })
  const play = () => simulateBattle(7, armySnapshot(s), waveArmy(9))
  expect(play().events.some((e) => e.type === 'ricochet')).toBe(true)
  Object.assign(s.army[0], { level: 3, promotionId: 'chaos_harlequin' })
  const replay = play()
  const attack = replay.events.find((e) => e.source === 0 && e.type === 'attack')!
  expect(
    replay.events.filter(
      (e) => e.source === 0 && e.tick === attack.tick && e.type === 'projectile',
    ),
  ).toHaveLength(3)
  expect(replay.events.some((e) => e.source === 0 && e.target === 1 && e.type === 'shield')).toBe(
    true,
  )
  for (const kind of ['meteor', 'chain', 'crit'])
    expect(replay.events.some((e) => e.type === kind)).toBe(true)
  s.army[0].promotionId = 'fortune_king'
  expect(armySnapshot(s).passive.atk).toBe(0.05)
  s.gold = 100
  expect(armySnapshot(s).passive.atk).toBe(0.45)
  expect(play().gold[0]).toBeGreaterThan(0)
})
