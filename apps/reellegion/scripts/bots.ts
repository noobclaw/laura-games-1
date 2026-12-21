import {
  applyAction,
  createRng,
  createState,
  computeNudgePreviews,
  branches,
  bases,
  manualPrice,
  shrineAt,
  shrineOptions,
  spinCost,
  metaTree,
  emptyMeta,
  forgeCost,
  windowAt,
  cores,
  corePrice,
  relicPrice,
  armySnapshot,
  type Action,
  type Profile,
  type BattleReplay,
  type GameState,
} from '../src/core'

function checkNumbers(value: unknown): void {
  if (typeof value === 'number' && !Number.isFinite(value))
    throw Error('Non-finite simulation value')
  if (value && typeof value === 'object')
    for (const child of Object.values(value)) checkNumbers(child)
}
export type Strategy = 'tall' | 'wide' | 'random'
export function play(seed: number, strategy: Strategy, profile = emptyMeta(), ascension = 0) {
  const greedy = strategy !== 'random'
  const rng = createRng(seed ^ 0x72cb1d)
  let s = createState(seed, profile)
  const wins: number[] = []
  function act(a: Action) {
    const result = applyAction(s, a)
    if (result.nextState === s)
      throw Error(JSON.stringify({ seed, wave: s.wave, phase: s.phase, a }))
    s = result.nextState
    if (!Number.isFinite(s.gold + s.hearts + s.meta.shards) || s.gold < 0) throw Error('economy')
    return result.events
  }
  act({ type: 'START_RUN', seed, tutorial: false, ascension })
  function arrange() {
    while (s.bench.length) {
      // Free a slot for a missing backline rather than keeping six identical frontliners.
      if (greedy && s.army.length >= 6 && !s.army.some((p) => p.unitId === s.bench[0].unitId)) {
        const index = s.army.findIndex(
          (p, i) => i > 0 && !p.xp && s.army.some((q, j) => j < i && q.unitId === p.unitId),
        )
        if (index > 0) {
          act({ type: 'FUSE_ALLY', index, target: 0 })
          if (s.army[0].level >= 3 && !s.army[0].promotionId)
            act({ type: 'CHOOSE_PROMOTION', index: 0, promotionId: branches[s.army[0].unitId][0] })
        }
      }
      const u = s.bench[0],
        ranged = ['bolt_marksman', 'ember_weaver', 'alch_tinker', 'wild_jester'].includes(u.unitId)
      const cells = Array.from({ length: 9 }, (_, i) => ({
        col: Math.floor(i / 3),
        row: (i + 1) % 3,
      })).filter((c) => !s.army.some((p) => p.col === c.col && p.row === c.row))
      const same = s.army.findIndex((p) => p.unitId === u.unitId)
      const open = s.army.length < 6 + (s.passive.army || 0)
      if (open && (greedy ? same < 0 : rng.int(4) !== 0)) {
        const cell = greedy ? cells[ranged ? 0 : cells.length - 1] : cells[rng.int(cells.length)]
        act({ type: 'PLACE_UNIT', index: 0, ...cell })
      } else {
        // Focus a marksman and guard, or distribute XP across the full formation.
        let target = 0
        if (!greedy) target = rng.int(s.army.length)
        else if (strategy === 'wide') {
          const score = (i: number) => s.army[i].xp - Number(s.army[i].unitId === u.unitId) * 3
          for (let i = 1; i < s.army.length; i++) if (score(i) < score(target)) target = i
        } else {
          const carry = s.army.findIndex((p) => p.unitId === 'bolt_marksman')
          if (carry >= 0 && s.army[carry].xp <= s.army[0].xp * 1.6) target = carry
        }
        act({ type: 'ABSORB_UNIT', index: 0, target })
        const p = s.army[target]
        if (p.level >= 3 && !p.promotionId)
          act({
            type: 'CHOOSE_PROMOTION',
            index: target,
            promotionId:
              branches[p.unitId][
                greedy ? Number(['lance_rider', 'alch_tinker'].includes(p.unitId)) : rng.int(2)
              ],
          })
      }
    }
  }
  while (s.phase === 'prepare') {
    const limit = greedy ? 4 : rng.int(5)
    for (let n = 0; n < limit; n++) {
      const cost = spinCost(s.spins, s)
      if (
        s.gold < cost ||
        (greedy &&
          n >= 2 &&
          s.wave > 3 &&
          s.gold - cost < Math.min(30, s.wave * 2) &&
          s.wave % 5 !== 0)
      )
        break
      act({ type: 'SPIN' })
      arrange()
      if (s.nudges) {
        const previews = computeNudgePreviews(s)
        const score = (p: (typeof previews)[number]) =>
          p.multiplier * p.lines.reduce((sum, l) => sum + (l.symbol === 'coin' ? 0.65 : 1), 0)
        const pick = greedy ? previews.sort((a, b) => score(b) - score(a))[0] : previews[rng.int(6)]
        if (greedy ? pick.lines.length > 0 : rng.int(2)) {
          act({ type: 'NUDGE', col: pick.col, direction: pick.direction })
          arrange()
        }
      }
    }
    if (s.gold >= 7 && (greedy || rng.int(2))) {
      act({ type: 'OPEN_SHOP' })
      const priority = [
        'wild_gear',
        'ratchet',
        'flywheel',
        'clutch',
        'jog',
        'column_sync',
        'magnet',
        'prism',
        'regicide',
        'wall',
        'fang',
        'plates',
        'sabre',
        'coal',
        'spring',
        'resonant_anvil',
        'thorn',
        'heart',
        'blood',
        'lens',
        'pike',
        'banner',
        'treasury',
        'bell',
      ]
      const manual = bases.find((id) => s.offers.includes(id))
      const matching =
        manual &&
        s.army.some((u) => u.unitId === manual) &&
        (strategy === 'wide' || manual === 'bolt_marksman' || manual === 'aegis_pawn')
      const choice = greedy
        ? matching
          ? manual
          : priority.find((id) => s.offers.includes(id))
        : s.offers[rng.int(s.offers.length)]
      const col = s.wave % 3
      const tile = windowAt(s).find(
        (t) => Math.floor(t.index / 10) === col && t.tile !== 'wild_gear',
      )
      if (
        greedy &&
        !matching &&
        !choice &&
        tile &&
        s.gold >= forgeCost(s, true, 'sunforge') + 6 &&
        s.strips[col].filter((t) => t === 'wild_gear').length < 2
      ) {
        act({
          type: 'FORGE_REEL_TILE',
          pricing: 'sunforge',
          col,
          index: tile.index % 10,
          symbol: 'wild_gear',
        })
      } else if (
        choice &&
        s.gold >=
          (choice === manual ? manualPrice : choice in cores ? corePrice : relicPrice) +
            (greedy && s.wave % 5 ? 6 : 0)
      ) {
        if (choice === manual) act({ type: 'BUY_MANUAL', id: manual })
        else act({ type: choice in cores ? 'BUY_CORE' : 'BUY_RELIC', id: choice })
      }
      act({ type: 'CLOSE_SHOP' })
    }
    if (!greedy && s.army.length > 1 && rng.int(2)) {
      const [index, target] = rng.sample(
        s.army.map((_, i) => i),
        2,
      )
      act({ type: 'FUSE_ALLY', index, target })
      const i = target - Number(index < target)
      const u = s.army[i]
      if (u.level >= 3 && !u.promotionId)
        act({ type: 'CHOOSE_PROMOTION', index: i, promotionId: branches[u.unitId][rng.int(2)] })
    }
    const w = s.wave
    act({ type: 'START_BATTLE' })
    const replay = act({ type: 'RESOLVE_BATTLE' })[0].replay as BattleReplay
    checkNumbers(replay)
    if (replay.ticks > 1800 || Buffer.byteLength(JSON.stringify(armySnapshot(s))) >= 2048)
      throw Error('Battle contract')
    const { undo, practice, ...current } = s
    checkNumbers(current)
    if (replay.winner === 'left') wins.push(w)
    if ((s as GameState).phase === 'shrine') {
      const available = shrineOptions(s)
        .map((ok, i) => (ok ? i : -1))
        .filter((i) => i >= 0)
      const id = shrineAt(s)
      const preferred = id === 'pawn' || id === 'anvil' ? 1 : 0
      act({
        type: 'VISIT_SHRINE',
        choice: greedy
          ? available.includes(preferred)
            ? preferred
            : 2
          : available[rng.int(available.length)],
      })
      for (const [index, u] of s.army.entries())
        if (u.level >= 3 && !u.promotionId)
          act({ type: 'CHOOSE_PROMOTION', index, promotionId: branches[u.unitId][rng.int(2)] })
    }
    if (s.choices.length) {
      const id = greedy
        ? [
            'anvil',
            'oath',
            'scorch',
            'eclipse',
            'pilgrim',
            'hoard',
            'famine',
            'haste',
            'tithe',
            'fortress',
            'glass',
            'usury',
          ].find((k) => s.choices.includes(k))!
        : s.choices[rng.int(3)]
      act({ type: 'CHOOSE_DECREE', id })
    }
  }
  if (s.phase !== 'cleared' && s.phase !== 'defeat') throw Error('Unresolved campaign')
  return { wins, s }
}
export function simulate(count = 500) {
  return (['tall', 'wide', 'random'] as const).map((strategy) => {
    const wins = Array<number>(21).fill(0)
    let jackpots = 0
    for (let i = 1; i <= count; i++) {
      const run = play(i, strategy)
      for (const w of run.wins) wins[w]++
      jackpots += run.s.jackpots
    }
    return { strategy, wins, jackpots, average: jackpots / count }
  })
}
export function progression() {
  let meta: Profile = emptyMeta()
  const rows = []
  for (let i = 1; i <= 200; i++) {
    const before = meta.shards,
      ascension = Math.min(10, Math.floor((i - 1) / 3))
    let { s } = play(5000 + i, 'tall', meta, ascension)
    const earned = s.meta.shards - before
    for (const [id, cost] of metaTree) {
      if (s.meta.nodes.includes(id)) continue
      if (s.meta.shards < cost) break
      s = applyAction(s, { type: 'BUY_META_NODE', id }).nextState
    }
    meta = s.meta
    rows.push({
      run: i,
      ascension,
      wave: s.wave,
      earned,
      balance: meta.shards,
      nodes: meta.nodes.length,
    })
    if (meta.nodes.length === 24) break
  }
  return rows
}
export function verifyTutorial(seed: number) {
  let s: GameState = createState()
  for (const action of [
    { type: 'START_RUN', seed },
    { type: 'SPIN' },
    { type: 'NUDGE', col: 1, direction: -1 },
    { type: 'ABSORB_UNIT', index: 0, target: 0 },
    { type: 'START_BATTLE' },
    { type: 'RESOLVE_BATTLE' },
  ] as const) {
    const r = applyAction(s, action)
    if (r.nextState === s) return false
    s = r.nextState
    if (action.type === 'SPIN' && s.army.length !== 4) return false
    if (
      action.type === 'NUDGE' &&
      (s.army.length !== 6 || s.bench.length !== 2 || s.bench.some((u) => u.starTier !== 2))
    )
      return false
  }
  return s.wave === 2 && s.hearts === 3
}
