import {
  createState,
  applyAction,
  deserializeAndHealSave,
  serializeSave,
  cores,
  attributes,
  armySnapshot,
  type Action,
  type GameState,
} from '../core'
import { effects } from '../core/data/effects'
import { prefs } from '../engine/audio'
import {
  load,
  protect,
  write,
  finish,
  canSave,
  importedClaims,
  followGiftClaimed,
  checkFollowReceipt,
  latestShares,
} from '../host'

export function dateKey() {
  const d = new Date(Date.now())
  return [d.getFullYear(), d.getMonth() + 1, d.getDate()]
    .map((n) => String(n).padStart(2, '0'))
    .join('-')
}
const fresh = () => ({ peak: 0, fused: 0, shards: 0, mvp: 0, passed: 0, power: 0, guided: false })
export let state = createState(),
  summary = fresh()
export const gifts = {
  day: dateKey(),
  count: 0,
  claims: 0,
  pass: false,
  shield: 0,
  gold: 0,
  free: 0,
  nudge: 0,
  manual: 0,
}
export const best = [0, 0]
let history: ReturnType<typeof fresh>[] = []
const run = () => state.practice || state
function boundary() {
  run().undo = []
  history = []
}
export function rollover() {
  const today = dateKey()
  if (gifts.day >= today) return false
  gifts.day = today
  gifts.count = 0
  gifts.pass = false
  const s = run()
  if (s.trial?.length) {
    s.coreIds = s.coreIds.filter((id) => !s.trial.includes(id))
    s.trial = []
    boundary()
  }
  return true
}
export function persist() {
  const s = run()
  if (s.undo.length > 32) {
    s.undo = s.undo.slice(-32)
    history = history.slice(-32)
  }
  return write({ ...JSON.parse(serializeSave(s)), report: summary, history, gifts, best, prefs })
}
function unlock(s: GameState) {
  s.meta.themes = ['classic', 'sunforge', 'eclipse']
  s.meta.allBlueprints = true
}
export async function restore() {
  unlock(state)
  const data = await load()
  if (!data) return
  try {
    if (!data.meta || !Array.isArray(data.army)) throw Error()
    const saved = deserializeAndHealSave(data)
    const copy = (target: any, src: any) => {
      for (const k of Object.keys(target)) {
        if (typeof target[k] === 'boolean' && typeof src?.[k] === 'boolean') target[k] = src[k]
        if (Number.isSafeInteger(src?.[k]) && src[k] >= 0) target[k] = src[k]
      }
    }
    copy(prefs, data.prefs)
    copy(summary, data.report)
    copy(best, data.best)
    copy(gifts, data.gifts)
    gifts.count = Math.min(3, gifts.count)
    if (typeof data.gifts?.day === 'string') gifts.day = data.gifts.day
    state = saved
    unlock(state)
    state.undo.forEach((x) => unlock(x as GameState))
    history = state.undo.map((_, i) => {
      const frame = fresh()
      copy(frame, data.history?.[i])
      return frame
    })
    if (rollover() || importedClaims) await persist()
  } catch {
    protect()
  }
}
function deliver(s: GameState, pack = gifts) {
  if (s.daily || s.practice) return
  s.gold += pack.gold
  s.free += pack.free
  s.nudges += pack.nudge
  if (pack.manual) {
    const id = s.army[0].unitId
    s.manuals = { ...s.manuals, [id]: (s.manuals[id] || 0) + pack.manual }
  }
  pack.gold = pack.free = pack.nudge = pack.manual = 0
  if ((pack.count === 3 || pack.pass) && !s.trial.length) {
    s.trial = Object.keys(cores).filter((id) => !s.coreIds.includes(id))
    s.coreIds = s.coreIds.concat(s.trial)
    s.offers = s.offers.filter((id) => !s.coreIds.includes(id))
  }
}
// Only expose the grant after the host has committed the combined save.
export let committing = false
export async function grant(day: string, count: number, inGame: boolean) {
  if (
    committing ||
    !canSave() ||
    state.practice ||
    day !== dateKey() ||
    day !== gifts.day ||
    count !== gifts.count ||
    count >= 3
  )
    return false
  committing = true
  try {
    const seen = await latestShares()
    if (day !== dateKey()) return false
    if (seen.day > day || (seen.day === day && seen.count > count)) {
      // Another session already consumed this tier. Keep its receipt on subsequent writes.
      Object.assign(gifts, seen)
      return false
    }
    const stock = { ...gifts, count: count + 1 }
    const next = { ...state, undo: [] }
    if (count === 0) {
      stock.gold += 80
      stock.free += 2
    } else if (count === 1) {
      stock.nudge += 3
      stock.shield++
    } else {
      stock.gold += 40
      stock.nudge++
      stock.manual++
    }
    if (inGame && ['prepare', 'shop'].includes(next.phase)) deliver(next, stock)
    if (
      !(await write(
        {
          ...JSON.parse(serializeSave(next)),
          report: summary,
          history: [],
          gifts: stock,
          best,
          prefs,
        },
        'share',
      ))
    )
      return false
    state = next
    history = []
    Object.assign(gifts, stock)
    return true
  } finally {
    committing = false
  }
}
// Permanent, stable receipt bits live outside undo frames and the daily share counter.
const coupons = [
  { code: 'LAURA666', bit: 1, label: '军费 +120 · 微调 +2', gold: 120, nudge: 2 },
  { code: 'LAURA888', bit: 2, label: '余烬 +20 · 复活护盾 ×1', shards: 20, shield: 1 },
  { code: 'XHS2026', bit: 4, label: '今日全核心畅玩 · 职业手册 ×1', pass: true, manual: 1 },
  {
    code: 'VIP666',
    bit: 8,
    label: '军费 +200 · 免费重摇 +3 · 微调 +3',
    gold: 200,
    free: 3,
    nudge: 3,
  },
  { code: 'GIFT2026', bit: 16, label: '余烬 +30', shards: 30 },
]
const welcome = { label: '军费 +100 · 微调 +2', gold: 100, nudge: 2 }
export function claimFollowGift() {
  return commitGift(welcome)
}
export async function redeem(input: string) {
  const code = input.trim().toUpperCase()
  const gift = coupons.find((entry) => entry.code === code)
  if (!gift) return { error: code ? '兑换码无效，请核对后重试' : '请先输入兑换码' }
  return commitGift(gift)
}
async function commitGift(gift: typeof welcome | (typeof coupons)[number]) {
  const follow = !('bit' in gift)
  if (!follow && gifts.claims & gift.bit) return { error: '这个兑换码已领取过，每个账号限领一次' }
  if (!canSave()) return { error: '存档不可用，请在小红书中重新打开后领取' }
  if (committing || (!follow && state.practice)) return { error: '请在普通战役或大厅中兑换' }
  committing = true
  try {
    if (follow) {
      try {
        if (followGiftClaimed || (await checkFollowReceipt())) return { error: '见面礼已领取过' }
      } catch {
        return { error: '暂时无法核对领取记录，请稍后重试' }
      }
    }
    rollover()
    const stock = { ...gifts }
    stock.gold += gift.gold || 0
    stock.nudge += gift.nudge || 0
    const base = run()
    const next = {
      ...base,
      meta: { ...base.meta },
      undo: [],
    }
    if (!follow) {
      stock.claims |= gift.bit
      stock.free += gift.free || 0
      stock.manual += gift.manual || 0
      stock.shield += gift.shield || 0
      if (gift.pass) stock.pass = true
      next.meta.shards += gift.shards || 0
    }
    const active =
      next.meta.runs && !next.daily && !['defeat', 'cleared', 'combat'].includes(next.phase)
    if (active) deliver(next, stock)
    const saved = await write(
      {
        ...JSON.parse(serializeSave(next)),
        report: summary,
        history: [],
        gifts: stock,
        best,
        prefs,
      },
      follow ? 'follow' : 'coupon',
    )
    if (!saved) return { error: '存档写入失败，未发奖，请重试' }
    if (state.practice) state.practice = next
    else state = next
    Object.assign(gifts, stock)
    history = []
    const banked = !active && (gift.gold || (!follow && gift.manual))
    return { message: gift.label + (banked ? '（普通战役备战时生效）' : ''), banked }
  } finally {
    committing = false
  }
}
export function collect(save = true) {
  if (
    !state.practice &&
    !state.daily &&
    ['prepare', 'shop'].includes(state.phase) &&
    (gifts.gold ||
      gifts.nudge ||
      gifts.free ||
      gifts.manual ||
      ((gifts.count === 3 || gifts.pass) && !state.trial.length))
  ) {
    boundary()
    deliver(state)
    if (save) void persist()
  }
}
export function revive() {
  if (state.phase !== 'defeat' || !gifts.shield || state.daily || state.practice) return false
  gifts.shield--
  state = { ...state, hearts: 1, phase: 'prepare', battleSeed: null }
  deliver(state)
  boundary()
  void persist()
  return true
}
function power(s: GameState) {
  const mod = effects(armySnapshot(s))
  return Math.round(
    s.army.reduce((sum, u) => {
      const a = attributes(u, s.manuals[u.unitId])
      return sum + a.hp * (1 + (mod.hp || 0)) + 10 * a.atk * (1 + (mod.atk || 0))
    }, 0),
  )
}
export function dispatch(action: Action) {
  if (committing) return null
  rollover()
  const old = state,
    kind = action.type
  const metaOnly = kind === 'CLAIM_DAILY_CHECKIN' || kind === 'BUY_META_NODE'
  const base = metaOnly || kind === 'START_RUN' ? createState(old.seed, old.meta) : old
  const { events, nextState } = applyAction(base, action)
  if (nextState === base) return null
  state = metaOnly ? { ...old, meta: nextState.meta, undo: [] } : nextState
  if (old.practice || state.practice) return events
  if (kind === 'START_RUN') {
    summary = fresh()
    summary.guided = state.tutorial !== null
    deliver(state)
  }
  if (state.phase === 'prepare' && old.phase !== 'prepare') collect(false)
  if (kind === 'UNDO') summary = history.pop() || summary
  else if (state.undo.length > old.undo.length) history.push({ ...summary })
  if (!state.undo.length) history = []
  if (kind === 'ABSORB_ALL_BENCH') summary.fused += old.bench.length
  if (kind === 'ABSORB_UNIT' || kind === 'FUSE_ALLY') summary.fused++
  for (const e of events) {
    if (e.type === 'payout') summary.peak = Math.max(summary.peak, (e.lines as any[]).length)
    if (e.type === 'shards') summary.shards = Number(e.shards)
    if (e.type === 'battle') {
      const r = e.replay as any
      if (r.winner === 'left') summary.passed = old.wave
      const damage = r.damage.slice(0, old.army.length)
      r.initial[0].units.forEach((u: any, i: number) => {
        if (u.echoOf !== undefined) damage[u.echoOf] += r.damage[i]
      })
      summary.mvp = damage.indexOf(Math.max(...damage))
    }
  }
  if (kind === 'START_BATTLE') summary.power = Math.max(summary.power, power(state))
  if (kind === 'RESOLVE_BATTLE' && ['defeat', 'cleared'].includes(state.phase)) {
    const scores = [summary.passed, summary.power]
    scores.forEach((n, i) => (best[i] = Math.max(best[i], n)))
    finish(scores)
  }
  void persist()
  return events
}
export function startPractice() {
  const temp = applyAction(createState(), { type: 'RESTART_TUTORIAL_PRACTICE' }).nextState
  state = { ...temp, practice: state }
}
