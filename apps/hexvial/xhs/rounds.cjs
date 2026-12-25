// Run the exact rules from the delivery bundle outside the UI. Build two real
// checkpoints for Playwright with normal game actions, never by editing HP.
const assert=require('node:assert/strict')
const fs=require('fs')
const source=fs.readFileSync('dist/xhs-minitool/game.js','utf8')
const rules=source.slice(source.indexOf('const ITEMS ='),source.indexOf('function effects('))
function verify(){
  assert.equal(ITEMS.length,10)
  assert.equal(RELICS.length,24)
  function play(mode,seed){
    let s=start({mode,seed,origin:seed,date:'2026-12-22'}),seen=new Set(),lastHit,prior,result,firstStake
    for(let i=0;i<600 && s.phase!=='END';i++){
      seen.add(s.act)
      assert(valid(clone(s)),s.phase)
      let action
      switch(s.phase){
        case 'REVEAL_RACK':action={type:'SHUFFLE'};break
        case 'SHUFFLING':action={type:'DEAL'};break
        case 'PLAYER_TURN':case 'RIVAL_TURN':
          action=choose(s)
          if(s.turn===0 && action.type==='FORCE')prior=clone(s)
          break
        case 'RESOLVING':action={type:'IMPACT'};break
        case 'RELIC_PICK':action={type:'PICK',id:s.offers[0]};break
        case 'STAKE':
          if(!firstStake){firstStake=clone(s);action={type:'STAKE'}}
          else{assert.equal(s.stake,2*firstStake.stake);action={type:'CASH'}}
          break
      }
      const next=apply(s,action).state
      assert.notEqual(next,s)
      if(next.phase==='END' && next.winner===0 && s.turn===0 && s.phase==='RESOLVING' && s.target===1)lastHit=prior
      s=next
    }
    if(s.winner!==0)return
    if(mode==='story' && (!lastHit||s.wins!==4||seen.size!==4))return
    if(mode==='endless' && (!firstStake || s.gold<20))return
    return {seed,acts:[...seen],turns:s.turns,wins:s.wins,stake:s.stake,checkpoint:lastHit||firstStake}
  }
  const results={}
  for(const m of ['story','endless']){
    for(let seed=1;seed<500&&!results[m];seed++)results[m]=play(m,seed)
    assert(results[m])
  }
  process.stdout.write(JSON.stringify(results))
}
const result=require('child_process').execFileSync(process.execPath,['-'],{
  input:rules+'\nconst assert=require("node:assert/strict");('+verify.toString()+')()',encoding:'utf8'
})
module.exports=JSON.parse(result)
