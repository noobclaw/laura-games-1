import type { Traits } from './traits'

export const branches = {
  aegis_pawn: ['bastion_golem', 'cinder_zealot'],
  bolt_marksman: ['gale_volley', 'star_cannon'],
  lance_rider: ['vanguard_charger', 'volt_lancer'],
  ember_weaver: ['sun_cleric', 'nova_archmage'],
  clockwork_blade: ['shade_blink', 'twin_reaper'],
  alch_tinker: ['boom_sapper', 'gilded_forger'],
  wild_jester: ['chaos_harlequin', 'fortune_king'],
} as const
export type Base = keyof typeof branches
export type Promotion = (typeof branches)[Base][number]
export type Faction = 'ironwall' | 'ember' | 'zephyr' | 'mythril'
export const bases = Object.keys(branches) as Base[]
// Range in cells, cooldown in simulation ticks.
function stats(hp: number, atk: number, range: number, cooldown: number, ...factions: Faction[]) {
  return { hp, atk, range, cooldown, factions }
}
export const units = {
  aegis_pawn: stats(180, 15, 1, 31, 'ironwall'),
  bastion_golem: stats(280, 19, 1, 32, 'ironwall'),
  cinder_zealot: stats(205, 26, 1, 26, 'ironwall', 'ember'),
  bolt_marksman: stats(92, 21, 5, 28, 'zephyr'),
  gale_volley: stats(122, 22, 6, 29, 'zephyr'),
  star_cannon: stats(130, 48, 9, 38, 'zephyr'),
  lance_rider: stats(145, 18, 1.6, 27, 'ironwall', 'zephyr'),
  vanguard_charger: stats(218, 29, 1.6, 25, 'ironwall', 'zephyr'),
  volt_lancer: stats(179, 25, 2, 25, 'ironwall', 'zephyr'),
  ember_weaver: stats(100, 24, 4, 34, 'ember'),
  sun_cleric: stats(151, 18, 4, 27, 'ember'),
  nova_archmage: stats(129, 34, 5, 37, 'ember'),
  clockwork_blade: stats(104, 16, 1, 18, 'zephyr', 'mythril'),
  shade_blink: stats(143, 28, 1, 18, 'zephyr', 'mythril'),
  twin_reaper: stats(160, 23, 1.2, 16, 'zephyr', 'mythril'),
  wild_jester: stats(99, 18, 4, 29, 'mythril', 'ember'),
  chaos_harlequin: stats(134, 26, 5, 28, 'mythril', 'ember'),
  fortune_king: stats(161, 25, 4, 26, 'mythril', 'ember'),
  alch_tinker: stats(120, 19, 3, 29, 'ember', 'mythril'),
  boom_sapper: stats(157, 28, 3, 30, 'ember', 'mythril'),
  gilded_forger: stats(169, 24, 4, 26, 'ember', 'mythril'),
}
export type Placement = {
  traits?: Traits
  locked?: boolean
  echoOf?: number
  col: number
  row: number
  unitId: Base
  level: number
  promotionId: Promotion | null
  bonusHp: number
  bonusAtk: number
  starTier: number
}
export function recruit(unitId: Base, col = 2, row = 1, starTier = 0): Placement {
  return { unitId, col, row, starTier, level: 1, promotionId: null, bonusHp: 0, bonusAtk: 0 }
}
export function attributes(u: Placement) {
  const v = units[u.promotionId ?? u.unitId]
  const k = 1 + u.starTier * 0.3 + (u.level - 1) * 0.15
  return { ...v, hp: v.hp * k + u.bonusHp, atk: v.atk * k + u.bonusAtk }
}
export function synergies(army: Placement[]) {
  const count = { ironwall: 0, ember: 0, zephyr: 0, mythril: 0 }
  for (const u of army) for (const f of units[u.promotionId ?? u.unitId].factions) count[f]++
  for (const f of Object.keys(count) as Faction[]) count[f] = Math.min(3, Math.floor(count[f] / 2))
  return count
}
