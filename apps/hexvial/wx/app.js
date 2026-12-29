// All scene transitions go through the same single-player reducer as the base game.
const canvas=wx.createCanvas(), c=canvas.getContext('2d'), images={}
let view=readViewport()
const clamp=(n,l,h)=>Math.min(h,Math.max(l,n))
const day=()=>new Date(Date.now()+8*3600000).toISOString().slice(0,10)
const slot=localSlot('tavern.v1',raw=>restore(raw,Date.now()))
let profile=slot.read(), run=null, pact=null, seal=profile.seal, stamp=0
let pick=0, selected=-1, speech='', fx=null, age=0, pendingAd=false
let clock=0, touch=null, hits=[], stack=[], toast='', until=0, ripple=null
const sound=soundBank(()=>profile)
const ads=adService(AD_UNITS,value=>sound.advertising(value))
const modal=()=>stack[stack.length-1]
const summary=()=>({best:profile.best,daily:!!((run&&run.mode==='daily')||stack.some(m=>m.id==='daily'))})
const social=socialService(TITLE,summary)
const isHome=()=>!run&&!pact&&!modal()
const reduced=()=>profile.motion
const time=()=>reduced()?0:clock
function notice(s,duration=1500){toast=s;until=clock+duration}
function save(){
  if(!slot.write(profile)){notice('存储空间不足，进度未保存');return false}
  return true
}
function commitProfile(next){
  if(!slot.write(next)){notice('写入失败，请稍后重试');return false}
  profile=next
  return true
}
function popModal(){stack.pop();until=0}
function openPanel(id,extra){
  social.gameClub(false)
  until=0
  stack.push(Object.assign({id,scroll:0,max:0},extra))
  if(id==='rank'&&social.board){
    social.board.width=600
    social.board.height=752
    social.post({type:'open',field:'bestStreak'})
  }
}
function enter(game){
  stack=[]
  pact=null
  stamp=0
  run=game
  fx=null
  speech=''
  age=0
  pendingAd=false
  selected=-1
  pick=0
  until=0
  if(game&&!game.practice){profile.run=game;save()}
  if(!isHome())social.gameClub(false)
}
function home(){
  if(run&&!run.practice&&run.phase==='END'){profile.run=null;save()}
  enter(null)
}
function launch(mode,confirmed){
  if(profile.run&&!confirmed)return openPanel('replace',{mode})
  const story=mode==='story'
  const game=start({mode,seed:Math.floor(Math.random()*4294967296),date:day(),
    tutorial:story&&!profile.done,level:story?profile.level:0})
  if(story&&!profile.signed){
    stack=[]
    pact=game
    social.gameClub(false)
  } else enter(game)
}
function reward(action){
  ads.reward(ok=>{if(ok)action();else notice(zh.noReward)})
}
function collect(){
  const date=day()
  if(date<=profile.day)return
  const updated=checkIn(profile,date), amount=updated.gold-profile.gold
  if(commitProfile(updated)){sound.play('elixir');notice('已领取 '+amount+' 金币')}
}
function doubleCheck(){
  const date=day()
  if(profile.day!==date||profile.double===date||!profile.checks)return
  reward(()=>{
    if(profile.day!==date||profile.double===date)return
    const n=clone(profile)
    n.double=date
    n.gold+=5+5*((n.checks-1)%7)
    if(commitProfile(n))notice('双倍金币已到账')
  })
}
function skin(i,ad){
  const obtain=()=>{
    const n=clone(profile)
    if(!n.skins.includes(i)){
      if(!ad&&n.gold<50)return notice('解锁需要 50 金币')
      if(!ad)n.gold-=50
      n.skins.push(i)
    }
    n.skin=i
    if(commitProfile(n))notice('已铺上'+cloths[i][0])
  }
  if(ad)reward(obtain)
  else obtain()
}
function outcomes(prev,a) {
  if(run.practice)return
  if(a.type==='REVIVE')profile.gold-=prev.gold
  if(a.type==='SKIP_TUTORIAL')profile.done=true
  if(a.type==='PICK'&&a.id&&!profile.seen.includes(a.id))profile.seen.push(a.id)
  if(run.phase!==prev.phase && ['END','STAKE','RELIC_PICK'].includes(run.phase)){
    profile.best=Math.max(profile.best,run.wins)
    profile.lastTurns=run.turns
    if(run.phase==='END'){
      profile.gold+=run.gold
      if(run.winner===0&&run.act===4&&run.mode!=='endless'){
        profile.unlocked=Math.min(10,Math.max(profile.unlocked,run.level+1))
        if(run.mode==='daily'&&run.date>profile.daily){
          profile.streak=Date.parse(run.date)-Date.parse(profile.daily)===86400000?profile.streak+1:1
          profile.daily=run.date
        }
      }
    }
    pendingAd=!prev.tutorial
    social.report(profile.best,profile.streak)
  }
  profile.run=run
  save()
}
function act(type,fields){
  const prev=run, a=Object.assign({type},fields)
  const next=apply(prev,a)
  if(next.state===prev)return notice('现在无法使用')
  run=next.state
  selected=-1
  age=0
  until=0
  if(type==='SHUFFLE'||type==='FORCE'||type==='DRINK')sound.play('glass')
  if(['PICK','REROLL','REVIVE'].includes(type)){pick=0;speech=''}
  const index=run.act-1
  for(const e of next.events){
    if(e.type==='ITEM'){
      sound.play('item')
      fx={item:e.id,side:e.side,pos:a.slot,old:prev,duration:560,elapsed:0,
        text:(e.side?'对手 · ':'')+zh[e.id]+(e.kind?' · '+zh[e.kind.toLowerCase()]:e.delta?' '+(e.delta>0?'+':'')+e.delta:'')}
    }
    if(e.type==='IMPACT'){
      sound.play(e.kind.toLowerCase())
      const low=run.p[e.target].hp<=2&&prev.p[e.target].hp>2
      const cue=low?(e.target?'low':'taunt'):e.damage?(e.target?'hit':'smug'):prev.turn?'smug':'intro'
      speech=zh[cue+index]
      fx={hit:e,elapsed:0,duration:900,freeze:e.damage&&!reduced()?110:0,smug:cue==='smug'}
    }
    if(e.type==='SOUL_LOCK'&&fx){fx.lock=true;fx.duration=1420}
    if(e.type==='EXTRA_TURN'&&fx)fx.extra=true
    if(e.type==='SKIP'&&fx)fx.skip=true
    if(e.type==='FULL'&&!e.side)notice(zh.full)
    if(e.type==='TUTORIAL_DONE'){
      if(!run.practice)profile.done=true
      notice(run.practice?zh.practiceDone:zh.tutDone,2200)
    }
  }
  outcomes(prev,a)
}
const phaseTimes={REVEAL_RACK:2300,SHUFFLING:550,RESOLVING:690,RIVAL_TURN:820}
function span(){
  return (phaseTimes[run.phase]||Infinity)*(reduced() ? .48:1)
}
function tick(delta){
  if(ads.busy)return
  if(fx&&fx.freeze&&fx.elapsed<fx.freeze&&!modal()){fx.elapsed+=delta;return}
  clock+=delta
  if(modal())return
  if(stamp>0){
    stamp-=delta
    if(stamp<=0)enter(pact)
    return
  }
  if(!run)return
  if(fx){
    fx.elapsed+=delta
    if(fx.elapsed>=fx.duration){
      fx=null
      if(run.practice&&!run.tutorial){home();notice(zh.practiceDone)}
    }
    return
  }
  if(pendingAd){
    pendingAd=false
    sound.play(run.winner===1?'lose':'win')
    ads.interval(run.act,run.tutorial)
    return
  }
  age+=delta
  if(age<span()||run.tutorial===1||touch)return
  switch(run.phase){
    case 'REVEAL_RACK':return act('SHUFFLE')
    case 'SHUFFLING':return act('DEAL')
    case 'RESOLVING':return act('IMPACT')
    case 'RIVAL_TURN':{
      const a=choose(run)
      return act(a.type,a)
    }
  }
}
