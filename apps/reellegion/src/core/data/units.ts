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
// HP and attack compound. Shield, armor, speed and crit add percentage points per level.
const growth = {
  tank: {
    hpGrowth: 0.28,
    atkGrowth: 0.12,
    shieldGrowth: 0.06,
    armorGrowth: 0.018,
    speedGrowth: 0,
    critGrowth: 0,
  },
  bruiser: {
    hpGrowth: 0.22,
    atkGrowth: 0.16,
    shieldGrowth: 0.035,
    armorGrowth: 0.01,
    speedGrowth: 0,
    critGrowth: 0,
  },
  carry: {
    hpGrowth: 0.11,
    atkGrowth: 0.28,
    shieldGrowth: 0,
    armorGrowth: 0,
    speedGrowth: 0.03,
    critGrowth: 0.015,
  },
  support: {
    hpGrowth: 0.15,
    atkGrowth: 0.24,
    shieldGrowth: 0,
    armorGrowth: 0,
    speedGrowth: 0.03,
    critGrowth: 0.015,
  },
}
// Range in cells, cooldown in simulation ticks.
function stats(
  role: keyof typeof growth,
  hp: number,
  atk: number,
  range: number,
  cooldown: number,
  ...factions: Faction[]
) {
  return { role, ...growth[role], hp, atk, range, cooldown, factions }
}
export const units = {
  aegis_pawn: stats('tank', 180, 15, 1, 31, 'ironwall'),
  bastion_golem: stats('tank', 280, 19, 1, 32, 'ironwall'),
  cinder_zealot: stats('bruiser', 205, 26, 1, 26, 'ironwall', 'ember'),
  bolt_marksman: stats('carry', 92, 21, 5, 28, 'zephyr'),
  gale_volley: stats('carry', 122, 22, 6, 29, 'zephyr'),
  star_cannon: stats('carry', 130, 48, 9, 38, 'zephyr'),
  lance_rider: stats('bruiser', 145, 18, 1.6, 27, 'ironwall', 'zephyr'),
  vanguard_charger: stats('bruiser', 218, 29, 1.6, 25, 'ironwall', 'zephyr'),
  volt_lancer: stats('bruiser', 179, 25, 2, 25, 'ironwall', 'zephyr'),
  ember_weaver: stats('carry', 100, 24, 4, 34, 'ember'),
  sun_cleric: stats('support', 151, 18, 4, 27, 'ember'),
  nova_archmage: stats('carry', 129, 34, 5, 37, 'ember'),
  clockwork_blade: stats('carry', 104, 16, 1, 18, 'zephyr', 'mythril'),
  shade_blink: stats('carry', 143, 28, 1, 18, 'zephyr', 'mythril'),
  twin_reaper: stats('carry', 160, 23, 1.2, 16, 'zephyr', 'mythril'),
  wild_jester: stats('support', 99, 18, 4, 29, 'mythril', 'ember'),
  chaos_harlequin: stats('carry', 134, 26, 5, 28, 'mythril', 'ember'),
  fortune_king: stats('support', 161, 25, 4, 26, 'mythril', 'ember'),
  alch_tinker: stats('support', 120, 19, 3, 29, 'ember', 'mythril'),
  boom_sapper: stats('carry', 157, 28, 3, 30, 'ember', 'mythril'),
  gilded_forger: stats('support', 169, 24, 4, 26, 'ember', 'mythril'),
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
  const stars = 1 + u.starTier * 0.3
  const levels = u.level - 1
  // Leave arithmetic headroom for extreme endless runs and malformed saves.
  const grow = (base: number, bonus: number, rate: number) =>
    Math.min(1e100, (base * stars + bonus) * (1 + rate) ** levels)
  return {
    ...v,
    hp: grow(v.hp, u.bonusHp, v.hpGrowth),
    atk: grow(v.atk, u.bonusAtk, v.atkGrowth),
    shield: levels * v.shieldGrowth,
    armor: Math.min(0.5, levels * v.armorGrowth),
    speed: 1 + levels * v.speedGrowth,
    crit: levels * v.critGrowth,
  }
}
export function synergies(army: Placement[]) {
  const count = { ironwall: 0, ember: 0, zephyr: 0, mythril: 0 }
  for (const u of army) for (const f of units[u.promotionId ?? u.unitId].factions) count[f]++
  for (const f of Object.keys(count) as Faction[]) count[f] = Math.min(3, Math.floor(count[f] / 2))
  return count
}
