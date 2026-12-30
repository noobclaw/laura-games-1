export const ITEMS = 'LENS SHACKLES CATALYST WARD CORK TRANSMUTE GLOVE HONEY ORACLE WILDBREW'.split(' ')
export const RELICS = ('funnel monocle glass cup bracer thorn heart dawn map lock prism nectar ' +
  'mirror coin ember tonic veil star charm amber clock index feather spark').split(' ')
export const phases = ['PLAYER_TURN','RIVAL_TURN']
export const lessonRack = ['ELIXIR','HEX','HEX','ELIXIR']
const lessonTray = ['LENS','CATALYST','SHACKLES','WARD']
export const clone = x => JSON.parse(JSON.stringify(x))
export function seedFor(date) {
  return Array.from(date).reduce((v,c)=>Math.imul(v ^ c.charCodeAt(0),16777619)>>>0,2166136261)
}
function roll(s,n) {
  let x = s.seed
  x ^= x << 13
  x ^= x >>> 17
  x ^= x << 5
  s.seed = x >>> 0
  return Math.floor(s.seed / 4294967296 * n)
}
const has = (s,id) => s.relics.includes(id)
const give = (p,id) => p.bag.length < 8 && p.bag.push(id)
const draw = s => ITEMS[roll(s,ITEMS.length)]
function heal(p,n) {
  if(!p.locked) p.hp=Math.min(p.max,p.hp+n)
}
export function lockSouls(s,events) {
  if(s.tutorial || s.mode==='online' || (s.act<3 && s.mode!=='endless')) return
  s.p.forEach((p,target)=>{
    if(!p.locked && p.hp>0 && p.hp<=2) {
      p.locked=true
      events.push({type:'SOUL_LOCK',target})
    }
  })
}
export function start(options={}) {
  const s = Object.assign({mode:'story',act:1,level:0,seed:1,relics:[],gold:0,stake:0,
    wins:0,turns:0,tutorial:0,revived:false},options)
  s.tutorial=Number(!!s.tutorial && s.mode==='story' && s.act===1)
  if(s.tutorial) s.level=0
  if (s.mode==='daily' && !s.wins) s.seed=seedFor(s.date)
  s.seed=(s.seed>>>0)||1
  const online=s.mode==='online'
  const hp=online?4:(s.act===1?4:6)+Number(has(s,'heart'))-Number(s.level>=5)-Number(s.level>=10)
  const rival=online?4:s.act+2+Math.floor((s.level+2)/4)
  s.p=[hp,rival].map(max=>({hp:max,max,ward:0,bag:[],known:[],locked:false,frozen:false,cd:0}))
  s.p[1].ward=Number(s.act===4 && !online)+Number(s.level>=3)+Number(s.level>=6)
  s.p[0].ward=Number(has(s,'dawn'))
  s.round=0
  s.turn=Number(s.level>=7)
  s.localTurns=0
  s.sips=0
  s.first=true
  s.awake=false
  s.bonus=false
  s.rerolled=false
  s.power=1
  s.offers=[]
  rack(s,[])
  return s
}
function rack(s,events) {
  s.round++
  s.phase='REVEAL_RACK'
  s.history=[]
  s.power=1
  const n=s.round===1 && s.act===1 ? 4 : 2+roll(s,7)
  const h=s.tutorial?2:1+roll(s,n-1)
  s.q=Array.from({length:n},(_,i)=>i<h?'HEX':'ELIXIR')
  // Marks belong to rack positions. The shuffle hides contents, never the sigils.
  s.marks=s.q.map(()=>null)
  if(!s.tutorial && s.mode!=='online' && s.act>1) {
    const first=roll(s,n)
    s.marks[first]=s.act===3?'VOLATILE':'STAR'
    if(s.act===4 && n>1) s.marks[(first+1+roll(s,n-1))%n]='VOLATILE'
  }
  s.p.forEach(p=>p.known=s.q.map(()=>null))
  if (s.round>1 && has(s,'tonic')) heal(s.p[0],1)
  if (has(s,'veil')) s.p[0].ward++
  if (has(s,'coin')) s.gold+=3
  events.push({type:'RACK'})
}
function shuffle(s,events) {
  if(s.tutorial) {
    s.q=lessonRack.slice()
    s.tutorial=2
  } else for (let i=s.q.length-1;i>0;i--) {
    const j=roll(s,i+1)
    const temp=s.q[i]
    s.q[i]=s.q[j]
    s.q[j]=temp
  }
  const n=2+roll(s,3)
  s.p.forEach((p,i)=>{
    const extras=i ? (s.act===2?['ORACLE']:[]) : []
    if (!i) {
      if (has(s,'monocle')) p.known[s.q.length-1]=s.q[s.q.length-1]
      if (has(s,'map') && s.round===1) p.known[0]=s.q[0]
      if (has(s,'index')) extras.push('ORACLE')
      if (s.round===1) {
        if (has(s,'lock')) extras.push('SHACKLES')
        if (has(s,'ember')) extras.push('CATALYST')
        if (has(s,'feather')) extras.push('GLOVE')
      }
    }
    const count=n+(i?Number(s.level>=1)+Number(s.level>=8):Number(has(s,'spark'))-Number(s.level>=4))
    const deal=s.tutorial && !i?lessonTray:Array.from({length:count},()=>draw(s))
    for (const id of extras.concat(deal)) if (!give(p,id)) events.push({type:'FULL',side:i})
  })
  s.phase='SHUFFLING'
}
function offers(s) {
  const pool=RELICS.filter(r=>!has(s,r))
  s.offers=[]
  while(s.offers.length<3 && pool.length) s.offers.push(pool.splice(roll(s,pool.length),1)[0])
}
export function available(s,side,id) {
  const p=s.p[side]
  switch(id) {
    case 'SHACKLES':return !p.cd && !s.p[1-side].frozen
    case 'HONEY':return !p.locked && p.hp<p.max
    case 'WILDBREW':return !p.locked
    case 'CATALYST':return s.power===1
    case 'LENS':return !p.known[0]
    case 'ORACLE':return p.known.some(x=>!x)
    case 'GLOVE':return s.p[1-side].bag.some(x=>x!=='GLOVE' && available(s,side,x))
    default:return ITEMS.includes(id)
  }
}
function pop(s) {
  s.p.forEach(p=>p.known.shift())
  s.marks.shift()
  const kind=s.q.shift()
  s.history.push(kind)
  return kind
}
function use(s,a,events) {
  const i=s.turn,p=s.p[i],other=s.p[1-i]
  let id=p.bag[a.slot]
  if (!Number.isInteger(a.slot)||!available(s,i,id)) return false
  const owns=r=>i===0 && has(s,r)
  if (id==='GLOVE') {
    id=other.bag[a.take]
    if (!Number.isInteger(a.take)||id==='GLOVE'||!available(s,i,id)) return false
    other.bag.splice(a.take,1)
  }
  p.bag.splice(a.slot,1)
  const e={type:'ITEM',id,side:i}
  events.push(e)
  switch(id) {
    case 'LENS':
      p.known[0]=s.q[0]
      if (owns('prism') && s.q.length>1) p.known[1]=s.q[1]
      break
    case 'ORACLE': {
      const choices=s.q.map((x,j)=>j).filter(j=>j&&!p.known[j])
      const pos=choices.length?choices[roll(s,choices.length)]:0
      p.known[pos]=s.q[pos]
      e.pos=pos
      break
    }
    case 'CORK':
      e.kind=pop(s)
      if (owns('thorn') && e.kind==='HEX') other.weak=true
      if (owns('amber') && e.kind==='ELIXIR') heal(p,1)
      break
    case 'CATALYST':
      s.power=2
      if (owns('bracer')) give(p,draw(s))
      break
    case 'HONEY': heal(p,owns('nectar')?2:1); break
    case 'SHACKLES':other.frozen=true;p.cd=1;break
    case 'WARD':p.ward+=owns('charm')?2:1;break
    case 'TRANSMUTE':
      s.q[0]=s.q[0]==='HEX'?'ELIXIR':'HEX'
      for (const actor of s.p) if (actor.known[0]) actor.known[0]=s.q[0]
      if (owns('mirror')) p.known[0]=s.q[0]
      break
    case 'WILDBREW':
      e.delta=roll(s,2)?2:-1
      heal(p,e.delta)
      break
  }
  return true
}
function impact(s,events) {
  const i=s.turn, target=s.target,p=s.p[target],mark=s.marks[0],kind=pop(s)
  const extra=target===i && kind==='ELIXIR'
  const e={type:'IMPACT',target,kind,mark,damage:0}
  events.push(e)
  if(mark==='STAR' && !give(s.p[i],draw(s))) events.push({type:'FULL',side:i})
  if(mark==='VOLATILE' && kind==='ELIXIR') p.ward++
  if (kind==='HEX') {
    let dmg=s.power+Number(!!p.weak)+Number(mark==='VOLATILE')
    if (i && s.act===3 && s.p[1].hp<=2) dmg++
    if (i && s.level>=9 && s.history.length===1) dmg++
    if (!i && target && s.first && has(s,'glass')) dmg++
    if (!i && target) s.first=false
    p.weak=false
    if (p.ward) {p.ward--;dmg--;e.block=true}
    e.damage=Math.min(dmg,p.hp)
    p.hp-=e.damage
    if (target && s.act===4 && p.hp>0 && p.hp<=3 && !s.awake) {
      s.awake=true
      give(p,'CATALYST')
    }
  } else if (extra && !i) {
    s.sips++
    if (has(s,'funnel') && s.sips%2===0) heal(p,1)
    if (has(s,'star')) s.gold+=2
  }
  s.power=1
  s.turns++
  s.localTurns++
  if (s.act===4 && s.localTurns%3===0)
    s.p.forEach(actor=>give(actor,['LENS','CATALYST','SHACKLES','ORACLE'][roll(s,4)]))
  if (s.p[1-i].cd) s.p[1-i].cd--
  if (extra) events.push({type:'EXTRA_TURN'})
  else if (s.p[1-i].frozen) {
    s.p[1-i].frozen=false
    events.push({type:'SKIP'})
  } else if (!i && !s.bonus && has(s,'clock')) {
    s.bonus=true
    events.push({type:'EXTRA_TURN'})
  } else s.turn=1-i
  s.phase=phases[s.turn]
  if(s.tutorial===3) s.tutorial=4
  else if(s.tutorial===5) {
    s.tutorial=0
    events.push({type:'TUTORIAL_DONE'})
  }
}
function settle(s,events) {
  lockSouls(s,events)
  const dead=s.p.findIndex(p=>p.hp<=0)
  if (dead!==-1) {
    s.winner=1-dead
    s.gold+=dead?10*s.act:3
    if (dead) s.wins++
    const finalWin=s.demo || (s.mode!=='endless' && s.act===4)
    s.phase=dead===1 && !finalWin && s.mode!=='online'?'RELIC_PICK':'END'
    if (s.phase==='RELIC_PICK') offers(s)
  }
  if (s.mode==='endless' && (dead===1 || (dead<0 && !s.q.length))) {
    s.stake=Math.round(Math.min(1e12,(s.stake?2*s.stake:10)*(has(s,'cup')?1.5:1)))
    s.phase='STAKE'
  } else if (dead<0 && !s.q.length) rack(s,events)
}
export function apply(state,a) {
  const s=clone(state), events=[]
  const fail={state,events:[]}
  if (a.type==='SKIP_TUTORIAL' && s.tutorial) s.tutorial=0
  else if (a.type==='SHUFFLE' && s.phase==='REVEAL_RACK') shuffle(s,events)
  else if (a.type==='DEAL' && s.phase==='SHUFFLING') s.phase=phases[s.turn]
  else if (a.type==='IMPACT' && s.phase==='RESOLVING') {
    impact(s,events)
    settle(s,events)
  } else if (a.type==='REROLL' && s.phase==='RELIC_PICK' && !s.rerolled) {
    offers(s)
    s.rerolled=true
  } else if (a.type==='REVIVE' && s.phase==='END' && s.mode==='endless' && !s.revived) {
    s.revived=true
    s.p[0].hp=2
    lockSouls(s,events)
    delete s.winner
    s.phase=phases[s.turn]
    if (!s.q.length) rack(s,events)
  } else if (a.type==='CASH' && s.phase==='STAKE') {
    s.gold+=s.stake
    s.phase='END'
    s.winner=0
  } else if (a.type==='STAKE' && s.phase==='STAKE') {
    if (s.p[1].hp===0) s.phase='RELIC_PICK'
    else rack(s,events)
  } else if (a.type==='PICK' && s.phase==='RELIC_PICK' && (s.offers.includes(a.id)||!s.offers.length)) {
    if (s.offers.length) s.relics.push(a.id)
    if (s.demo || (s.mode!=='endless' && s.act===4)) s.phase='END'
    else return {state:start({
      mode:s.mode,date:s.date,act:s.act%4+1,seed:s.seed,relics:s.relics,gold:s.gold,
      stake:s.stake,wins:s.wins,turns:s.turns,level:s.level,revived:s.revived
    }),events}
  } else if (s.phase===phases[s.turn] && (a.side===undefined || a.side===s.turn)) {
    if(s.tutorial) {
      const expected=[null,null,'USE','DRINK','USE','FORCE'][s.tutorial]
      if(a.type!==expected || (expected==='USE' && a.slot!==0)) return fail
    }
    if (a.type==='USE') {
      if (!use(s,a,events)) return fail
      if(s.tutorial) s.tutorial++
      settle(s,events)
    } else if (a.type==='DRINK' || a.type==='FORCE') {
      s.target=a.type==='DRINK'?s.turn:1-s.turn
      s.phase='RESOLVING'
    } else return fail
  } else return fail
  return {state:s,events}
}
