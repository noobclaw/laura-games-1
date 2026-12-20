import {apply,start} from '../src/core/game.js'
import {choose} from '../src/core/ai.js'
import assert from 'node:assert/strict'
export function simulate(act,smart) {
  let wins=0
  for(let seed=1;seed<=500;seed++) {
    let s=start({act,seed:seed*10687})
    let k=seed
    for(let step=0;step<800;step++) {
      if(s.phase==='END'||s.phase==='RELIC_PICK') break
      let a={type:{REVEAL_RACK:'SHUFFLE',SHUFFLING:'DEAL',RESOLVING:'IMPACT'}[s.phase]}
      if(!a.type) {
        if(s.turn||smart) a=choose(s)
        else {
          k=(Math.imul(k,1664525)+1013904223)>>>0
          a={type:k>=2147483648?'DRINK':'FORCE'}
        }
      }
      const next=apply(s,a).state
      assert.notEqual(next,s)
      s=next
    }
    assert.ok(s.winner===1||s.winner===0,'deadlock')
    wins+=Number(!s.winner)
  }
  return wins/5
}
export function curves() {
  return [1,2,3,4].map(a=>[simulate(a,false),simulate(a,true)])
}
