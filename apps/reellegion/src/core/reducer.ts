import { growthEnabled, storeEnabled } from './channel'
import { grantProduct } from './data/iap'
import { applyGrowth } from './growth'
import { manualPrice } from './data/manuals'
import {
  armySnapshot,
  createState,
  fighter,
  type Action,
  type Snapshot,
  type GameState,
  type GameEvent,
} from './state'
import { createRng } from './prng'
import { simulateBattle } from './battleSim'
import {
  computeNudgePreviews,
  forgeCost,
  rerollCost,
  nudgeCap,
  roll,
  spinCost,
  windowAt,
} from './reel'
import { imprint } from './data/traits'
import { attributes, branches, bases, synergies } from './data/units'

import { cores, corePrice } from './data/cores'
import { relics, relicPrice } from './data/relics'
import { decrees } from './data/decrees'
import { metaTree } from './data/metaTree'
import { effects, permanent } from './data/effects'
import { shrineAt, shrineOptions, visit, levelAt } from './data/events'
import { dailyChallenge, waveArmy } from './data/waves'

function snapshot({ undo, practice, ...s }: GameState): Snapshot {
  return s
}
export function undoLastAction(s: GameState): GameState {
  if (!s.undo.length || !['shop', 'prepare'].includes(s.phase)) return s
  return { ...s.undo[s.undo.length - 1], practice: s.practice, undo: s.undo.slice(0, -1) }
}
export function replayActions(checkpoint: GameState, log: readonly Action[]) {
  return log.reduce((s, a) => applyAction(s, a).nextState, checkpoint)
}
function receipt(s: GameState, id: string, shards = 0) {
  if (s.meta.receipts[id]) return false
  s.meta.receipts = { ...s.meta.receipts, [id]: true }
  s.meta.shards += shards
  return true
}
function unlock(s: GameState, id: string) {
  if (!s.meta.achievements.includes(id) && receipt(s, 'achievement/' + id))
    s.meta.achievements = [...s.meta.achievements, id]
}
function discover(s: GameState, id: string) {
  if (!s.meta.codex.includes(id)) s.meta.codex = [...s.meta.codex, id]
}
export function interest(s: GameState) {
  const m = effects(s)
  return Math.min(
    Math.max(0, 5 + (m.interestCap || 0)),
    Math.floor(s.gold / 10) + (m.interest || 0) + synergies(s.army).mythril,
  )
}
export function lockedReplay(s: GameState) {
  if (s.phase !== 'combat' || s.battleSeed === null) throw new Error('No locked battle')
  return simulateBattle(s.battleSeed, armySnapshot(s), waveArmy(s.wave, s.ascension), {})
}
function nextWave(s: GameState) {
  s.wave++
  s.extraNudges = 0
  s.spins = 0
  s.paid = []
  s.injected = []
  s.offers = []
  s.forged = false
  s.nudges = Math.min(nudgeCap(s), s.nudges + 1 + (effects(s).nudge || 0))
  s.phase = 'prepare'
}
function resolve(s: GameState, events: GameEvent[], rng: ReturnType<typeof createRng>) {
  const battle = lockedReplay(s),
    win = battle.winner === 'left',
    boss = s.wave % 5 === 0
  events.push({ type: 'battle', replay: battle })
  s.crownReady = s.flameReady = false
  s.battleSeed = null
  s.tutorial = null
  const m = effects(s)
  if (win) {
    const bounty =
      6 + Math.floor(s.wave / 5) + (m.bounty || 0) - (battle.initial[1].passive.tax || 0)
    const income = interest(s) * (m.lucky && rng.next() < m.lucky ? 2 : 1)
    s.gold += bounty + income + battle.gold[0]
    events.push({ type: 'income', bounty, interest: income, forged: battle.gold[0] })
    unlock(s, 'first_win')
    if (s.daily) unlock(s, 'daily')
    if (boss) {
      const id = ['ram', 'furnaces', 'weaver', 'sovereign'][s.wave / 5 - 1]
      if (id) unlock(s, id)
      receipt(s, 'milestone/' + s.meta.runs + '/' + s.wave, 2)
    }
  } else {
    s.hearts = boss ? 0 : s.hearts - 1
  }
  if (!s.hearts || (s.wave === 20 && win)) {
    s.phase = win ? 'cleared' : 'defeat'
    if (win && s.hearts === 3) unlock(s, 'perfect')
    if (win && s.hearts === 1) unlock(s, 'survivor')
    if (win && s.ascension) unlock(s, 'ascend')
    if (win && s.ascension === 10) unlock(s, 'apex')
    const base = 4 + (s.endless ? s.wave - 20 : s.wave) + s.ascension + (win ? 5 : 0)
    const shards = storeEnabled && s.meta.collectorPass ? Math.floor(base * 1.5) : base
    if (receipt(s, 'result/' + s.meta.runs + '/' + (s.endless ? 'endless' : 'campaign'), shards))
      events.push({ type: 'shards', shards })
  } else if (win && boss) {
    // Reserve three choices in Endless, rotating out the oldest active decree.
    const retained = s.decreeIds.slice(-9)
    s.choices = rng.sample(
      Object.keys(decrees).filter((id) => !retained.includes(id)),
      3,
    )
    s.phase = 'decree'
  } else {
    nextWave(s)
    if (shrineAt(s)) s.phase = 'shrine'
  }
}
const valid = (i: number, n: number) => Number.isInteger(i) && i >= 0 && i < n
// Events and previews address the recipient after removal of the donor.
export function recipientIndex(action: Extract<Action, { target: number }>) {
  return action.target - Number(action.type === 'FUSE_ALLY' && action.index < action.target)
}
export function applyAction(
  state: GameState,
  a: Action,
): { nextState: GameState; events: GameEvent[] } {
  const events: GameEvent[] = []
  const reject = () => ({ nextState: state, events })
  const done = (nextState: GameState) => ({ nextState, events })
  // These are irreversible. Never allow an older undo frame to roll back a receipt.
  const delivery = {...state, meta:{...state.meta},undo:[]}
  if (!state.practice && storeEnabled) {
    if (a.type==='GRANT_IAP')
      return a.transactionId && grantProduct(delivery.meta,a.productId,a.transactionId) ? done(delivery) : reject()
    if (a.type==='RESTORE_ENTITLEMENTS') {
      let changed=false
      for(const id of a.productIds) if(grantProduct(delivery.meta,id)) changed=true
      return changed ? done(delivery) : reject()
    }
  }
  if(!state.practice && a.type==='SET_THEME'){
    if(!state.meta.themes.includes(a.theme)) return reject()
    delivery.meta.activeTheme=a.theme
    return done(delivery)
  }
  if(growthEnabled && (a.type==='GRANT_GROWTH'||a.type==='GRANT_VIDEO'||a.type==='REVIVE_RUN'))
    return applyGrowth(delivery,a) ? done(delivery) : reject()
  if (state.phase === 'combat' && a.type !== 'RESOLVE_BATTLE') return reject()
  if (a.type === 'UNDO') return done(undoLastAction(state))
  if (a.type === 'EXIT_PRACTICE') return done(state.practice ?? state)
  if (a.type === 'RESTART_TUTORIAL_PRACTICE') {
    const practice = createState()
    practice.practice = state.practice ?? state
    practice.tutorial = 'spin'
    return done(practice)
  }
  const meta = { ...state.meta }
  if (a.type === 'START_RUN') {
    if (state.practice || !Number.isSafeInteger(a.seed) || !valid(a.ascension ?? 0, 11))
      return reject()
    let daily
    try {
      daily = a.daily ? dailyChallenge(a.daily) : null
    } catch {
      return reject()
    }
    const guild = daily?.blueprint ?? a.blueprint ?? 0
    if (
      !valid(guild, 6) ||
      (!daily &&
        guild && !meta.allBlueprints &&
        !metaTree.some(
          ([id, , p]) => 'blueprint' in p && p.blueprint === guild && meta.nodes.includes(id),
        ))
    )
      return reject()
    const tutorial = !daily && (a.tutorial ?? meta.runs === 0)
    meta.runs++
    const start = createState(daily?.seed ?? a.seed, meta, guild)
    if (growthEnabled && meta.shortcutBonus) start.nudges++
    start.ascension = daily ? 0 : (a.ascension ?? 0)
    if (daily) {
      start.passive = permanent([], guild)
      start.gold = 10
      start.relicIds = []
      start.daily = a.daily!
      start.coreIds = [daily.mutator]
    }
    if (tutorial) start.tutorial = 'spin'
    discover(start, start.army[0].unitId)
    return done(start)
  }
  const s: GameState = { ...state, meta, army: state.army.slice(), bench: state.bench.slice() }
  const rng = createRng(s.rng),
    mod = effects(s)
  const prep = s.phase === 'prepare',
    shop = s.phase === 'shop'
  const index = 'index' in a ? a.index : -1
  const unit = s.army[index],
    food = s.bench[index]
  const capacity = 6 + (mod.army || 0)

  if (prep && s.army.some((u) => u.level >= 3 && !u.promotionId) && a.type !== 'CHOOSE_PROMOTION')
    return reject()
  let reversible = true
  function refresh() {
    s.offers = [
      ...rng.sample(
        Object.keys(relics).filter((id) => !s.relicIds.includes(id)),
        3,
      ),
      ...rng.sample(
        Object.keys(cores).filter((id) => !s.coreIds.includes(id)),
        2,
      ),
      ...rng.sample(bases, 1),
    ]
  }
  function reward(win: ReturnType<typeof roll>) {
    const { lines, multiplier } = win
    const beforeGold = s.gold // Spin price has already been paid.
    const payout = { type: 'payout', ...win, cells: windowAt(s), goldGained: 0 }
    events.push(payout)
    if (!lines.length && a.type === 'SPIN') s.gold++
    const over = lines.length >= 3
    if (over) {
      s.jackpots++
      if (s.nudges < nudgeCap(s)) s.nudges++
      s.gold += 3 + (mod.jackpot || 0)
      unlock(s, 'jackpot')
    }
    if (lines.length >= 2) unlock(s, 'resonance')
    if (lines.length >= 2 && mod.crown) {
      s.gold += mod.crown
      s.crownReady = true
    }
    if (mod.crossfire && lines.some((l) => l.id >= 6)) s.flameReady = true
    const charged = a.type === 'SPIN' && lines.length > 0 && s.pity > 0
    if (charged) {
      events.push({ type: 'pity', charges: s.pity })
      s.pity = 0
    } else if (!lines.length && a.type === 'SPIN' && mod.consolation) s.pity++
    const copies = charged ? 2 : 1
    s.paid = s.paid.concat(lines.map((l) => l.key))
    for (const line of lines) {
      const bonus =
        (line.id >= 6 ? mod.diagonal : line.id >= 3 ? mod.vertical : mod.horizontal) || 0
      for (let n = 0; n < copies; n++) {
        if (line.symbol === 'coin') {
          s.gold += Math.round((4 + (mod.coin || 0)) * multiplier * (1 + bonus))
          continue
        }
        const star = over ? 2 : lines.length === 2 || line.gilded ? 1 : 0
        const u = fighter(line.symbol, star)
        const stats = attributes(u)
        const boost = bonus + Math.max(0, multiplier - (over ? 2.2 : lines.length === 2 ? 1.5 : 1))
        u.bonusHp = Math.round(stats.hp * boost)
        u.bonusAtk = Math.round(stats.atk * boost)
        if (s.army.length < capacity) {
          const order = stats.range >= 3 ? [0, 1, 2] : [2, 1, 0]
          const cell = Array.from({ length: 9 }, (_, i) => ({
            col: order[Math.floor(i / 3)],
            row: [0, 2, 1][i % 3],
          })).find((c) => !s.army.some((p) => p.row === c.row && p.col === c.col))!
          s.army.push({ ...u, ...cell })
          events.push({ type: 'summon', line: line.id, index: s.army.length - 1 })
          if (s.army.length === capacity) unlock(s, 'full_army')
        } else if (s.bench.length < 8 + (mod.bench || 0)) s.bench.push(u)
        else s.gold++
        discover(s, line.symbol)
      }
    }
    payout.goldGained = Math.max(0, s.gold - beforeGold)
    return payout
  }
  switch (a.type) {
    case 'VISIT_SHRINE': {
      if (s.phase !== 'shrine' || !valid(a.choice, 3) || !shrineOptions(s)[a.choice])
        return reject()
      const item = visit(s, a.choice)
      if (item && a.choice === 1) {
        discover(s, item)
        unlock(s, 'core')
      }
      events.push({ type: 'shrine', gold: s.gold - state.gold, item })
      s.phase = 'prepare'
      reversible = false
      break
    }
    case 'SPIN': {
      const cost = spinCost(s.spins, s)
      if (!prep || s.gold < cost) return reject()
      s.gold -= cost
      s.spins++
      // A bonus roll advances Hot Cast but never the paid price ladder or another refund.
      for (let attempt = 0; attempt < 2; attempt++) {
        if (mod.hot_cast && ++s.castProgress === mod.hot_cast) {
          s.castProgress = 0
          const candidates: { col: number; index: number; tile: (typeof bases)[number] }[] = []
          s.strips.forEach((strip, col) =>
            strip.forEach((symbol, index) => {
              const tile = bases.find((id) => id === symbol)
              if (tile) candidates.push({ col, index, tile })
            }),
          )
          if (candidates.length) {
            const { col, index, tile } = candidates[rng.int(candidates.length)]
            s.strips = s.strips.map((strip) => strip.slice())
            s.strips[col][index] = `gold_${tile}`
            events.push({ type: 'gild', col, index })
          }
        }
        const win = roll(s, rng)
        const payout = reward(win)
        if (attempt || !win.lines.length || !mod.golden_lever || rng.next() >= mod.golden_lever)
          break
        s.gold += cost
        payout.goldGained += cost
        events.push({ type: 'free_spin', refund: cost })
      }
      if (s.tutorial && s.spins > 1) s.tutorial = s.bench.length ? 'absorb' : 'battle'
      unlock(s, 'spin')
      reversible = false
      break
    }
    case 'NUDGE': {
      if (!prep || !s.spins || !s.nudges) return reject()
      const win = computeNudgePreviews(s).find(
        (p) => p.col === a.col && p.direction === a.direction,
      )
      if (!win) return reject()
      s.nudges--
      s.offsets = win.offsets
      reward(win)
      unlock(s, 'nudge')
      if (s.tutorial) s.tutorial = s.bench.length ? 'absorb' : 'battle'
      break
    }
    case 'MOVE_UNIT':
    case 'PLACE_UNIT': {
      if (
        !prep ||
        !valid(a.col, 4) ||
        !valid(a.row, 3) ||
        !Number.isInteger(index) ||
        s.army.some((u) => u.col === a.col && u.row === a.row)
      )
        return reject()
      if (a.type === 'PLACE_UNIT') {
        if (!food || s.army.length >= capacity) return reject()
        s.bench.splice(index, 1)
        s.army.push({ ...food, col: a.col, row: a.row })
        if (s.army.length === capacity) unlock(s, 'full_army')
      } else {
        if (!unit) return reject()
        s.army[index] = { ...unit, col: a.col, row: a.row }
      }
      break
    }
    case 'TOGGLE_LOCK_UNIT':
      if (!prep || !valid(index, s.army.length)) return reject()
      s.army[index] = { ...unit, locked: !unit.locked }
      break
    case 'ABSORB_ALL_BENCH':
    case 'FUSE_ALLY':
    case 'ABSORB_UNIT': {
      const ally = a.type === 'FUSE_ALLY'
      const source = ally ? s.army : s.bench
      const donorIndex = a.type === 'ABSORB_ALL_BENCH' ? 0 : index
      if (!prep || !valid(donorIndex, source.length) || !valid(a.target, s.army.length))
        return reject()
      if (ally && (index === a.target || source[index].locked)) return reject()
      // One undo point and one promotion choice, even if a batch crosses several levels.
      const count = a.type === 'ABSORB_ALL_BENCH' ? source.length : 1
      const recipient = recipientIndex(a)
      let target = s.army[a.target]
      for (let n = 0; n < count; n++) {
        const [donorUnit] = source.splice(donorIndex, 1)
        const sameClass = target.unitId === donorUnit.unitId
        const { traits, changed } = imprint(target, donorUnit, ally)
        if (s.magnetStacks < mod.magnet) s.magnetStacks++
        if (mod.resonant_anvil) s.gold += mod.resonant_anvil
        // Bound a single transfer so a chain of trained donors cannot compound.
        const donor = attributes(donorUnit)
        const ratio = (sameClass ? 0.65 : 0.5) + (mod.absorb || 0)
        const xp = target.xp + (sameClass ? 2 : 1) + (mod.xp || 0)
        const inherit = (base: number, value: number, threshold: number) => {
          // Full early inheritance, diminishing gains beyond the training threshold.
          const excess = Math.max(0, base / threshold - 1)
          const gain = (Math.min(value, threshold * 2.5) * ratio) / (1 + (4 * excess) ** 3)
          return Math.round((base + gain) * 100) / 100
        }
        target = {
          ...target,
          traits,
          xp,
          level: levelAt(xp),
          bonusHp: inherit(target.bonusHp, donor.hp, 720),
          bonusAtk: inherit(target.bonusAtk, donor.atk, 60),
        }
        for (const trait of changed)
          events.push({ type: 'imprint', target: recipient, trait, stacks: traits[trait] })
      }
      s.army[recipient] = target
      if (target.level >= 3 && !target.promotionId)
        events.push({ type: 'promotion', index: recipient, options: branches[target.unitId] })
      if (s.tutorial) s.tutorial = 'battle'
      unlock(s, 'absorb')
      break
    }
    case 'CHOOSE_PROMOTION':
      if (
        !prep ||
        !unit ||
        unit.level < 3 ||
        unit.promotionId ||
        !branches[unit.unitId].some((id) => id === a.promotionId)
      )
        return reject()
      s.army[index] = { ...unit, promotionId: a.promotionId }
      discover(s, a.promotionId)
      unlock(s, 'promote')
      break
    case 'OPEN_SHOP':
      if (!prep) return reject()
      s.phase = 'shop'
      if (!s.offers.length) refresh()
      break
    case 'CLOSE_SHOP':
      if (!shop) return reject()
      s.phase = 'prepare'
      break
    case 'REROLL_SHOP': {
      const cost = rerollCost(s, a.pricing)
      if (!shop || s.gold < cost) return reject()
      s.gold -= cost
      refresh()
      break
    }
    case 'BUY_MANUAL':
      if (!shop || s.gold < manualPrice || !bases.includes(a.id) || !s.offers.includes(a.id))
        return reject()
      s.gold -= manualPrice
      s.manuals = { ...s.manuals, [a.id]: (s.manuals[a.id] ?? 0) + 1 }
      s.offers = s.offers.filter((id) => id !== a.id)
      break
    case 'BUY_RELIC':
    case 'BUY_CORE': {
      const relic = a.type === 'BUY_RELIC',
        price = relic ? relicPrice : corePrice
      if (
        !shop ||
        s.gold < price ||
        !s.offers.includes(a.id) ||
        !Object.keys(relic ? relics : cores).includes(a.id)
      )
        return reject()
      s.gold -= price
      s.offers = s.offers.filter((id) => id !== a.id)
      if (relic) s.relicIds = s.relicIds.concat(a.id)
      else s.coreIds = s.coreIds.concat(a.id)
      unlock(s, relic ? 'relic' : 'core')
      discover(s, a.id)
      if (s.relicIds.length >= 6) unlock(s, 'collector')
      break
    }
    case 'FORGE_REEL_TILE': {
      const wild = a.symbol === 'wild_gear',
        cost = forgeCost(s, wild, a.pricing)
      if (
        !shop ||
        s.forged ||
        !valid(a.col, 3) ||
        !valid(index, s.strips[a.col].length) ||
        s.gold < cost ||
        (a.symbol !== 'wild_gear' && !bases.includes(a.symbol))
      )
        return reject()
      const tile = a.symbol === 'wild_gear' ? 'wild_gear' : (`gold_${a.symbol}` as const)
      if (s.strips[a.col][index] === tile) return reject()
      s.strips = s.strips.map((strip) => strip.slice())
      s.strips[a.col][index] = tile
      s.forged = true
      s.gold -= cost
      unlock(s, 'forge')
      break
    }
    case 'START_BATTLE':
      if (!prep || !s.army.length) return reject()
      s.phase = 'combat'
      s.tutorial = null
      s.battleSeed = rng.uint32()
      reversible = false
      events.push({ type: 'persist_lock', seed: s.battleSeed })
      break
    case 'RESOLVE_BATTLE':
      if (state.phase !== 'combat') return reject()
      resolve(s, events, rng)
      reversible = false
      break
    case 'CHOOSE_DECREE':
      if (s.phase !== 'decree' || !s.choices.includes(a.id)) return reject()
      s.decreeIds = s.decreeIds
        .filter((id) => id !== a.id)
        .slice(-9)
        .concat(a.id)
      s.choices = []
      unlock(s, 'decree')
      discover(s, a.id)
      nextWave(s)
      reversible = false
      break
    case 'ENTER_ENDLESS':
      if (s.phase !== 'cleared') return reject()
      s.endless = true
      unlock(s, 'endless')
      nextWave(s)
      reversible = false
      break
    case 'CLAIM_DAILY_CHECKIN': {
      const t = a.timestamp,
        day = 86400000,
        elapsed = a.monotonicElapsedMs
      if (
        !Number.isSafeInteger(t) ||
        t <= meta.lastTimestamp ||
        (elapsed !== undefined &&
          (!Number.isSafeInteger(elapsed) ||
            elapsed < 0 ||
            (meta.lastTimestamp > 0 && Math.abs(t - meta.lastTimestamp - elapsed) > day)))
      )
        return reject()
      if (!receipt(s, 'daily/' + Math.floor(t / day), 1 + (meta.checkins % 7))) return reject()
      meta.lastTimestamp = t
      meta.checkins++
      if (meta.checkins >= 7) unlock(s, 'week')
      reversible = false
      break
    }
    case 'BUY_META_NODE': {
      const item = metaTree.find(([id]) => id === a.id)
      if (!item || (meta.allBlueprints && "blueprint" in item[2]) || meta.nodes.includes(a.id) || meta.shards < item[1]) return reject()
      meta.shards -= item[1]
      meta.nodes = meta.nodes.concat(a.id)
      reversible = false
      break
    }
    default:
      return reject()
  }
  if (s.gold >= 50) unlock(s, 'rich')
  s.rng = rng.state()
  s.undo = reversible ? state.undo.concat(snapshot(state)) : []
  return done(s)
}
