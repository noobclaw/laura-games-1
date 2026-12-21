import type { Base, Placement } from './units'

export const signature = {
  aegis_pawn: 'bulwark',
  bolt_marksman: 'pierce',
  lance_rider: 'swift',
  ember_weaver: 'scorch',
  clockwork_blade: 'lethal',
  alch_tinker: 'midas',
  wild_jester: 'chaos',
} as const satisfies Record<Base, string>
export type TraitId = (typeof signature)[Base]
export type Traits = Partial<Record<TraitId, number>>
// Per-stack rates shared by combat and the localized inspection panel.
export const traitRates = {
  bulwark: [0.12],
  pierce: [0.18, 0.25],
  swift: [0.14, 0.12],
  scorch: [0.14],
  lethal: [0.14, 0.25],
  midas: [0.15],
  chaos: [0.35, 0.1, 0.12],
} as const satisfies Record<TraitId, readonly number[]>

// Wire order is stable. Each stack count occupies three bits, zero means absent.
export const traitIds = Object.values(signature)
export const maxStacks = 5
export const traitLimit = 5
export function packTraits(traits: Traits = {}) {
  return traitIds.reduce(
    (bits, id, i) => bits | (Math.max(0, Math.min(maxStacks, traits[id] ?? 0)) << (3 * i)),
    0,
  )
}
export function unpackTraits(bits = 0): Traits {
  const traits: Traits = {}
  traitIds.forEach((id, i) => {
    const stacks = Math.min(maxStacks, (bits >> (3 * i)) & 7)
    if (stacks) traits[id] = stacks
  })
  return traits
}

export function imprint(recipient: Placement, donor: Placement, ally: boolean) {
  const traits = { ...recipient.traits }
  const changed = new Set<TraitId>()
  function add(id: TraitId, amount: number) {
    const old = traits[id] ?? 0
    if (!amount || old >= maxStacks || (!old && Object.keys(traits).length >= traitLimit)) return
    traits[id] = Math.min(maxStacks, old + amount)
    changed.add(id)
  }
  add(signature[donor.unitId], 1)
  if (ally) for (const id of traitIds) add(id, donor.traits?.[id] ?? 0)
  return { traits, changed }
}
