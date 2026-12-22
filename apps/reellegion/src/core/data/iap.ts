import type { Profile } from '../state'

export const products = [
  { id:'com.laura.reellegion.theme_sunforge', price:'$1.99', shards:40, theme:'sunforge' },
  { id:'com.laura.reellegion.theme_eclipse', price:'$2.99', shards:80, theme:'eclipse' },
  { id:'com.laura.reellegion.founders_bundle', price:'$9.99', shards:250, theme:'both' },
  { id:'com.laura.reellegion.shards_100', price:'$0.99', shards:100 },
  { id:'com.laura.reellegion.shards_350', price:'$2.99', shards:350 },
  { id:'com.laura.reellegion.shards_900', price:'$6.99', shards:900 },
] as const
export function grantProduct(meta: Profile, id: string, transactionId?: string) {
  const product = products.find(p=>p.id===id)
  const restoring = transactionId === undefined
  if (!product || (!restoring && !transactionId?.trim())) return false
  const permanent = 'theme' in product
  if (restoring && !permanent) return false
  const key = permanent ? 'owned/'+id : 'tx/'+transactionId
  if (meta.receipts[key]) return false
  meta.receipts = {...meta.receipts,[key]:true}
  if (!restoring) meta.shards += product.shards
  if (permanent) {
    const both = product.theme==='both'
    if (both) meta.collectorPass = meta.allBlueprints = true
    meta.themes = [...new Set([...meta.themes,...(both ? ['sunforge','eclipse'] : [product.theme])])]
    if(!restoring) meta.activeTheme = product.theme==='both'?'eclipse':product.theme
  }
  return true
}
