import { dailySeedForDate } from '../prng'
import { bases, recruit, synergies } from './units'
import type { ArmySnapshot } from '../state'
export const bosses = [
  { name: 'Rust Battering Ram', skill: 'ram', period: 105, passive: { armor: 0.06 } },
  { name: 'Twin Magma Furnaces', skill: 'eruption', period: 120, passive: { burn: 0.08 } },
  { name: 'Void Gear-Weaver', skill: 'snare', period: 90, passive: { speed: 0.12 } },
  { name: 'Shadow Sovereign of Rust', skill: 'eclipse', period: 115, passive: { drain: 0.05 } },
] as const
export const ascensions = [
  { hp: 0.09 },
  { atk: 0.09 },
  { tax: 1 },
  { armor: 0.06 },
  { rage: 0.18 },
  { hp: 0.16 },
  { speed: 0.1 },
  { tax: 1 },
  { crit: 0.14 },
  { rage: 0.32 },
]
export function dailyChallenge(day: string) {
  const seed = dailySeedForDate(day)
  return {
    seed,
    blueprint: seed % 6,
    mutator: ['wild_gear', 'column_sync', 'hot_cast', 'jog', 'crossfire'][(seed >>> 8) % 5],
  }
}
// Formation digits index the seven base classes, front to back.
// Health and attack budgets are shared across the entire formation.
export const campaign = [
  ['2244', 48, 5],
  ['02416', 115, 12],
  ['224163', 185, 20],
  ['0244163', 245, 27],
  ['04216', 378, 40],
  ['0224163', 465, 55],
  ['2441165', 710, 80],
  ['00243116', 1010, 110],
  ['22411563', 1300, 150],
  ['552461', 2300, 264],
  ['0206314', 1930, 215],
  ['0421561', 2600, 295],
  ['022513', 3430, 387],
  ['244135', 4550, 520],
  ['402163', 6280, 690],
  ['0002351', 6800, 740],
  ['2423511', 8300, 930],
  ['02441531', 10010, 1110],
  ['00243351', 12300, 1370],
  ['021531', 18600, 2080],
] as const
export function waveArmy(wave: number, ascension = 0): ArmySnapshot {
  const [formation, hp, atk] = campaign[Math.min(20, wave) - 1]
  const boss = wave % 5 === 0 ? (Math.floor(wave / 5) - 1) % 4 : null
  const passive: Record<string, number> = {}
  if (boss !== null) Object.assign(passive, bosses[boss].passive)
  for (const mod of ascensions.slice(0, ascension))
    for (const [k, v] of Object.entries(mod)) passive[k] = (passive[k] || 0) + v
  // Preserve the opening threat budget. Later waves offset compound growth from fusions.
  const progress = Math.min(1, Math.max(0, (wave - 3) / 17))
  const scale = 36 ** (17 * progress ** 1.3) * (1 + Math.max(0, wave - 20) * 0.11)
  const soldiers = formation
    .split('')
    .map((id, i) => recruit(bases[+id], 2 - Math.floor(i / 3), (i + 1) % 3))
  return {
    units: soldiers,
    synergies: synergies(soldiers),
    relicIds: [],
    coreIds: [],
    decreeIds: [],
    passive,
    boss,
    budget: [Math.round(hp * scale), Math.round(atk * scale)],
  }
}
