// Only served from Playwright routes. Nothing in tools is copied to staging.
import {ds,ad,root} from './browser_233.mjs'
import fs from 'node:fs'
import {randomUUID} from 'node:crypto'
export async function intercept(page,mode){
  const options={mode,inside:!['outside','guest'].includes(mode),rank:17}
  const type='application/javascript'
  const respond=body=>r=>r.fulfill({contentType:type,body})
  if(mode==='blocked'){
    for(const url of [ds,ad]) await page.route(url,r=>r.abort('blockedbyclient'))
    return
  }
  await page.route('**/config.js',respond('window.game233='+JSON.stringify({
    gameId:'1',cpId:'1',appKey:randomUUID(),gamePackageName:'local.invalid',leaderboardId:String(options.rank)
  })))
  await page.route('https://avatar.invalid/test.webp',r=>r.fulfill({contentType:'image/webp',body:fs.readFileSync(root+'art/boss1.webp')}))
  await page.route(ds,respond('('+client.toString()+')('+JSON.stringify(options)+')'))
  await page.route(ad,respond('('+ads.toString()+')('+JSON.stringify(options)+')'))
}
function client({mode,inside}){
  const calls=window.calls=[]
  const info={uid:2,userName:'月影炼金师',userIcon:'http://avatar.invalid/test.webp'}
  const restored=mode==='restored'
  let logged=restored,play={allowed:true},listener
  const state=()=>JSON.parse(localStorage.getItem('hexvial.233.ad.v1'))
  const set=Storage.prototype.setItem
  window.host={
    failWrites(on){Storage.prototype.setItem=on?()=>{throw new DOMException('quota','QuotaExceededError')}:set},
    status(reason){
      play=reason?{allowed:false,reason}:{allowed:true}
      listener(play)
    },
    fault(){
      try{window.closeLoadingGame()}catch(error){
        window.dispatchEvent(new ErrorEvent('error',{message:error.message,error,filename:location.href,lineno:1}))
      }
    }
  }
  const props=[
    {propsId:'one',propsCode:'gold_coin',quantity:7,status:'PENDING'},
    {propsId:'one',propsCode:'gold_coin',quantity:7,status:'PENDING'},
    {propsId:'two',propsCode:'22',quantity:6,status:'CLAIMING'},
    ...[null,0,-1,1.5,Number.MAX_SAFE_INTEGER].map((quantity,i)=>({propsId:'bad'+i,quantity,propsCode:'gold_coin',status:'PENDING'})),
    {propsId:'badCode',propsCode:'invalid',quantity:20,status:'PENDING'}
  ]
  window['233DS']={
    onPlayStatusChange(cb){calls.push(['listen']);listener=cb},
    async init(o){
      calls.push(['init',Object.keys(o).sort(),o.gameId])
      if(mode==='limited') window.host.status('PLAY_TIME_CHECK_PENDING')
      return {platform:inside?'inside':'outside',canAutoLogin:inside}
    },
    getPlayStatus(){calls.push(['check']);return play},
    getUserInfo(){calls.push(['restore']);return mode==='guest'?{uid:3}:logged?info:null},
    async login(){calls.push(['login']);logged=true;return {status:'success',userInfo:info}},
    async fetchUserInfo(){
      calls.push(['fetch'])
      if(mode==='guest') return {status:'success',authorization:{userInfo:{nickname:'星河'}}}
      return {status:'success',userInfo:{userName:null,userIcon:null}}
    },
    async getParticipableInfo(){calls.push(['info']);return {jumpType:2,jumpUrl:'https://example.invalid'}},
    async openActivity(){calls.push(['activity'])},
    async getPendingRewards(){calls.push(['pending']);return mode==='publisher'?props:[]},
    async updatePropsStatus(id,s){calls.push([s,id,state().gold]);return true},
    async checkPropsClaiming(id){calls.push(['recover',id]);return true},
    openCreatorInfo(){calls.push(['creator'])},
    openLeaderboard:restored?undefined:id=>calls.push(['rank',id]),
    async getLeaderboardData(o){calls.push(['list',o.scope]);return {items:[{nickname:'银月',rank:1,displayScore:'230 分'},{nickname:'新客'}]}},
    async submitScore(o){calls.push(['submit',o.score,o.leaderboardId,state().run.phase,state().gold])},
    openSharePopup(o){calls.push(['share',o.copyToClipboard]);return inside?undefined:{copied:false}}
  }
}
function ads({inside,mode}){
  const log=window.adsLog=[]
  let support,video
  window.MetaH5Ad={
    isAdSupport(type,cb){
      log.push(['support',type])
      support=cb
      if(!['inside','probe'].includes(mode)) cb({code:0,data:inside?1:0})
    },
    showAd(type,cb){log.push(['show',type]);video=cb},
    ready(code,data){support({code,data})},
    emit(status,code=0,adType=1){video({code,adType,data:{status}})}
  }
}
