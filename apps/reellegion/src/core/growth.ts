import type { Action, GameState } from './state'
import { spinCost } from './reel'

export type Slot = 'supply'|'gold'|'refill'|'bonus'|'revive'
export const dailyLimit = 12
export function videoCount(receipts: Record<string,true>, day:number){
  return Object.keys(receipts).filter(k=>k.startsWith('video/'+day+'/')).length
}
export function videoKey(s:GameState, slot:Slot,day:number) {
  const {runs,receipts,adCount} = s.meta
  if(s.practice || videoCount(receipts, day)>=dailyLimit) return ''
  const used = (key:string)=>Object.keys(receipts).some(k=>k.startsWith('video/') && k.endsWith('/'+key))
  if(slot==='supply') return 'supply-'+(adCount??0)
  if(!runs) return ''
  if(slot==='revive') return s.phase==='defeat' && !s.revived ? 'revive-'+runs : ''
  if(slot==='bonus'){
    const key = runs+'-'+Number(s.endless)
    return ['defeat','cleared'].includes(s.phase) && !used(key) ? key : ''
  }
  if(slot==='gold' && !(s.phase==='prepare' && s.gold<spinCost(s.spins,s) || s.phase==='shop' && s.gold<7)) return ''
  if(slot==='refill' && (s.phase!=='prepare'||s.nudges!==0)) return ''
  for(let i=0;i<(slot==='gold'?3:2);i++){
    const key=slot+'-'+runs+'-'+i
    if(!used(key)) return key
  }
  return ''
}
export function applyGrowth(s:GameState, a:Extract<Action,{type:'GRANT_GROWTH'|'GRANT_VIDEO'|'REVIVE_RUN'}>) {
  const m=s.meta
  if(s.practice || (a.receipt && m.receipts[a.receipt])) return false
  if(a.type==='GRANT_GROWTH'){
    if(a.receipt==='growth/shortcut' && !m.shortcutBonus) {
      m.shards+=60
      m.shortcutBonus=true
    } else if(/^growth\/share\/\d+\/[12]$/.test(a.receipt)) {
      m.shards+=30
      if(a.inRun && m.runs && s.phase==='prepare'){s.gold+=8;s.nudges++}
    } else return false
  } else {
    if(a.type==='REVIVE_RUN' && (s.phase!=='defeat'||s.revived)) return false
    if(a.receipt){
      const day=Number(a.receipt.split('/')[1])
      const key=videoKey(s,a.type==='REVIVE_RUN'?'revive':a.slot,day)
      if(!key || !Number.isSafeInteger(day) || a.receipt!=='video/'+day+'/'+key) return false
      const count=m.adCount=(m.adCount??0)+1
      if(count===2||count===5) {
        const theme=count===2?'sunforge':'eclipse'
        m.themes=[...new Set([...m.themes, theme])]
        m.activeTheme=theme
        m.shards+=count===2?40:80
      } else if(count===10){ m.allBlueprints=true; m.shards+=150 }
    } else if(a.type!=='REVIVE_RUN') return false
    if(a.type==='REVIVE_RUN'){
      s.revived=true
      s.phase='prepare'
      s.hearts=1
      s.gold+=8
      s.battleSeed=null
    } else if(a.slot==='gold') s.gold+=12
    else if(a.slot==='refill') s.nudges+=2
    else if(a.slot==='supply') m.shards+=30
    else if(a.amount && Number.isSafeInteger(a.amount) && a.amount>0) m.shards+=a.amount
    else return false
  }
  if(a.receipt) m.receipts={...m.receipts,[a.receipt]:true}
  return true
}
