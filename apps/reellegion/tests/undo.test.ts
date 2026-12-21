import { it, expect } from 'vitest'
import {
  applyAction,
  branches,
  createRng,
  createState,
  computeStateHash,
  fighter,
  replayActions,
  undoLastAction,
  type Action,
} from '../src/core'
it('restores 1000 randomized legal prep sequences, including shop RNG and promotion, with exact hashes', () => {
  const rng = createRng(20261220)
  for (let i = 0; i < 1000; i++) {
    const before = createState(rng.uint32())
    before.gold = 100
    before.bench = Array.from({ length: 6 }, () =>
      fighter(rng.int(2) ? 'bolt_marksman' : 'aegis_pawn', rng.int(3)),
    )
    const hash = computeStateHash(before)
    let s = before
    const log: Action[] = []
    function act(a: Action) {
      const n = applyAction(s, a).nextState
      if (n === s) throw Error(JSON.stringify(a))
      log.push(a)
      s = n
    }
    act({ type: 'PLACE_UNIT', col: 0, row: rng.int(3), index: rng.int(6) })
    act({ type: 'MOVE_UNIT', col: 1, row: rng.int(3), index: rng.int(2) })
    const target = rng.int(2)
    act({ type: 'TOGGLE_LOCK_UNIT', index: target })
    for (let k = 0; k < 3; k++) {
      act({ type: 'ABSORB_UNIT', index: rng.int(s.bench.length), target })
      if (s.army[target].level >= 3 && !s.army[target].promotionId)
        act({
          type: 'CHOOSE_PROMOTION',
          index: target,
          promotionId: branches[s.army[target].unitId][rng.int(2)],
        })
    }
    act({ type: 'FUSE_ALLY', index: 1 - target, target })
    act({ type: 'OPEN_SHOP' })
    if (rng.int(2)) act({ type: 'REROLL_SHOP' })
    act({ type: 'BUY_RELIC', id: s.offers[rng.int(3)] })
    act({ type: 'BUY_CORE', id: s.offers[2 + rng.int(2)] })
    const col = rng.int(3)
    const start = rng.int(8)
    // All blueprints now include a Wild. Reforging Wild into Wild is a no-op.
    const index = s.strips[col][start] === 'wild_gear' ? (start + 1) % 8 : start
    act({
      type: 'FORGE_REEL_TILE',
      col,
      index,
      symbol: rng.int(2) ? 'wild_gear' : 'bolt_marksman',
    })
    act({ type: 'CLOSE_SHOP' })
    if (i % 100 === 0) expect(replayActions(before, log)).toEqual(s)
    for (let j = 0; j < log.length; j++) s = undoLastAction(s)
    expect(computeStateHash(s)).toBe(hash)
    expect(s).toEqual(before)
  }
})
it('locks a spin checkpoint and allows an exact nudge reversal', () => {
  const spin = applyAction(createState(), { type: 'SPIN' }).nextState
  const shift = applyAction(spin, { type: 'NUDGE', col: 0, direction: -1 }).nextState
  expect(undoLastAction(spin)).toBe(spin)
  expect(applyAction(shift, { type: 'UNDO' }).nextState).toEqual(spin)
})
