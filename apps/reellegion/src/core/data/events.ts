import { createRng, seedFromString } from '../prng'
import type { Run } from '../state'
import { effects } from './effects'
import { cores } from './cores'
import { bases, type Base } from './units'

export const shrines = ['anvil', 'pawn', 'mirror', 'vault'] as const
// Offer at the start of the next preparation. Independent of spin/shop RNG.
export function shrineAt(s: Run) {
  const i = [4, 8, 14, 18].indexOf(s.wave)
  if (i < 0) return
  return createRng(seedFromString('shrines/' + s.seed)).sample(shrines, 4)[i]
}
function tiles(s: Run) {
  const result: { col: number; index: number; tile: Base }[] = []
  s.strips.forEach((strip, col) =>
    strip.forEach((tile, index) => {
      if (bases.includes(tile as Base)) result.push({ col, index, tile: tile as Base })
    }),
  )
  return result
}
const available = (s: Run) => Object.keys(cores).filter((id) => !s.coreIds.includes(id))
export function shrineOptions(s: Run) {
  switch (shrineAt(s)) {
    case 'anvil':
      return [s.hearts > 1 && tiles(s).length >= 2, true, true]
    case 'pawn':
      return [!!s.relicIds.length, s.gold >= 8 && !!available(s).length, true]
    case 'mirror':
      return [s.gold >= 10 && s.bench.length < 8 + (effects(s).bench || 0), s.gold >= 6, true]
    case 'vault':
      return [true, true, true]
    default:
      return []
  }
}
// Mythic levels cost 4, 8, 12 ... XP. Keep the original awakening and mastery timing.
export const xpForLevel = (level: number) =>
  level > 10 ? 17 + 2 * (level - 10) * (level - 9) : Math.max(0, 2 * level - 3)
export const levelAt = (xp: number) =>
  xp > 17
    ? 10 + Math.floor((Math.sqrt(1 + 2 * (xp - 17)) - 1) / 2)
    : xp >= 3
      ? 3 + Math.floor((xp - 3) / 2)
      : xp >= 1
        ? 2
        : 1
export function visit(s: Run, choice: number) {
  const rng = createRng(seedFromString('offering/' + s.seed + '/' + s.wave))
  switch (shrineAt(s)) {
    case 'anvil':
      if (choice === 0) {
        s.hearts--
        s.strips = s.strips.map((strip) => strip.slice())
        for (const { col, index, tile } of rng.sample(tiles(s), 2))
          s.strips[col][index] = ('gold_' + tile) as `gold_${Base}`
      } else if (choice === 1) s.gold += 12
      break
    case 'pawn':
      if (choice === 0) {
        const sold = s.relicIds[rng.int(s.relicIds.length)]
        s.relicIds = s.relicIds.filter((id) => id !== sold)
        if (sold === 'magnet') s.magnetStacks = 0
        s.gold += 22
        s.nudges += 2
        return sold
      } else if (choice === 1) {
        const [id] = rng.sample(available(s), 1)
        s.gold -= 8
        s.coreIds = s.coreIds.concat(id)
        return id
      }
      break
    case 'mirror':
      if (choice === 0) {
        s.gold -= 10
        s.bench.push({ ...s.army.reduce((a, b) => (b.level > a.level ? b : a)) })
      } else if (choice === 1) {
        s.gold -= 6
        s.army = s.army.map((u) => ({ ...u, xp: u.xp + 1, level: levelAt(u.xp + 1) }))
      } else s.gold += 6
      break
    case 'vault':
      if (choice === 2) s.extraNudges = 2
      else s.gold += choice === 1 ? 10 : rng.int(2) ? 28 : 4
  }
}
