import assert from 'node:assert/strict'
import {isGrandfatheredVersion, isLocked, canPlayMode, canAdvanceAct, normalizeStoreState} from '../src/core/entitlement.js'

let checks = 0
function check(actual, expected, description) {
  assert.deepStrictEqual(actual, expected, description)
  checks++
}

for (const version of ['1.0', '1.0.0', '1.1', '1.1.0', '601', 801, '899', 1])
  check(isGrandfatheredVersion(version), true, 'paid version ' + version)
for (const version of [null, undefined, '', '0', 0, -1, '900', 901, '901', '1.2.0', '801x', '1e2', 2.5, true, 'garbage'])
  check(isGrandfatheredVersion(version), false, 'invalid or free version ' + version)

for (const [trial, owned, locked] of [[true,false,true], [true,true,false], [false,false,false], [false,true,false]]) {
  check(isLocked(trial, owned), locked, 'lock')
  check(canPlayMode(trial, owned, 'story'), true, 'story always playable')
  check(canPlayMode(trial, owned, 'daily'), !locked, 'daily')
  check(canPlayMode(trial, owned, 'endless'), !locked, 'endless')
  check(canAdvanceAct(trial, owned, 0), true, 'start Act 1')
  check(canAdvanceAct(trial, owned, 1), !locked, 'Act 1 gate')
  check(canAdvanceAct(trial, owned, 3), !locked, 'Act 3 gate')
  check(canAdvanceAct(trial, owned, 4), false, 'end of story')
}

const initial = Object.freeze({entitled:false, grandfathered:false, price:'', busy:false, event:''})
const loading = normalizeStoreState(initial, {busy:true, price:'€3.99', extra:123})
check(loading, {...initial, busy:true, price:'€3.99'}, 'partial update')
check(normalizeStoreState(loading, {entitled:'true', grandfathered:1, busy:0, price:[], event:{}}), loading, 'reject wrong types')
check(normalizeStoreState(initial, null), initial, 'ignore malformed message')
check(normalizeStoreState(undefined, {}), initial, 'safe defaults')
const owned = normalizeStoreState(loading, {entitled:true, busy:false, event:'purchased'})
check(owned, {...initial, entitled:true, price:'€3.99', event:'purchased'}, 'purchase completed')
check(normalizeStoreState(owned, {entitled:false, event:''}), {...initial, price:'€3.99'}, 'revoked')
check(normalizeStoreState(initial, {grandfathered:true, entitled:true}), {...initial, grandfathered:true, entitled:true}, 'legacy buyer')
check(loading.busy, true, 'previous state unchanged')
console.log('PASS entitlement:', checks, 'assertions')
