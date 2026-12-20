import {available} from './game.js'
export function odds(s) {
  const seen=s.p[s.turn].known
  if (seen[0]) return Number(seen[0]==='HEX')
  return (s.q.filter(v=>v==='HEX').length-seen.filter(v=>v==='HEX').length)/seen.filter(v=>!v).length
}
export function choose(s) {
  const side=s.turn, p=s.p[side], foe=s.p[1-side], h=odds(s)
  const gentle=side===1 && s.act===1 && !s.level
  const priorities=[]
  if (p.hp<p.max) priorities.push('HONEY')
  if (h>=.5 && !p.ward) priorities.push('WARD')
  if (h>0 && h<1) priorities.push('LENS','ORACLE')
  if (!gentle && h>=.65) priorities.push('CATALYST')
  if (!gentle && h>=.5 && (foe.hp<=3 || s.q.length>1)) priorities.push('SHACKLES')
  if (h===0 && (foe.hp<=s.power || p.hp<=2)) priorities.push('TRANSMUTE')
  if (p.hp<=2 && !gentle) priorities.push('WILDBREW')
  if (h>0 && h<.5 && s.q.length>2) priorities.push('CORK')
  for (const id of priorities) {
    if (!available(s,side,id)) continue
    const slot=p.bag.indexOf(id)
    if (slot!==-1) return {type:'USE',slot,side}
    const glove=p.bag.indexOf('GLOVE'),take=foe.bag.indexOf(id)
    if (!gentle && glove!==-1 && take!==-1) return {type:'USE',slot:glove,take,side}
  }
  return {type:h>=.5?'FORCE':'DRINK',side}
}
