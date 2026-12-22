import { describe, expect, it } from 'vitest'
import {
  applyAction,
  createState,
  deserializeAndHealSave,
  serializeSave,
  type GameState,
  type Action,
} from '../src/core'
import { products } from '../src/core/data/iap'
import { videoKey } from '../src/core/growth'

const act = (s: GameState, a: Action) => applyAction(s, a).nextState
const reload = (s: GameState) => deserializeAndHealSave(serializeSave(s))
const sku = (name: string) => 'com.laura.reellegion.' + name
const purchase = (name: string, transactionId = '1'): Action => ({
  type: 'GRANT_IAP',
  productId: sku(name),
  transactionId,
})
const restore = (names: string[]): Action => ({
  type: 'RESTORE_ENTITLEMENTS',
  productIds: names.map(sku),
})
function lose(s: GameState) {
  const run = act(s, { type: 'START_RUN', seed: 614, tutorial: false })
  run.wave = 20
  const defeat = act(act(run, { type: 'START_BATTLE' }), { type: 'RESOLVE_BATTLE' })
  expect(defeat.phase).toBe('defeat')
  return defeat
}

describe('store delivery and restoration', () => {
  it.each([
    ['sunforge', 40],
    ['eclipse', 80],
  ] as const)('owns %s once across transactions', (theme, shards) => {
    const name = 'theme_' + theme
    const original = createState()
    const s = reload(act(original, purchase(name)))
    expect(s.meta).toMatchObject({ themes: ['classic', theme], activeTheme: theme, shards })
    expect(s.meta.receipts).toEqual({ ['owned/' + sku(name)]: true })
    expect(original.meta.shards).toBe(0)
    expect(act(s, purchase(name, '2'))).toBe(s)
    expect(act(s, restore([name]))).toBe(s)
    expect(act(s, { type: 'START_RUN', seed: 2, blueprint: 1 })).toBe(s)
  })
  it.each([100, 350, 900])('grants %i shards once per distinct transaction', (n) => {
    const name = 'shards_' + n
    const s = reload(act(createState(), purchase(name)))
    expect(s.meta.shards).toBe(n)
    expect(act(s, purchase(name))).toBe(s)
    expect(act(s, restore([name]))).toBe(s)
    const again = act(s, purchase(name, '2'))
    expect(again.meta).toMatchObject({
      shards: 2 * n,
      themes: ['classic'],
      receipts: { 'tx/1': true, 'tx/2': true },
    })
    expect(act(again, purchase('shards_350', '2'))).toBe(again)
  })
  it('rejects unknown products and invalid transaction IDs', () => {
    const s = createState()
    expect(products).toHaveLength(6)
    for (const action of [
      purchase('unknown'),
      purchase('founders_bundle', ' '),
      purchase('shards_100', ''),
    ])
      expect(act(s, action)).toBe(s)
  })
  it.each([false, true])(
    'unlocks six blueprints, both themes and +50% result shards (restore=%s)',
    (restoring) => {
      const name = 'founders_bundle'
      const bonus = restoring ? 0 : 250
      const s = reload(act(createState(), restoring ? restore([name]) : purchase(name)))
      expect(s.meta).toMatchObject({
        themes: ['classic', 'sunforge', 'eclipse'],
        activeTheme: restoring ? 'classic' : 'eclipse',
        allBlueprints: true,
        collectorPass: true,
        shards: bonus,
      })
      for (let blueprint = 0; blueprint < 6; blueprint++) {
        const run = act(s, { type: 'START_RUN', seed: 31, blueprint })
        expect(run).not.toBe(s)
        expect(run.blueprint).toBe(blueprint)
      }
      expect(act(s, purchase(name, 'redelivery'))).toBe(s)
      expect(act(s, restore([name]))).toBe(s)
      expect(lose(createState()).meta.shards).toBe(24)
      expect(lose(s).meta.shards).toBe(bonus + 36)
    },
  )
  it('restores only permanents on a new device and never reissues bonuses', () => {
    const all = products.map((p) => p.id)
    const action: Action = { type: 'RESTORE_ENTITLEMENTS', productIds: [...all, ...all, 'unknown'] }
    const owned = reload(act(act(createState(), purchase('theme_sunforge')), action))
    expect(owned.meta.shards).toBe(40)
    expect(Object.keys(owned.meta.receipts).sort()).toEqual(
      ['founders_bundle', 'theme_eclipse', 'theme_sunforge'].map((name) => 'owned/' + sku(name)),
    )
    expect(act(owned, action)).toBe(owned)
    const skins = act(createState(), restore(['theme_eclipse', 'theme_sunforge']))
    expect(skins.meta.shards).toBe(0)
    expect(skins.meta.themes).toEqual(['classic', 'eclipse', 'sunforge'])
    expect(skins.meta.collectorPass).toBeUndefined()
  })
  it('equips only owned themes and persists all three selections', () => {
    let s = createState()
    expect(act(s, { type: 'SET_THEME', theme: 'eclipse' })).toBe(s)
    s = act(s, purchase('founders_bundle'))
    for (const theme of ['sunforge', 'eclipse', 'classic'] as const) {
      s = reload(act(s, { type: 'SET_THEME', theme }))
      expect(s.meta.activeTheme).toBe(theme)
      expect(s.meta.shards).toBe(250)
    }
  })
})

describe('rewarded runs', () => {
  it('revives on the defeated wave with one heart and 8G exactly once per run', () => {
    const defeated = lose(createState())
    const revive: Action = { type: 'REVIVE_RUN', receipt: 'video/100/revive-1' }
    const fresh = createState()
    expect(act(fresh, revive)).toBe(fresh)
    const s = reload(act(defeated, revive))
    expect(s).toMatchObject({
      phase: 'prepare',
      hearts: 1,
      wave: 20,
      gold: defeated.gold + 8,
      revived: true,
      battleSeed: null,
      undo: [],
    })
    expect(s.meta.adCount).toBe(1)
    expect(s.meta.receipts['video/100/revive-1']).toBe(true)
    expect(act(s, revive)).toBe(s)
    const again = act(act(s, { type: 'START_BATTLE' }), { type: 'RESOLVE_BATTLE' })
    expect(again.phase).toBe('defeat')
    expect(again.meta.shards).toBe(defeated.meta.shards)
    expect(act(again, { type: 'REVIVE_RUN', receipt: 'video/101/revive-1' })).toBe(again)
    expect(act(again, { type: 'REVIVE_RUN' })).toBe(again)
    const next = lose(again)
    expect(act(next, { type: 'REVIVE_RUN', receipt: 'video/101/revive-2' }).hearts).toBe(1)
  })
  it('counts receipts once, awards milestones once, and resets the cap next UTC day', () => {
    let s = createState()
    for (let i = 0; i < 12; i++) {
      const ad: Action = { type: 'GRANT_VIDEO', slot: 'supply', receipt: 'video/100/supply-' + i }
      s = reload(act(s, ad))
      expect(s.meta.adCount).toBe(i + 1)
      expect(act(s, ad)).toBe(s)
    }
    expect(s.meta).toMatchObject({
      shards: 12 * 30 + 40 + 80 + 150,
      themes: ['classic', 'sunforge', 'eclipse'],
      allBlueprints: true,
    })
    expect(videoKey(s, 'supply', 100)).toBe('')
    expect(act(s, { type: 'GRANT_VIDEO', slot: 'supply', receipt: 'video/100/supply-12' })).toBe(s)
    expect(
      act(s, { type: 'GRANT_VIDEO', slot: 'supply', receipt: 'video/101/supply-12' }).meta.shards,
    ).toBe(s.meta.shards + 30)
  })
})
