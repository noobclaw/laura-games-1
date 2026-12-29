import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync, writeFileSync } from 'node:fs'

export const sdkUrl = 'https://bridge.playgama.com/v2/stable/playgama-bridge.js'
export const schemaUrl = 'https://bridge.playgama.com/v2/stable/schema.json'
export const configName = 'playgama-bridge-config.json'
export const zip = 'dist/reellegion-playgama.zip'
export const sha256 = (file) => createHash('sha256').update(readFileSync(file)).digest('hex')
export const json = (file, value) => writeFileSync(file, JSON.stringify(value, null, 2) + '\n')
export const readJson = (file) => JSON.parse(readFileSync(file, 'utf8'))

// Strict, closed subset of v2 draft-07 used by ReelLegion. Optional platform,
// payment, cross-promotion and remote settings are deliberately not admitted.
function exact(obj, fields) {
  assert(obj && typeof obj === 'object' && !Array.isArray(obj))
  assert.deepEqual(Object.keys(obj).sort(), fields.sort())
}
export function validateConfig(c) {
  exact(c, ['$schema', 'sendAnalyticsEvents', 'advertisement', 'device'])
  assert.equal(c.$schema, schemaUrl)
  assert.equal(c.sendAnalyticsEvents, true)
  assert.deepEqual(c.device, {
    useBuiltInOrientationPopup: false,
    supportedOrientations: ['landscape', 'portrait'],
  })
  const ads = c.advertisement
  exact(ads, [
    'minimumDelayBetweenInterstitial',
    'initialInterstitialDelay',
    'interstitial',
    'rewarded',
  ])
  assert.equal(ads.minimumDelayBetweenInterstitial, 60)
  assert.equal(ads.initialInterstitialDelay, 30)
  for (const [unit, required] of [
    [ads.interstitial, ['wave_clear', 'run_end']],
    [ads.rewarded, ['supply', 'bonus_gold', 'refill', 'double_shards', 'revive']],
  ]) {
    exact(unit, ['disable', 'preloadOnStart', 'placementFallback', 'placements'])
    assert.equal(unit.disable, false)
    assert(Array.isArray(unit.placements))
    const ids = unit.placements.map((p) => {
      exact(p, ['id'])
      assert.equal(typeof p.id, 'string')
      return p.id
    })
    assert.deepEqual(ids.sort(), required.sort())
    for (const key of ['preloadOnStart', 'placementFallback']) {
      assert.equal(typeof unit[key], 'string')
      assert(ids.includes(unit[key]))
    }
  }
}

// Optional independent cross-check with the official v2 schema supplied by QA.
// Only the draft-07 keywords exercised by the closed profile above are needed.
export function checkSchema(value, schema) {
  function visit(v, rule, path) {
    if (rule.$ref) {
      assert(rule.$ref.startsWith('#/definitions/'))
      return visit(v, schema.definitions[rule.$ref.split('/').at(-1)], path)
    }
    const type = Array.isArray(v) ? 'array' : typeof v
    assert.equal(type, rule.type, path)
    if (rule.enum) assert(rule.enum.includes(v), path)
    if (type === 'array') v.forEach((item, i) => visit(item, rule.items, path + '[' + i + ']'))
    if (type === 'object') {
      for (const key of rule.required || []) assert(Object.hasOwn(v, key), path + '.' + key)
      for (const [key, item] of Object.entries(v)) {
        const property =
          rule.properties[key] ||
          Object.entries(rule.patternProperties || {}).find(([regex]) =>
            new RegExp(regex).test(key),
          )?.[1]
        assert(property, path + ' unknown ' + key)
        visit(item, property, path + '.' + key)
      }
    }
  }
  visit(value, schema, 'config')
}
