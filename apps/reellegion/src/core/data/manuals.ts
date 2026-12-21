import type { Base } from './units'

export const manualPrice = 7
export const manualPower = 0.18
export type Manuals = Partial<Record<Base, number>>

// Each rank applies to the original lineage, including both promotions and echoes.
export function manualPerks(base: Base, rank: number) {
  return {
    stun: base === 'aegis_pawn' ? rank * 0.08 : 0,
    shield: base === 'aegis_pawn' ? rank * 0.08 : 0,
    speed: base === 'bolt_marksman' ? rank * 0.1 : 0,
    chill: base === 'bolt_marksman' && rank > 0,
    lifesteal: rank * (base === 'lance_rider' ? 0.1 : base === 'wild_jester' ? 0.08 : 0),
    move: base === 'lance_rider' ? rank * 0.08 : 0,
    potency: base === 'ember_weaver' ? rank * 0.2 : 0,
    crit: base === 'clockwork_blade' || base === 'wild_jester' ? rank * 0.08 : 0,
    poison: base === 'clockwork_blade' || base === 'alch_tinker' ? rank : 0,
    bounty: base === 'alch_tinker' ? rank * 0.25 : 0,
  }
}
