import type { Manuals } from './data/manuals'
import { createRng, seedFromString, type RngState } from './prng'
import { blueprints, type Tile } from './data/blueprints'
import { permanent, type Gear } from './data/effects'
import { packTraits } from './data/traits'
import { bases, recruit, synergies, type Placement, type Promotion, type Base } from './data/units'

export type ArmySnapshot = Gear & {
  units: Placement[]
  traits?: number[]
  manuals?: number[] // Wire order follows bases, as for formation digits.
  waveTrait?: 'ambush' | 'thorns' | 'swarm'
  synergies: ReturnType<typeof synergies>
  boss: number | null
  budget?: number[]
}
export type Fighter = Placement & { xp: number }
export type Theme = 'classic' | 'sunforge' | 'eclipse'
export type Profile = {
  themes: string[]
  activeTheme: Theme
  collectorPass?: boolean
  allBlueprints?: boolean
  adCount?: number
  shortcutBonus?: boolean
  shards: number
  nodes: string[]
  receipts: Record<string, true>
  achievements: string[]
  codex: string[]
  runs: number
  lastTimestamp: number
  checkins: number
}
export type Run = Gear & {
  seed: number
  rng: RngState
  wave: number
  ascension: number
  endless: boolean
  daily: string | null
  phase: 'prepare' | 'shrine' | 'shop' | 'combat' | 'decree' | 'cleared' | 'defeat'
  blueprint: number
  tutorial: 'spin' | 'nudge' | 'absorb' | 'battle' | null
  gold: number
  revived?: boolean
  hearts: number
  magnetStacks: number
  pity: number
  castProgress: number
  crownReady: boolean
  flameReady: boolean
  spins: number
  extraNudges: number
  nudges: number
  strips: Tile[][]
  offsets: number[]
  injected: number[]
  paid: string[]
  army: Fighter[]
  bench: Fighter[]
  manuals: Manuals
  offers: string[]
  choices: string[]
  battleSeed: number | null
  jackpots: number
  forged: boolean
}
export type Snapshot = Run & { meta: Profile }
export type GameState = Snapshot & { undo: Snapshot[]; practice: GameState | null }
export type Action =
  | {type:'GRANT_IAP'; productId:string; transactionId:string}
  | {type:'RESTORE_ENTITLEMENTS'; productIds:string[]}
  | {type:'SET_THEME'; theme: Theme}
  | {type:'REVIVE_RUN'; receipt?: string}
  | {type:'GRANT_GROWTH'; receipt:string; inRun?:boolean}
  | {type:'GRANT_VIDEO'; receipt:string; slot:'gold'|'refill'|'supply'|'bonus'; amount?:number}
  | {
      type: 'START_RUN'
      seed: number
      blueprint?: number
      ascension?: number
      daily?: string
      tutorial?: boolean
    }
  | {
      type:
        | 'SPIN'
        | 'OPEN_SHOP'
        | 'CLOSE_SHOP'
        | 'UNDO'
        | 'START_BATTLE'
        | 'RESOLVE_BATTLE'
        | 'ENTER_ENDLESS'
        | 'RESTART_TUTORIAL_PRACTICE'
        | 'EXIT_PRACTICE'
    }
  | { type: 'VISIT_SHRINE'; choice: number }
  | { type: 'NUDGE'; col: number; direction: 1 | -1 }
  | { type: 'PLACE_UNIT' | 'MOVE_UNIT'; index: number; col: number; row: number }
  | { type: 'TOGGLE_LOCK_UNIT'; index: number }
  | { type: 'ABSORB_UNIT' | 'FUSE_ALLY'; index: number; target: number }
  | { type: 'ABSORB_ALL_BENCH'; target: number }
  | { type: 'CHOOSE_PROMOTION'; index: number; promotionId: Promotion }
  | { type: 'BUY_MANUAL'; id: Base }
  | { type: 'BUY_CORE' | 'BUY_RELIC' | 'BUY_META_NODE' | 'CHOOSE_DECREE'; id: string }
  | { type: 'REROLL_SHOP'; pricing?: 'sunforge' }
  | {
      type: 'FORGE_REEL_TILE'
      pricing?: 'sunforge'
      col: number
      index: number
      symbol: Base | 'wild_gear'
    }
  | { type: 'CLAIM_DAILY_CHECKIN'; timestamp: number; monotonicElapsedMs?: number }
export type GameEvent = { type: string; [field: string]: unknown }
export const fighter = (unitId: Base, starTier = 0): Fighter => ({
  ...recruit(unitId, 2, 1, starTier),
  xp: 0,
})
export const emptyMeta = (): Profile => ({
  themes: ['classic'],
  activeTheme: 'classic',
  shards: 0,
  nodes: [],
  receipts: {},
  achievements: [],
  codex: [],
  runs: 0,
  lastTimestamp: 0,
  checkins: 0,
})
export function createState(seed = 1, meta = emptyMeta(), blueprint = 0): GameState {
  const guild = blueprints[blueprint],
    passive = permanent(meta.nodes, blueprint)
  return {
    seed,
    rng: createRng(seed).state(),
    meta,
    blueprint,
    passive,
    wave: 1,
    ascension: 0,
    endless: false,
    daily: null,
    phase: 'prepare',
    tutorial: null,
    gold: 10 + (passive.gold || 0),
    hearts: 3,
    magnetStacks: 0,
    pity: 0,
    castProgress: 0,
    crownReady: false,
    flameReady: false,
    spins: 0,
    extraNudges: 0,
    nudges: 1,
    strips: guild.strips.map((r) => r.slice()),
    offsets: [0, 0, 0],
    injected: [],
    paid: [],
    army: [fighter(guild.starter)],
    bench: [],
    offers: [],
    manuals: {},
    choices: [],
    battleSeed: null,
    jackpots: 0,
    forged: false,
    relicIds: passive.relic ? ['sabre'] : [],
    coreIds: [],
    decreeIds: [],
    undo: [],
    practice: null,
  }
}
export function armySnapshot(s: Run): ArmySnapshot {
  const { army, passive, relicIds, decreeIds } = s
  const combat: Record<string, number> = {}
  for (const k of ['hp', 'atk', 'crit', 'shield', 'heal', 'reflect'])
    if (passive[k]) combat[k] = passive[k]
  if (army.some((u) => u.promotionId === 'fortune_king'))
    combat.atk = (combat.atk || 0) + Math.min(0.45, s.gold * 0.005)
  if (s.magnetStacks) {
    combat.hp = (combat.hp || 0) + s.magnetStacks * 0.05
    combat.atk = (combat.atk || 0) + s.magnetStacks * 0.04
  }
  if (s.crownReady) combat.shield = (combat.shield || 0) + 0.18
  if (s.flameReady) combat.flame = 1
  const packed = army.map((u) => packTraits(u.traits))
  return {
    units: army.map(({ xp, traits, locked, ...u }) => u),
    ...(packed.some(Boolean) ? { traits: packed } : {}),
    ...(Object.keys(s.manuals).length ? { manuals: bases.map((id) => s.manuals[id] ?? 0) } : {}),
    synergies: synergies(army),
    passive: combat,
    relicIds: [...relicIds],
    // Reel cores resolve during preparation. Crossfire is already baked into flame.
    coreIds: [],
    decreeIds: [...decreeIds],
    boss: null,
  }
}
export function computeStateHash(state: GameState) {
  return seedFromString(
    JSON.stringify(state, (_, v) => {
      if (!v || typeof v !== 'object' || Array.isArray(v)) return v
      const sorted: Record<string, unknown> = Object.create(null)
      for (const k of Object.keys(v).sort()) sorted[k] = v[k]
      return sorted
    }),
  ).toString(16)
}
