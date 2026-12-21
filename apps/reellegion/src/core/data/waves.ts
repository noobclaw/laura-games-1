import { dailySeedForDate } from '../prng'
import { bases, recruit, synergies } from './units'
import type { ArmySnapshot } from '../state'
export const bosses = [
  { name: 'Rust Battering Ram', skill: 'ram', period: 105, passive: { armor: 0.06 } },
  { name: 'Twin Magma Furnaces', skill: 'eruption', period: 120, passive: { burn: 0.08 } },
  { name: 'Void Gear-Weaver', skill: 'snare', period: 90, passive: { speed: 0.12 } },
  {
    name: 'Shadow Sovereign of Rust',
    skill: 'eclipse',
    period: 54,
    passive: { drain: 0.05, pierce: 0.36, armor: 0.4 },
  },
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
  ['0244163', 650, 210],
  ['04216', 1800, 700],
  ['0224163', 2000, 950],
  ['2441165', 2800, 1450],
  ['00243116', 4200, 2200],
  ['22411563', 6000, 3300],
  ['552461', 12000, 5900],
  ['0206314', 11000, 7900],
  ['0421561', 13500, 10000],
  ['022513', 16000, 13500],
  ['244135', 19000, 17000],
  ['402163', 30000, 26000],
  ['0002351', 27000, 30000],
  ['2423511', 32000, 38000],
  ['02441531', 39000, 47000],
  ['00243351', 48000, 58000],
  ['021531', 90000, 82000],
] as const
export function waveArmy(wave: number, ascension = 0): ArmySnapshot {
  const [formation, hp, atk] = campaign[Math.min(20, wave) - 1]
  const boss = wave % 5 === 0 ? (Math.floor(wave / 5) - 1) % 4 : null
  const passive: Record<string, number> = {}
  if (boss !== null) Object.assign(passive, bosses[boss].passive)
  for (const mod of ascensions.slice(0, ascension))
    for (const [k, v] of Object.entries(mod)) passive[k] = (passive[k] || 0) + v
  const scale = Math.min(1e100, 1.18 ** Math.max(0, wave - 20))
  const waveTrait = [6, 12, 17].includes(wave)
    ? 'ambush'
    : [8, 14, 18].includes(wave)
      ? 'thorns'
      : [4, 11, 16].includes(wave)
        ? 'swarm'
        : undefined
  const soldiers = formation
    .split('')
    .map((id, i) => recruit(bases[+id], 2 - Math.floor(i / 3), (i + 1) % 3))
  return {
    units: soldiers,
    waveTrait,
    synergies: synergies(soldiers),
    relicIds: [],
    coreIds: [],
    decreeIds: [],
    passive,
    boss,
    budget: [Math.round(hp * scale), Math.round(atk * scale)],
  }
}
