import type { Base } from './units'
export type Tile = Base | 'coin' | 'wild_gear' | `gold_${Base}`
// 406 of 512 stops pay, 262 pay multiple lines. Keep physical stops for nudges.
function guild(
  name: string,
  starter: Base,
  support: Base,
  specialist: Base,
  passive: Record<string, number>,
) {
  const tiles: Record<string, Tile> = {
    A: starter,
    B: support,
    C: specialist,
    G: 'coin',
    W: 'wild_gear',
  }
  const strips = ['CWAABGAB', 'AWBBCGAA', 'AWBBCAGA'].map((row) => Array.from(row, (t) => tiles[t]))
  return { name, starter, passive, strips }
}
export const blueprints = [
  guild('Balanced Warforge', 'aegis_pawn', 'bolt_marksman', 'ember_weaver', { hp: 0.08 }),
  guild('Ironwall Bastion', 'lance_rider', 'aegis_pawn', 'bolt_marksman', { reflect: 0.12 }),
  guild('Sunfire Clerics', 'ember_weaver', 'alch_tinker', 'aegis_pawn', { heal: 0.35 }),
  guild('Zephyr Assassins', 'clockwork_blade', 'bolt_marksman', 'lance_rider', { crit: 0.12 }),
  guild('Gilded Loom', 'alch_tinker', 'aegis_pawn', 'ember_weaver', { coin: 2 }),
  guild('Overdrive Vanguard', 'wild_jester', 'lance_rider', 'clockwork_blade', { jackpot: 5 }),
]
