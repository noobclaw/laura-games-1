import { effects } from './data/effects'
import { synergies, type Base } from './data/units'
import type { Tile } from './data/blueprints'
import type { Run } from './state'
import type { createRng } from './prng'

export const paylines = [
  [0, 1, 2],
  [3, 4, 5],
  [6, 7, 8],
  [0, 3, 6],
  [1, 4, 7],
  [2, 5, 8],
  [0, 4, 8],
  [2, 4, 6],
]
const costs = [0, 2, 3, 5, 7, 10, 14]
export function spinCost(count: number, s?: Run) {
  const mod = s ? effects(s) : {}
  if (count === 0 || (count === 1 && mod.secondFree)) return 0
  return Math.max(1, (costs[count] ?? 14 + 5 * (count - 6)) - (mod.discount || 0))
}
export const nudgeCap = (s: Run) => 3 + (effects(s).maxNudge || 0)
// Explicit pricing keeps legacy action logs replayable with their original costs.
export const forgeCost = (s: Run, wild: boolean, pricing?: 'sunforge') =>
  Math.max(2, (pricing === 'sunforge' ? 10 : wild ? 15 : 8) - (effects(s).forgeDiscount || 0))
export const rerollCost = (s: Run, pricing?: 'sunforge') =>
  (pricing === 'sunforge' ? 3 : 2) - (effects(s).reroll || 0)
export function inspectStrip(s: Run, col: number, start = s.offsets[col]) {
  const strip = s.strips[col]
  return Array.from({ length: 5 }, (_, i) => {
    const index = (start + i) % strip.length
    return { index, tile: strip[index] }
  })
}
export function windowAt(s: Run, offsets = s.offsets) {
  return Array.from({ length: 9 }, (_, i) => {
    const col = i % 3,
      strip = s.strips[col],
      at = (offsets[col] + Math.floor(i / 3)) % strip.length
    return {
      index: col * 10 + at,
      tile: s.injected.includes(col * 10 + at) ? ('wild_gear' as const) : strip[at],
    }
  })
}
function symbol(t: Tile) {
  return t.replace(/^gold_/, '') as Base | 'coin' | 'wild_gear'
}
export function evaluateGrid(grid: Tile[], indices = grid.map((_, i) => i), paid: string[] = []) {
  const lines: { id: number; key: string; symbol: Base | 'coin'; gilded: boolean }[] = []
  paylines.forEach((cells, id) => {
    const tiles = cells.map((n) => grid[n])
    const icons = tiles.map(symbol).filter((t) => t !== 'wild_gear')
    const key = id + '-' + cells.map((n) => indices[n]).join('-')
    if (!paid.includes(key) && icons.every((t) => t === icons[0]))
      lines.push({
        id,
        key,
        symbol: icons[0] ?? 'coin',
        gilded: tiles.some((t) => t.startsWith('gold_')),
      })
  })
  const multiplier = lines.length >= 3 ? 2.2 : lines.length === 2 ? 1.5 : 1
  return { lines, multiplier }
}
export function evaluateReel(s: Run, offsets = s.offsets) {
  const cells = windowAt(s, offsets)
  const win = evaluateGrid(
    cells.map((c) => c.tile),
    cells.map((c) => c.index),
    s.paid,
  )
  const mod = effects(s)
  const extra = synergies(s.army).mythril * 0.05 + (win.lines.length >= 2 ? mod.resonance || 0 : 0)
  return { ...win, multiplier: Math.round((win.multiplier + extra) * 100) / 100 }
}
export function computeNudgePreviews(s: Run) {
  const previews = []
  for (let col = 0; col < 3; col++)
    for (const direction of [-1, 1] as const) {
      const offsets = s.offsets.slice(),
        n = s.strips[col].length
      offsets[col] = (offsets[col] - direction + n) % n
      previews.push({ col, direction, offsets, ...evaluateReel(s, offsets) })
    }
  return previews
}
// Only the active spin can inject temporary Wild Gears. A physical line pays once per spin.
export function roll(s: Run, rng: ReturnType<typeof createRng>) {
  s.injected = []
  s.paid = []
  if (s.tutorial === 'spin') {
    s.strips = ['012345', '301524', '014235'].map((seq) =>
      seq
        .split('')
        .map(
          (i) =>
            [
              'aegis_pawn',
              'bolt_marksman',
              'lance_rider',
              'ember_weaver',
              'clockwork_blade',
              'alch_tinker',
            ][+i] as Base,
        ),
    )
    s.offsets = [0, 0, 0]
    s.tutorial = 'nudge'
  } else {
    const mod = effects(s),
      tier = synergies(s.army).mythril
    s.offsets = s.strips.map((strip) => rng.int(strip.length))
    if (mod.sync && rng.next() < mod.sync) {
      const tile = s.strips[0][s.offsets[0]]
      for (const col of [1, 2]) {
        const index = s.strips[col].indexOf(tile)
        if (index >= 0) s.offsets[col] = index
      }
    }
    if (rng.next() < (mod.wild || 0) + 0.045 * tier) s.injected = [windowAt(s)[rng.int(9)].index]
  }
  return evaluateReel(s)
}
