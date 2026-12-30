export function access(flags,key){
 return !flags.trial||!['web','ios'].includes(flags.platform)||flags.owned||
 ['aurelia','standard','spark','solar','frost','arc','blight','beacon','caldera'].includes(key)||(Number.isInteger(key)&&key>=1&&key<=3)
}
export function transaction(flags,event){
 if(event.type==='status'||(['restore','purchase'].includes(event.type)&&event.verified===true))
  flags.owned=event.verified===true
}
