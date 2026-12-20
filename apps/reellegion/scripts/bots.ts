import {
  applyAction,
  createRng,
  createState,
  computeNudgePreviews,
  branches,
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
export function play(seed: number, greedy: boolean, profile = emptyMeta(), ascension = 0) {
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
      const u = s.bench[0],
        ranged = ['bolt_marksman', 'ember_weaver', 'alch_tinker', 'wild_jester'].includes(u.unitId)
      const cells = Array.from({ length: 9 }, (_, i) => ({
        col: Math.floor(i / 3),
        row: (i + 1) % 3,
      })).filter((c) => !s.army.some((p) => p.col === c.col && p.row === c.row))
      const same = s.army.findIndex((p) => p.unitId === u.unitId)
      const open = s.army.length < 6 + (s.passive.army || 0)
      if (open && (greedy ? same < 0 && s.army.length < 5 : rng.int(4) !== 0)) {
        const cell = greedy ? cells[ranged ? 0 : cells.length - 1] : cells[rng.int(cells.length)]
        act({ type: 'PLACE_UNIT', index: 0, ...cell })
      } else {
        const carry = s.army.findIndex((p) => p.unitId === 'bolt_marksman')
        const healer = s.army.findIndex((p) => p.unitId === 'ember_weaver' && !p.promotionId)
        const target = greedy
          ? healer >= 0 && s.army[0].xp >= 2
            ? healer
            : carry >= 0 && s.army[0].xp >= 3 && s.army[carry].xp < s.army[0].xp * 1.7
              ? carry
              : 0
          : rng.int(s.army.length)
        act({ type: 'ABSORB_UNIT', index: 0, target })
        const p = s.army[target]
        if (p.level === 3 && !p.promotionId)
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
    const limit = greedy ? 4 : 1 + rng.int(5)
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
      const choice = greedy
        ? priority.find((id) => s.offers.includes(id))
        : s.offers[rng.int(s.offers.length)]
      const col = s.wave % 3
      const tile = windowAt(s).find(
        (t) => Math.floor(t.index / 10) === col && t.tile !== 'wild_gear',
      )
      if (
        greedy &&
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
        s.gold >= (choice in cores ? corePrice : relicPrice) + (greedy && s.wave % 5 ? 6 : 0)
      ) {
        act({ type: choice in cores ? 'BUY_CORE' : 'BUY_RELIC', id: choice })
      }
      act({ type: 'CLOSE_SHOP' })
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
        if (u.level === 3 && !u.promotionId)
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
  return [true, false].map((greedy) => {
    const wins = Array<number>(21).fill(0)
    let jackpots = 0
    for (let i = 1; i <= count; i++) {
      const run = play(i, greedy)
      for (const w of run.wins) wins[w]++
      jackpots += run.s.jackpots
    }
    return { greedy, wins, jackpots, average: jackpots / count }
  })
}
export function progression() {
  let meta: Profile = emptyMeta()
  const rows = []
  for (let i = 1; i <= 200; i++) {
    const before = meta.shards,
      ascension = Math.min(10, Math.floor((i - 1) / 3))
    let { s } = play(5000 + i, true, meta, ascension)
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
