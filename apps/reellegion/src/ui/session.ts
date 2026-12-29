import {growthEnabled,storeEnabled} from '../core/channel'
import {
  createState,
  applyAction,
  deserializeAndHealSave,
  serializeSave,
  type Action,
  type BattleReplay,
} from '../core'
import { platformBridge, is233, runtime233 } from '../platform/bridge'
import { shouldReview } from '../platform/review'
export const key = 'reellegion.v1'
export const milestones = { installedAt: Date.now(), lastReviewPrompt: 0, bestWave: 1 }
const started = performance.now()
const fresh = () => ({ ...(is233 ? {wins:0} : {}), peak: 0, fused: 0, shards: 0, mvp: 0 })
export let summary = fresh(),
  state = createState(),
  storageError = false
let history: ReturnType<typeof fresh>[] = [],
  locked = false
export function restore() {
  try {
    const raw = localStorage.getItem(key) || platformBridge.loadMirroredSave()
    if (raw) {
      const record = JSON.parse(raw)
      state = deserializeAndHealSave(raw)
      for (const k of Object.keys(milestones) as (keyof typeof milestones)[]) {
        const n = record.meta?.[k]
        if (Number.isSafeInteger(n) && n > 0) milestones[k] = n
      }
      milestones.bestWave = Math.max(milestones.bestWave, state.wave)
      if (record.report) {
        for (const k of Object.keys(summary) as (keyof typeof summary)[])
          if (Number.isSafeInteger(record.report[k])) summary[k] = record.report[k]
      }
      if (Array.isArray(record.history))
        history = record.history.map((x:typeof summary) =>
          is233 && x && x.wins===undefined ? {...x,wins:0} : x
        ).filter(
          (x: typeof summary) =>
            x &&
            Object.keys(fresh()).every((k) => Number.isSafeInteger(x[k as keyof typeof summary])),
        )
    } else persist(state, summary, history)
  } catch (e) {
    storageError = true
    locked = e instanceof RangeError
  }
}
function persist(next: typeof state, report: typeof summary, stack: typeof history) {
  if (locked) throw Error()
  const save = JSON.parse(serializeSave(next))
  Object.assign(save.meta, milestones)
  const raw = JSON.stringify({ ...save, report, history: stack })
  localStorage.setItem(key, raw)
  storageError = false
  try {
    platformBridge.mirrorSave(raw)
  } catch {}
}
export function dispatch(action: Action, adRequest?: string): ReturnType<typeof applyAction>['events'] | null {
  if (adRequest && state.meta.receipts[adRequest]) return null
  const delivery = storeEnabled && (action.type==='GRANT_IAP' || action.type==='RESTORE_ENTITLEMENTS')
  if(delivery && state.practice){
    const practice=state
    state=practice.practice!
    const result=dispatch(action)
    state={...practice,practice:state}
    return result
  }
  const previous = state
  // Home actions may be taken while a tutorial, promotion or combat lock is saved.
  // Keep the active run frozen and only apply permanent purchases to the profile.
  const metaOnly = action.type === 'CLAIM_DAILY_CHECKIN' || action.type === 'BUY_META_NODE'
  const base = metaOnly || action.type === 'START_RUN' ? createState(state.seed, state.meta) : state
  const result = applyAction(base, action)
  if (result.nextState === base) return null
  const events = result.events
  const nextState = metaOnly
    ? { ...state, meta: result.nextState.meta, undo: [] }
    : result.nextState
  if (nextState.practice || previous.practice) {
    state = nextState
    return events
  }
  if (adRequest) nextState.meta.receipts[adRequest] = true
  let report = { ...summary },
    stack = history.slice()
  if(growthEnabled && action.type==='GRANT_VIDEO' && action.slot==='bonus') report.shards*=2
  if (action.type === 'START_RUN') report = fresh()
  if (action.type === 'UNDO') report = stack.pop() ?? report
  else if (nextState.undo.length > previous.undo.length) stack.push(summary)
  if (!nextState.undo.length) stack = []
  if (action.type === 'ABSORB_ALL_BENCH') report.fused += previous.bench.length
  if (action.type === 'ABSORB_UNIT' || action.type === 'FUSE_ALLY') report.fused++
  for (const event of events) {
    if (event.type === 'payout')
      report.peak = Math.max(report.peak, (event.lines as unknown[]).length)
    if (event.type === 'shards') report.shards = Number(event.shards)
    if (event.type === 'battle') {
      const replay = event.replay as BattleReplay
      if (is233 && replay.winner==='left') report.wins=(report.wins??0)+1
      const damage = replay.damage.slice(0, state.army.length)
      replay.initial[0].units.forEach((u, i) => {
        if (u.echoOf !== undefined) damage[u.echoOf] += replay.damage[i]
      })
      report.mvp = damage.indexOf(Math.max(...damage))
    }
  }
  milestones.bestWave = Math.max(milestones.bestWave, nextState.wave)
  const now = Date.now()
  const prompt = shouldReview(milestones, previous, nextState, now, performance.now() - started)
  try {
    persist(nextState, report, stack)
    if (prompt && platformBridge.requestSystemReview()) {
      milestones.lastReviewPrompt = now
      persist(nextState, report, stack)
    }
  } catch {
    storageError = true
    if (metaOnly || delivery || action.type==='SET_THEME' || (growthEnabled && ['GRANT_GROWTH','GRANT_VIDEO','REVIVE_RUN'].includes(action.type))) return null
  }
  if (is233 && !storageError && previous.phase!==nextState.phase &&
      (nextState.phase==='cleared'||nextState.phase==='defeat'))
    void runtime233()?.submit(nextState.wave,report.wins??0)
  state = nextState
  summary = report
  history = stack
  return events
}
export function startPractice() {
  const temp = applyAction(createState(), { type: 'RESTART_TUTORIAL_PRACTICE' }).nextState
  state = { ...temp, practice: state }
}


// Publisher rewards have no gameplay action. Use the same one-write commit as dispatch.
export function creditPublisher(receipt:string, amount:number) {
  if (state.practice || state.meta.receipts[receipt] || !Number.isSafeInteger(amount) || amount<=0) return false
  // A gameplay undo must never roll back an acknowledged delivery.
  const credit = (meta:typeof state.meta) => ({
    ...meta,shards:meta.shards+amount,receipts:{...meta.receipts,[receipt]:true as const}
  })
  const next={...state,meta:credit(state.meta),undo:state.undo.map(row=>({...row,meta:credit(row.meta)}))}
  if (![next,...next.undo].every(row=>Number.isSafeInteger(row.meta.shards)))return false
  try { persist(next,summary,history) }
  catch { storageError=true; return false }
  state=next
  return true
}
