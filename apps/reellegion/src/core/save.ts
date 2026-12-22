import { growthEnabled, storeEnabled } from './channel'
import {
  createState,
  emptyMeta,
  fighter,
  type Snapshot,
  type Profile,
  type GameState,
} from './state'
import { levelAt, shrineAt } from './data/events'
import { maxStacks, traitIds, traitLimit, type Traits } from './data/traits'
import { bases, branches, type Base } from './data/units'
import { blueprints, type Tile } from './data/blueprints'
import { cores } from './data/cores'
import { decrees } from './data/decrees'
import { relics } from './data/relics'
import { dailyChallenge } from './data/waves'
import { permanent } from './data/effects'
import { nudgeCap, computeNudgePreviews } from './reel'
import { createRng } from './prng'

export const SCHEMA_VERSION = 1,
  CONTENT_VERSION = 1
export function serializeSave(state: GameState) {
  const s = state.practice ?? state
  return JSON.stringify({ schemaVersion: SCHEMA_VERSION, contentVersion: CONTENT_VERSION, ...s })
}
type Dict = Record<string, unknown>
const obj = (v: unknown): Dict =>
  v && typeof v === 'object' && !Array.isArray(v) ? (v as Dict) : {}
const list = (v: unknown): unknown[] => (Array.isArray(v) ? v : [])
const num = (v: unknown, d = 0, max = Number.MAX_SAFE_INTEGER, min = 0) =>
  typeof v === 'number' && Number.isFinite(v) ? Math.min(max, Math.max(min, Math.trunc(v))) : d
const strings = (v: unknown, pool?: string[]) => [
  ...new Set(
    list(v).filter((x): x is string => typeof x === 'string' && (!pool || pool.includes(x))),
  ),
]
function healMeta(m: Dict): Profile {
  const meta = emptyMeta()
  meta.themes.push(...strings(m.themes,['sunforge','eclipse']))
  if (m.allBlueprints === true) meta.allBlueprints = true
  if (storeEnabled && m.collectorPass === true) meta.collectorPass = true
  if (growthEnabled) {
    if (m.shortcutBonus === true) meta.shortcutBonus = true
    if (num(m.adCount)) meta.adCount = num(m.adCount)
  }
  if ((m.activeTheme === 'eclipse' || m.activeTheme === 'sunforge') && meta.themes.includes(m.activeTheme))
    meta.activeTheme = m.activeTheme
  meta.shards = num(m.shards ?? m.emberShards)
  meta.nodes = strings(m.nodes ?? m.unlockedNodes ?? m.metaNodes)
  meta.achievements = strings(m.achievements)
  meta.codex = strings(m.codex ?? m.collection)
  meta.lastTimestamp = num(m.lastTimestamp)
  meta.runs = num(m.runs)
  meta.checkins = num(m.checkins)
  for (const [id, v] of Object.entries(obj(m.receipts)))
    if (v === true && id !== '__proto__') meta.receipts[id] = true
  return meta
}
const validTiles: string[] = [...bases, 'wild_gear', 'coin', ...bases.map((id) => 'gold_' + id)]
function healSnapshot(raw: Dict): Snapshot {
  const meta = healMeta({ ...raw, ...obj(raw.meta) })
  const seed = num(raw.seed, 1, Number.MAX_SAFE_INTEGER, Number.MIN_SAFE_INTEGER)
  const guild = num(raw.blueprint, 0, blueprints.length - 1)
  const { undo, practice, ...s } = createState(seed, meta, guild)
  if (typeof raw.daily === 'string') {
    try {
      dailyChallenge(raw.daily)
      s.daily = raw.daily
    } catch {
      /* discard invalid day */
    }
  }
  // Active passives are frozen at run start, even if another node was bought later.
  const allowed = permanent(meta.nodes, guild)
  if (s.daily) s.passive = permanent([], guild)
  else if (raw.passive && typeof raw.passive === 'object') {
    s.passive = {}
    for (const [k, v] of Object.entries(obj(raw.passive)))
      if (typeof v === 'number' && Number.isFinite(v) && v > 0 && v <= allowed[k]) s.passive[k] = v
  }
  s.endless = raw.endless === true
  s.wave = num(raw.wave, 1, s.endless ? 1000000 : 20, s.endless ? 21 : 1)
  s.ascension = num(raw.ascension, 0, 10)
  const rng = list(raw.rng)
  if (rng.length === 4 && rng.every((x) => num(x, -1, 4294967295) === x) && rng.some(Boolean))
    s.rng = rng as typeof s.rng
  if (growthEnabled && raw.revived === true) s.revived = true
  s.gold = num(raw.gold, s.gold)
  s.spins = num(raw.spins, 0, 1000000)
  s.jackpots = num(raw.jackpots)
  s.forged = raw.forged === true
  s.relicIds = strings(raw.relicIds, Object.keys(relics))
  s.coreIds = strings(raw.coreIds, Object.keys(cores))
  if (s.relicIds.includes('magnet')) s.magnetStacks = num(raw.magnetStacks, 0, relics.magnet.magnet)
  if (s.coreIds.includes('consolation')) s.pity = num(raw.pity)
  if (s.coreIds.includes('hot_cast')) s.castProgress = num(raw.castProgress, 0, 2)
  s.crownReady = s.relicIds.includes('crown') && raw.crownReady === true
  s.flameReady = s.coreIds.includes('crossfire') && raw.flameReady === true
  s.decreeIds = strings(raw.decreeIds, Object.keys(decrees))
  for (const base of bases) {
    const rank = num(obj(raw.manuals)[base])
    if (rank) s.manuals[base] = rank
  }
  s.offers = strings(raw.offers, [...bases, ...Object.keys(relics), ...Object.keys(cores)]).filter(
    (id) => !s.coreIds.includes(id) && !s.relicIds.includes(id),
  )
  s.choices = strings(raw.choices, Object.keys(decrees))
  s.extraNudges = shrineAt(s) === 'vault' ? num(raw.extraNudges, 0, 2) : 0
  s.nudges = num(raw.nudges, 1, nudgeCap(s) + (shrineAt(s) === 'pawn' ? 2 : 0) + (growthEnabled ? 2 : 0))
  s.strips = s.strips.map((strip, col) => {
    const tiles = list(list(raw.strips)[col])
    return tiles.length >= 6 &&
      tiles.length <= 8 &&
      tiles.every((t) => typeof t === 'string' && validTiles.includes(t))
      ? (tiles as Tile[])
      : strip
  })
  // M3's one-off training layout could persist after skipping the guided battle.
  const training = ['012345', '301524', '014235'].every(
    (row, col) =>
      s.strips[col].length === 6 &&
      row.split('').every((i, j) => s.strips[col][j] === bases[Number(i)]),
  )
  if (training) s.strips = blueprints[guild].strips.map((strip) => strip.slice())
  s.offsets = s.strips.map((strip, i) => num(list(raw.offsets)[i], 0, strip.length - 1))
  s.paid = training ? [] : strings(raw.paid)
  s.injected = list(raw.injected).filter((x): x is number => num(x, -1, 27) === x)
  function army(v: unknown, bench: boolean) {
    const out: typeof s.army = []
    for (const item of list(v)) {
      const u = obj(item),
        id = u.unitId as Base
      if (!bases.includes(id)) continue
      const col = num(u.col, 2, 3),
        row = num(u.row, 1, 2)
      if (!bench && out.some((x) => x.col === col && x.row === row)) continue
      // Older saves can contain more XP than the former Lv3 display allowed.
      const savedLevel = num(u.level, 1)
      const xp = Math.min(Number.MAX_SAFE_INTEGER, Math.max(num(u.xp), 2 * savedLevel - 3))
      const level = levelAt(xp)
      const promotionId =
        level >= 3 ? (branches[id].find((p) => p === u.promotionId) ?? null) : null
      // Pre-manual saves could have banked exponentially scaled donors.
      const bonus = (v: unknown, legacyLimit: number) => {
        if (typeof v !== 'number' || !Number.isFinite(v)) return 0
        return Math.max(0, raw.manuals === undefined ? Math.min(v, legacyLimit) : v)
      }
      const traits: Traits = {}
      const saved = obj(u.traits)
      for (const key of traitIds) {
        const stacks = num(saved[key], 0, maxStacks)
        if (stacks) traits[key] = stacks
        if (Object.keys(traits).length === traitLimit) break
      }
      out.push({
        ...fighter(id, num(u.starTier, 0, 2)),
        col,
        row,
        level,
        xp,
        promotionId,
        bonusHp: bonus(u.bonusHp, 2400),
        bonusAtk: bonus(u.bonusAtk, 240),
        ...(Object.keys(traits).length ? { traits } : {}),
        ...(typeof u.locked === 'boolean' ? { locked: u.locked } : {}),
      })
    }
    return out
  }
  const placed = army(raw.army, false)
  if (placed.length) s.army = placed.slice(0, 8)
  s.bench = army(raw.bench, true).slice(0, 11)
  if (raw.phase === 'shrine' && shrineAt(s)) s.phase = 'shrine'
  else if (raw.phase === 'combat') {
    s.phase = 'combat'
    s.battleSeed = num(raw.battleSeed, createRng(s.rng).uint32(), 4294967295)
  } else if (raw.phase === 'decree' && s.choices.length === 3) s.phase = 'decree'
  else if (
    (raw.phase === 'cleared' && s.wave === 20) ||
    raw.phase === 'defeat' ||
    raw.phase === 'shop'
  )
    s.phase = raw.phase
  s.hearts = s.phase === 'defeat' ? 0 : num(raw.hearts, 3, 3, 1)
  if (
    s.wave === 1 &&
    s.phase === 'prepare' &&
    !s.army.some((u) => u.level >= 3 && !u.promotionId)
  ) {
    if (raw.tutorial === 'spin' || raw.tutorial === 'battle') s.tutorial = raw.tutorial
    if (raw.tutorial === 'absorb' && s.bench.length) s.tutorial = 'absorb'
    if (
      raw.tutorial === 'nudge' &&
      s.spins &&
      s.nudges &&
      computeNudgePreviews(s)[2].lines.length > 0
    )
      s.tutorial = 'nudge'
  }
  return s
}
export function deserializeAndHealSave(raw: unknown, log?: (reason: string) => void): GameState {
  let parsed = raw
  if (typeof raw === 'string') {
    try {
      parsed = JSON.parse(raw)
    } catch {
      log?.('corrupt_json')
      return createState()
    }
  }
  const data = obj(parsed)
  if (num(data.schemaVersion) > SCHEMA_VERSION || num(data.contentVersion) > CONTENT_VERSION)
    throw new RangeError('Newer save version')
  if (data.schemaVersion === 0) log?.('migrate_v0')
  const root = { ...data, ...obj(data.state) }
  const s: GameState = { ...healSnapshot(root), undo: [], practice: null }
  if (s.phase === 'prepare' || s.phase === 'shop') {
    for (const entry of list(root.undo)) {
      if (
        (obj(entry).phase !== 'prepare' && obj(entry).phase !== 'shop') ||
        !Array.isArray(obj(entry).army)
      )
        continue
      const old = healSnapshot(obj(entry))
      if (
        (old.phase === 'prepare' || old.phase === 'shop') &&
        old.wave === s.wave &&
        old.seed === s.seed &&
        old.spins === s.spins &&
        old.meta.runs === s.meta.runs
      )
        s.undo.push(old)
    }
  }
  if (log && serializeSave(s) !== JSON.stringify(data)) log('normalized')
  return s
}
