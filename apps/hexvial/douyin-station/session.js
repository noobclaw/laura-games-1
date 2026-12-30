import { start, apply } from './core/game.js'
import { restore, checkIn } from './core/profile.js'
import { createCloudProgress } from './cloud-progress.js'

export const day = () => new Date(Date.now() + 8 * 3600000).toISOString().slice(0,10)
export function createSession(refresh) {
  const fresh = () => restore('', Date.now())
  let profile = fresh()
  let played = false
  const preferences = new Set()
  const claims = new Map()
  const newRun = mode => start({mode, date:day(), seed:Math.floor(Math.random()*4294967296),
    tutorial:mode==='story' && !profile.done, level:mode==='story' ? profile.level : 0})
  let run = newRun('story')
  let changeTimer
  const cloud = createCloudProgress(() => profile, record => {
    if (record?.version !== 1) throw new Error('不支持的存档版本')
    const remote = restore(JSON.stringify(record), Date.now())
    const local = profile
    // Replay only changes that occurred while the first read was in flight.
    profile = remote
    for (const key of preferences) profile[key] = local[key]
    profile.gold += local.gold + 50*(local.skins.length-1)
    for (const [date,amount] of claims) {
      profile.gold -= amount
      profile = checkIn(profile,date)
    }
    for (const id of local.skins) {
      if (!profile.skins.includes(id) && profile.gold>=50) {
        profile.skins.push(id)
        profile.gold-=50
      }
    }
    if (!profile.skins.includes(profile.skin)) profile.skin=0
    for (const key of ['done','signed']) profile[key] ||= local[key]
    for (const key of ['best','unlocked']) profile[key]=Math.max(profile[key],local[key])
    const maxAct=Number.isInteger(record.maxAct) && record.maxAct>=1 && record.maxAct<=4 ? record.maxAct : 1
    profile.maxAct=Math.max(maxAct,local.maxAct||1,profile.run?.act||1)
    profile.seen = [...new Set([...profile.seen,...local.seen])]
    if(local.daily>profile.daily) {
      profile.streak = Date.parse(local.daily)-Date.parse(profile.daily)===86400000 ?
        profile.streak+local.streak : local.streak
      profile.daily=local.daily
    }
    if(played) {
      profile.run = local.run
      profile.lastTurns = local.lastTurns
    } else if(!run.practice && (profile.run || profile.done)) {
      run = profile.run || (profile.done ? newRun('story') : run)
      game.preview = -1
    }
    refresh()
  })
  function save() {
    clearTimeout(changeTimer)
    changeTimer = setTimeout(()=>{changeTimer=null;cloud.changed()},3000)
  }
  function storeRun() {
    if(run.practice) return
    played = true
    profile.maxAct=Math.max(profile.maxAct||1,run.act)
    profile.run=run
    save()
  }
  const game = {
    get p(){ return profile },
    get run(){ return run },
    preview:-1, load:cloud.start, flush(){
      if(changeTimer!=null) {clearTimeout(changeTimer); changeTimer=null; cloud.changed()}
    },
    set(key,value) {preferences.add(key); profile[key]=value; save()},
    claim() {
      const date=day()
      if(date<=profile.day) return
      const next=checkIn(profile,date)
      claims.set(date,next.gold-profile.gold)
      profile=next
      save()
    },
    equip(index) {
      if(!profile.skins.includes(index)){
        if(profile.gold<50) return false
        profile.gold-=50
        profile.skins.push(index)
      }
      game.set('skin',index)
      return true
    },
    launch(mode) {
      run = mode==='practice' ? start({tutorial:1,practice:true}) : newRun(mode)
      game.preview=-1
      storeRun()
    },
    leavePractice(){ run=profile.run || newRun('story') },
    act(action) {
      const prev=run
      const next=apply(prev,action)
      if(next.state===prev) return null
      run=next.state
      game.preview=-1
      if(!run.practice){
        if(action.type==='SKIP_TUTORIAL'||next.events.some(e=>e.type==='TUTORIAL_DONE')) profile.done=true
        if(action.type==='PICK'&&action.id&&!profile.seen.includes(action.id)) profile.seen.push(action.id)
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
        }
        storeRun()
      }
      return next.events
    }
  }
  return game
}
