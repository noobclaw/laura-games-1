import { bases, type Base } from './units'
export type Tile = Base | 'coin' | 'wild_gear' | `gold_${Base}`
function guild(name: string, starter: Base, passive: Record<string, number>, ...rows: string[]) {
  const tiles: Tile[] = [...bases, 'coin', 'wild_gear']
  return { name, starter, passive, strips: rows.map((s) => s.split('').map((i) => tiles[+i])) }
}
export const blueprints = [
  guild('Balanced Warforge', 'aegis_pawn', { hp: 0.08 }, '00123456', '11234560', '33245601'),
  guild('Ironwall Bastion', 'lance_rider', { reflect: 0.12 }, '0026120', '2201306', '0260210'),
  guild('Sunfire Clerics', 'ember_weaver', { heal: 0.35 }, '330516', '530365', '033156'),
  guild('Zephyr Assassins', 'clockwork_blade', { crit: 0.12 }, '414260', '214416', '142641'),
  guild('Gilded Loom', 'alch_tinker', { coin: 2 }, '665013', '563620', '615364'),
  guild('Overdrive Gambler', 'bolt_marksman', { jackpot: 5 }, '71234506', '12345076', '45670123'),
]
