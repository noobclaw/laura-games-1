import { cores } from './cores'
import { relics } from './relics'
import { decrees } from './decrees'
import { metaTree } from './metaTree'
import { blueprints } from './blueprints'
export type Effects = Record<string, number>
export type Gear = { relicIds: string[]; coreIds: string[]; decreeIds: string[]; passive: Effects }
export function combine(...parts: Effects[]) {
  const result: Effects = {}
  for (const p of parts) for (const key of Object.keys(p)) result[key] = (result[key] || 0) + p[key]
  return result
}
export function permanent(nodes: string[], guild: number) {
  const p = combine(
    blueprints[guild].passive,
    ...metaTree.filter(([id]) => nodes.includes(id)).map((t) => t[2]),
  )
  delete p.blueprint
  return p
}
export function effects(g: Gear) {
  const table: Record<string, Effects> = { ...cores, ...relics, ...decrees }
  return combine(
    g.passive,
    ...[...g.relicIds, ...g.coreIds, ...g.decreeIds].map((id) => table[id] ?? {}),
  )
}
