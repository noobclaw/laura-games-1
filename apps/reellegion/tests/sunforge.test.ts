import { it, expect } from 'vitest'
import {
  applyAction,
  createState,
  forgeCost,
  rerollCost,
  replayActions,
  serializeSave,
  deserializeAndHealSave,
  type Action,
} from '../src/core'
it('retains legacy prices and opts into Sunforge in replayable actions', () => {
  const state = applyAction(createState(), { type: 'OPEN_SHOP' }).nextState
  expect([forgeCost(state, false), forgeCost(state, true), rerollCost(state)]).toEqual([8, 15, 2])
  for (const symbol of ['aegis_pawn', 'wild_gear'] as const) {
    const action: Action = {
      type: 'FORGE_REEL_TILE',
      symbol,
      index: 0,
      col: 0,
      pricing: 'sunforge',
    }
    const after = replayActions(state, [action])
    expect(after.gold).toBe(0)
    expect(
      replayActions(deserializeAndHealSave(serializeSave(after)), [{ type: 'UNDO' }]).gold,
    ).toBe(10)
  }
  const roll: Action = { type: 'REROLL_SHOP', pricing: 'sunforge' }
  expect(replayActions(state, [roll]).gold).toBe(7)
  const discounted = { ...state, coreIds: ['alloy'], relicIds: ['quartz'] }
  expect(forgeCost(discounted, true, 'sunforge')).toBe(6)
  expect(replayActions(discounted, [roll]).gold).toBe(8)
})
