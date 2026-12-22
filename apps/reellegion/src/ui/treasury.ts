import { products } from '../core/data/iap'
import { ios } from '../platform/iosBridge'
import { t } from '../i18n'
import { button as b } from './button'
import { dispatch, state } from './session'

type Product = {id:string;displayName:string;displayPrice:string;owned:boolean}
type Notice =
  | {type:'catalog';products:Product[]}
  | {type:'transaction';productId:string;transactionId:string}
  | {type:'entitlements';productIds:string[];restored:boolean}
  | {type:'pending'|'error'|'cancelled'|'unavailable'}
let catalog:Product[]=[]
const escapeText=(value:string)=>value.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;')

export function listenForPurchases(refresh:()=>void,flash:(text:string)=>void){
  window.addEventListener('reellegion-iap',e=>{
    const info=(e as CustomEvent<Notice>).detail
    const meta=(state.practice??state).meta
    let message=''
    switch(info.type){
      case 'transaction': {
        const {productId,transactionId}=info
        const item=products.find(p=>p.id===productId)
        if(!item || !transactionId) return
        const duplicate=meta.receipts['theme' in item?'owned/'+productId:'tx/'+transactionId]
        if(!duplicate && !dispatch({type:'GRANT_IAP',productId,transactionId})) return flash(t('save'))
        ios('ackIap',transactionId)
        if(!duplicate) message='✓ '+t('shards')+' +'+item.shards
        break
      }
      case 'catalog': catalog=info.products; break
      case 'entitlements': {
        const {productIds}=info
        if(productIds.some(id=>!meta.receipts['owned/'+id]) && !dispatch({type:'RESTORE_ENTITLEMENTS',productIds}))
          return flash(t('save'))
        if(info.restored) message=t('iap.restored',{n:productIds.length})
        break
      }
      case 'pending':case 'error':message=t('iap.'+info.type);break
      default:return
    }
    refresh()
    if(message) flash(message)
  })
}
export function requestPurchase(cmd:string,id:string,flash:(text:string)=>void){
  const sent=cmd==='restore' ? ios('restoreIap') : ios('purchaseIap',id)
  if(!sent) flash(t('iap.preview'))
}
export function treasury(){
  const m=state.meta
  const cards=products.map((item,i)=>{
    const live=catalog.find(p=>p.id===item.id)
    const theme='theme' in item ? item.theme : undefined
    const owned=m.receipts['owned/'+item.id] || live?.owned || theme && m.themes.includes(theme)
    const title=live?.displayName?escapeText(live.displayName):t('iap.name'+i)
    const desc=t(i<2?'iap.skin':i===2?'iap.pack':'iap.repeat',{n:item.shards})
    const glyph=['☀','☾','♛','◆','❖','✦'][i]
    const action=owned ? theme && theme!=='both' && theme!==m.activeTheme ?
      b('theme:'+theme,t('equip'),'mint') : b('', '✓ '+t('iap.owned'),'',true) :
      b('purchase:'+item.id,escapeText(live?.displayPrice||item.price),'gold')
    return '<article><i>'+glyph+'</i><div><strong>'+title+'</strong><small>'+desc+'</small></div>'+action+'</article>'
  }).join('')
  return '<div class="offers">'+cards+'</div><div class="row bottom"><strong>◆ '+m.shards+'</strong>'+
    b('theme:classic',t('classic'),'',m.activeTheme==='classic')+b('restore',t('iap.restore'),'mint')+'</div>'
}
