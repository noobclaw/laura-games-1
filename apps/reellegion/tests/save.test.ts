import { it, expect } from 'vitest'
import {
  applyAction,
  createState,
  deserializeAndHealSave as load,
  serializeSave as save,
  lockedReplay,
  replayActions,
  dailyChallenge,
  computeStateHash,
  fighter,
  undoLastAction,
  metaTree,
  waveArmy,
  type GameState,
} from '../src/core'

it('recovers from corrupt JSON, nulls, missing fields, and malformed nested structures', () => {
  const log: string[] = []
  expect(load('}{', (m) => log.push(m))).toEqual(createState())
  expect(log).toContain('corrupt_json')
  for (const raw of [
    null,
    [],
    {},
    'null',
    {
      strips: [null, 8, [true]],
      rng: [0, 0, 0, 0],
      army: [{}, null],
      bench: 5,
      undo: [null],
      meta: { nodes: false },
    },
  ]) {
    const s = load(raw)
    expect(s.army).toHaveLength(1)
    expect(applyAction(s, { type: 'SPIN' }).nextState.spins).toBe(1)
  }
})
it('normalizes non-finite, negative and out-of-range fields', () => {
  for (const bad of [Infinity, NaN, -2, '10', null]) {
    const s = load({ wave: 99, ascension: 12, gold: bad, hearts: bad, meta: { shards: bad } })
    expect(s.wave).toBe(20)
    expect(s.ascension).toBe(10)
    expect(Number.isFinite(s.gold) && s.gold >= 0).toBe(true)
    expect(s.meta.shards).toBe(0)
    expect(s.hearts).toBeGreaterThan(0)
  }
  expect(load({ wave: -1, ascension: -1 })).toMatchObject({ wave: 1, ascension: 0 })
  expect(() => load({ schemaVersion: 2 })).toThrow()
})
it('migrates v0 profile fields without losing achievements, receipts or codex', () => {
  const s = load({
    schemaVersion: 0,
    emberShards: 93,
    unlockedNodes: ['coil', 'rack'],
    collection: ['star_cannon'],
    achievements: ['spin'],
    receipts: { x: true },
  })
  expect(s.meta).toMatchObject({
    shards: 93,
    nodes: ['coil', 'rack'],
    codex: ['star_cannon'],
    achievements: ['spin'],
    receipts: { x: true },
  })
  expect(JSON.parse(save(s))).toMatchObject({ schemaVersion: 1, contentVersion: 1 })
})
it('restores wave seven with identical future draws, forge and undo history', () => {
  const initial = { ...createState(83), wave: 7, gold: 50 }
  const s = replayActions(initial, [
    { type: 'SPIN' },
    { type: 'MOVE_UNIT', index: 0, col: 1, row: 2 },
    { type: 'OPEN_SHOP' },
    { type: 'FORGE_REEL_TILE', col: 1, index: 4, symbol: 'wild_gear' },
  ])
  const bought = applyAction(s, { type: 'BUY_RELIC', id: s.offers[0] }).nextState
  const restored = load(save(bought))
  expect(restored).toEqual(bought)
  expect(undoLastAction(restored)).toEqual(s)
  for (const state of [bought, restored]) {
    const future = replayActions(state, [{ type: 'CLOSE_SHOP' }, { type: 'SPIN' }])
    expect(computeStateHash(future)).toBe(
      computeStateHash(replayActions(bought, [{ type: 'CLOSE_SHOP' }, { type: 'SPIN' }])),
    )
  }
})
it('guards duplicate claims, device rollback and inconsistent forward time', () => {
  const day = 86400000,
    t = 20000 * day
  const claim = (s: GameState, timestamp: number, monotonicElapsedMs?: number) =>
    applyAction(s, { type: 'CLAIM_DAILY_CHECKIN', timestamp, monotonicElapsedMs }).nextState
  const first = load(save(claim(createState(), t)))
  expect(claim(first, t + 1)).toBe(first)
  expect(claim(first, t - day * 2)).toBe(first)
  expect(claim(first, t + day * 3, 100)).toBe(first)
  const missed = claim(first, t + day * 3, day * 3)
  expect(missed.meta.checkins).toBe(2)
  expect(missed.meta.shards).toBe(3)
  expect(claim({ ...first, meta: { ...first.meta, lastTimestamp: 0 } }, t).meta.shards).toBe(1)
})
it('locks a reloaded boss fight, rejects input, and awards defeat shards exactly once', () => {
  const original = applyAction({ ...createState(), wave: 20 }, { type: 'START_BATTLE' }).nextState
  const restored = load(save(original))
  expect(lockedReplay(restored)).toEqual(lockedReplay(original))
  for (const type of ['UNDO', 'SPIN', 'OPEN_SHOP', 'START_BATTLE'] as const)
    expect(applyAction(restored, { type }).nextState).toBe(restored)
  expect(applyAction(restored, { type: 'START_RUN', seed: 5 }).nextState).toBe(restored)
  const result = applyAction(restored, { type: 'RESOLVE_BATTLE' }).nextState
  expect(result.phase).toBe('defeat')
  expect(result.meta.shards).toBeGreaterThan(0)
  expect(applyAction(result, { type: 'RESOLVE_BATTLE' }).nextState).toBe(result)
  expect(
    applyAction({ ...restored, meta: result.meta }, { type: 'RESOLVE_BATTLE' }).nextState.meta
      .shards,
  ).toBe(result.meta.shards)
})
it('isolates practice and uses a fixed daily mutator, shop and rolls across accounts', () => {
  const original = createState(19)
  const practice = replayActions(original, [
    { type: 'RESTART_TUTORIAL_PRACTICE' },
    { type: 'SPIN' },
  ])
  expect(load(save(practice))).toEqual(original)
  expect(applyAction(practice, { type: 'EXIT_PRACTICE' }).nextState).toEqual(original)
  const daily = '2026-12-20'
  const challenge = (s: GameState) =>
    replayActions(s, [
      { type: 'START_RUN', seed: s.seed, daily },
      { type: 'SPIN' },
      { type: 'OPEN_SHOP' },
    ])
  const a = challenge(original),
    b = challenge(createState(39, { ...original.meta, nodes: metaTree.map((t) => t[0]) }))
  expect(a.offsets).toEqual(b.offsets)
  expect(a.offers).toEqual(b.offers)
  expect(a.passive).toEqual(b.passive)
  expect(a.seed).not.toBe(dailyChallenge('2026-12-21').seed)
  expect(() => dailyChallenge('2026-02-29')).toThrow()
})
it('offers three decrees on judgments and continues past wave 20', () => {
  const win = (wave: number) =>
    replayActions(
      {
        ...createState(),
        wave,
        endless: wave > 20,
        army: [
          {
            ...fighter('bolt_marksman'),
            bonusHp: 30 * waveArmy(wave).budget![0],
            bonusAtk: waveArmy(wave).budget![0],
          },
        ],
      },
      [{ type: 'START_BATTLE' }, { type: 'RESOLVE_BATTLE' }],
    )
  for (const wave of [5, 10, 15, 25]) {
    const s = win(wave)
    expect(new Set(s.choices).size).toBe(3)
    const next = applyAction(s, { type: 'CHOOSE_DECREE', id: s.choices[0] }).nextState
    expect(next.wave).toBe(wave + 1)
    expect(next.decreeIds).toEqual([s.choices[0]])
  }
  const end = win(20)
  expect(end.phase).toBe('cleared')
  expect(applyAction(end, { type: 'ENTER_ENDLESS' }).nextState).toMatchObject({
    wave: 21,
    endless: true,
  })
  expect(waveArmy(21).budget![0]).toBeGreaterThan(waveArmy(20).budget![0])
})
it('keeps every tutorial checkpoint playable through a save and restores guild strips', () => {
  let s = replayActions(createState(), [{ type: 'START_RUN', seed: 2 }])
  const strips = s.strips
  for (const action of [
    { type: 'SPIN' },
    { type: 'NUDGE', col: 1, direction: -1 },
    { type: 'ABSORB_UNIT', index: 0, target: 0 },
    { type: 'START_BATTLE' },
    { type: 'RESOLVE_BATTLE' },
  ] as const) {
    const restored = load(save(s))
    expect(restored).toEqual(s)
    s = applyAction(restored, action).nextState
  }
  expect(s.strips).toEqual(strips)
  expect(s.wave).toBe(2)
})
it('buys a real unlock once and defers permanent stat changes to next run', () => {
  let s = createState()
  s.meta.shards = 52
  s = applyAction(s, { type: 'BUY_META_NODE', id: 'ironwall' }).nextState
  expect(applyAction(s, { type: 'BUY_META_NODE', id: 'ironwall' }).nextState).toBe(s)
  s = applyAction(s, { type: 'BUY_META_NODE', id: 'pocket' }).nextState
  expect(s.gold).toBe(10)
  const next = applyAction(load(save(s)), { type: 'START_RUN', seed: 10, blueprint: 1 }).nextState
  expect(next.gold).toBe(12)
  expect(next.army[0].unitId).toBe('lance_rider')
})

it('recovers banked M6 XP and preserves high levels, traits and large fusion bonuses on reload', () => {
  const s = createState()
  Object.assign(s.army[0], {
    xp: 39,
    level: 3,
    promotionId: 'bastion_golem',
    traits: { bulwark: 5, chaos: 4 },
    bonusHp: 1e20,
  })
  const upgraded = load(save(s))
  expect(upgraded.army[0]).toEqual({ ...s.army[0], level: 12 })
  expect(load(save(upgraded))).toEqual(upgraded)
})

it('normalizes exponential M7 inheritance on legacy heroes and their undo snapshots', () => {
  const s = createState()
  Object.assign(s.army[0], {
    level: 100,
    xp: 197,
    promotionId: 'bastion_golem',
    bonusHp: 1e26,
    bonusAtk: 1e18,
  })
  const legacy = { ...s, manuals: undefined }
  const migrated = load({ ...legacy, undo: [legacy] })
  expect(migrated.army[0]).toMatchObject({ xp: 197, level: 19, bonusHp: 2400, bonusAtk: 240 })
  expect(migrated.undo[0].army).toEqual(migrated.army)
  expect(load(save(migrated))).toEqual(migrated)
})
