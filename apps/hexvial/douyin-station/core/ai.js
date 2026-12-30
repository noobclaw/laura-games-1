import {available} from './game.js'

// Only the public tally and this seat's observations enter the decision.
export function odds(s) {
  const seen=s.p[s.turn].known
  if (seen[0]) return Number(seen[0]==='HEX')
  return (s.q.filter(v=>v==='HEX').length-seen.filter(v=>v==='HEX').length)/seen.filter(v=>!v).length
}

// Re-evaluate after each item. This keeps combinations valid after revelations,
// stolen items, queue shifts and reloads without a hidden plan or extra RNG.
export function choose(s) {
  const side=s.turn,p=s.p[side],foe=s.p[1-side],seen=p.known,h=odds(s)
  const pip=side===1 && s.act===1, gentle=pip && !s.level
  const seer=side===1 && s.act===2, smith=side===1 && s.act===3
  const master=side===1 && s.act===4
  const volatile=s.marks[0]==='VOLATILE',star=s.marks[0]==='STAR'
  const uncertain=h>0 && h<1, more=s.q.length>1
  const glove=gentle?-1:p.bag.indexOf('GLOVE')
  function item(id,deny=false) {
    if(!available(s,side,id)) return
    const slot=p.bag.indexOf(id),take=foe.bag.indexOf(id)
    if(glove>=0 && take>=0 && (deny || slot<0)) return {type:'USE',side,slot:glove,take}
    if(slot>=0) return {type:'USE',side,slot}
  }
  const force={type:'FORCE',side},drink={type:'DRINK',side}
  const damage=s.power+Number(volatile)+Number(!!foe.weak)-Number(foe.ward>0)+
    Number(smith && p.hp<=2)+Number(side && s.level>=9 && !s.history.length)+
    Number(!side && s.first && s.relics.includes('glass'))
  const boost=!gentle && item('CATALYST',master)
  const lethal=damage+Number(!!boost)>=foe.hp
  const dig=!seen[0] && seen[1] && more && item('CORK')
  const flip=h===0 && item('TRANSMUTE')
  const chain=!gentle && (more || foe.hp<=3) && item('SHACKLES',master)
  const guard=!p.ward && item('WARD')
  const healItem=item('HONEY')
  const info=uncertain && (item('LENS',seer) || item('ORACLE',seer))

  if(!gentle && h===1 && lethal) return damage>=foe.hp?force:boost
  if(!gentle && dig && !star && !(volatile && h===1)) return dig
  if(!gentle && flip && (lethal || boost || damage>=2 || seer || (master && foe.ward)))
    return flip
  if(pip && healItem) return healItem
  if(pip && guard && (h>=.5 || !gentle)) return guard
  if(seer && info) return info
  if(healItem) return healItem
  const brew=!gentle && item('WILDBREW')
  if(smith && p.hp<=p.max-2 && brew) return brew
  if(info) return info

  // Protect a bonus draw from overflow. A volatile Elixir supplies its own Ward.
  if(star && p.bag.length===8 && guard) return guard
  if(h>=.5) {
    if(chain && (!pip || h>=.75)) return chain
    if(boost && (smith || h>=.65 || (volatile && h>=.5) || (master && lethal))) return boost
    if(guard && s.power===1) return guard
    return force
  }
  if(volatile && h===0) return drink
  if(flip && !gentle && (p.hp<=2 || chain)) return flip
  if(guard && (volatile || master || p.hp<=2)) return guard
  if(uncertain && !star && s.q.length>2 && item('CORK')) return item('CORK')
  if(p.hp===2 && brew) return brew
  return drink
}
