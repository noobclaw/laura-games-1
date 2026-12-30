import assert from 'node:assert/strict'
import {access,transaction} from '../src/core/entitlement.js'
for(const platform of ['ios','web','poki','taptap_cn','xhs','233','android']){
 for(const trial of [false,true]){
  const flags={platform,trial,owned:false}
  const locked=trial&&['ios','web'].includes(platform)
  function check(full){
   for(let i=1;i<=12;i++)assert.equal(access(flags,i),i<=3||full)
   for(const k of ['daily','endless','bram','lyra'])assert.equal(access(flags,k),full)
   for(const k of ['aurelia','standard','spark','solar','frost','arc','blight','beacon','caldera'])assert.ok(access(flags,k),k)
   for(const k of ['heroic','mythic','prism','blade','railgun','tempest','cauldron'])assert.equal(access(flags,k),full,k)
  }
  check(!locked)
  transaction(flags,{type:'purchase',verified:false});check(!locked)
  for(let type of ['purchase','restore']){
   transaction(flags,{type,verified:true});check(true)
   transaction(flags,{type:'status',verified:false});check(!locked)
  }
 }
}
console.log('Entitlement matrix passed')
