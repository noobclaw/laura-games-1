import { expect, it } from 'vitest'
import {
  applyAction,
  computeNudgePreviews,
  createState,
  evaluateGrid,
  inspectStrip,
  paylines,
  spinCost,
  interest,
  type Tile,
  createRng,
  synergies,
  fighter,
} from '../src/core'
it('finds each of eight lines independently and substitutes wild units and coins', () => {
  for (const [id, cells] of paylines.entries()) {
    for (const symbol of ['bolt_marksman', 'coin'] as const) {
      const grid: Tile[] = [
        'aegis_pawn',
        'lance_rider',
        'ember_weaver',
        'clockwork_blade',
        'alch_tinker',
        'aegis_pawn',
        'lance_rider',
        'ember_weaver',
        'clockwork_blade',
      ]
      cells.forEach((index, i) => (grid[index] = i === 1 ? 'wild_gear' : symbol))
      expect(evaluateGrid(grid).lines).toEqual([expect.objectContaining({ id, symbol })])
    }
  }
})
it('uses a free pull and a rising cost, rejects overdrafts', () => {
  expect(Array.from({ length: 8 }, (_, i) => spinCost(i))).toEqual([0, 2, 3, 5, 7, 10, 14, 19])
  const s = createState()
  s.gold = 0
  s.spins = 1
  expect(applyAction(s, { type: 'SPIN' }).nextState).toBe(s)
  s.coreIds = ['flywheel', 'clutch']
  expect([0, 1, 2].map((i) => spinCost(i, s))).toEqual([0, 0, 2])
})
it('checks double and jackpot thresholds including capped charge and gold', () => {
  const grid: Tile[] = [
    'coin',
    'coin',
    'coin',
    'lance_rider',
    'lance_rider',
    'lance_rider',
    'alch_tinker',
    'aegis_pawn',
    'ember_weaver',
  ]
  expect(evaluateGrid(grid).multiplier).toBe(1.5)
  expect(evaluateGrid(grid.fill('aegis_pawn', 6)).multiplier).toBe(2.2)
  for (const charge of [1, 3]) {
    const s = createState()
    s.nudges = charge
    s.strips = s.strips.map(() => Array(8).fill('aegis_pawn'))
    const n = applyAction(s, { type: 'SPIN' }).nextState
    expect(n.bench).toHaveLength(8)
    expect(n.bench.every((u) => u.starTier === 2)).toBe(true)
    expect(n.nudges).toBe(Math.min(3, charge + 1))
    expect(n.gold).toBe(13)
  }
})
it('matches six previews against independent executions for 100 seeds', () => {
  for (let seed = 1; seed <= 100; seed++) {
    const s = applyAction(createState(seed), { type: 'SPIN' }).nextState
    const previews = computeNudgePreviews(s)
    expect(previews).toHaveLength(6)
    for (const { col, direction, lines, multiplier, offsets } of previews) {
      const r = applyAction(s, { type: 'NUDGE', col, direction })
      expect(r.events[0]).toMatchObject({ lines, multiplier })
      expect(r.nextState.offsets).toEqual(offsets)
    }
  }
})
it('shows five wrapping tiles and forges only the chosen index', () => {
  for (const symbol of ['wild_gear', 'aegis_pawn'] as const) {
    const s = applyAction(createState(), { type: 'OPEN_SHOP' }).nextState
    s.gold = 20
    expect(inspectStrip(s, 0, 6).map((t) => t.index)).toEqual([6, 7, 0, 1, 2])
    const n = applyAction(s, { type: 'FORGE_REEL_TILE', col: 0, index: 7, symbol }).nextState
    expect(n.strips[0][7]).toBe(symbol === 'wild_gear' ? symbol : 'gold_aegis_pawn')
    expect(n.strips[0].slice(0, 7)).toEqual(s.strips[0].slice(0, 7))
    expect(n.gold).toBeLessThan(s.gold)
  }
})
it('implements 2/4/6 thresholds and integer interest', () => {
  for (let i = 1; i <= 8; i++)
    expect(synergies(Array(i).fill(fighter('lance_rider'))).ironwall).toBe(Math.min(3, i >> 1))
  expect([0, 10, 25, 60].map((gold) => interest({ ...createState(), gold }))).toEqual([0, 1, 2, 5])
})
it('matches the xoshiro128** transition vector and resumes without consuming the input state', () => {
  const rng = createRng([1, 2, 3, 4])
  expect(rng.uint32()).toBe(11520)
  expect(rng.state()).toEqual([7, 0, 1026, 12288])
  const saved = rng.state()
  expect(createRng(saved).uint32()).toEqual(rng.uint32())
  expect(saved).toEqual([7, 0, 1026, 12288])
})
it('never pays an already collected line when reversing a nudge', () => {
  let s = createState(11)
  s.nudges = 3
  s.strips = s.strips.map(() => Array(8).fill('coin'))
  s = applyAction(s, { type: 'SPIN' }).nextState
  s = applyAction(s, { type: 'NUDGE', col: 0, direction: 1 }).nextState
  const result = applyAction(s, { type: 'NUDGE', col: 0, direction: -1 })
  expect(result.events[0].lines).toEqual([])
  expect(result.nextState.gold).toBe(s.gold)
})
