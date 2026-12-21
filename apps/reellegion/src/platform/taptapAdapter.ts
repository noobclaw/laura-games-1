import {
  simulateBattle,
  traitLimit,
  traitIds,
  unpackTraits,
  packTraits,
  bases,
  branches,
  synergies,
  relics,
  cores,
  decrees,
  type ArmySnapshot,
} from '../core'
import { t } from '../i18n'

type Result = { isEnded?: boolean }
type Ad = {
  onLoad(fn: () => void): void
  onClose(fn: (res?: Result) => void): void
  onError(fn: (err: unknown) => void): void
  show(): Promise<void>
  load(): Promise<void>
}
type Request = (opts: {
  data?: object
  timeout?: number
  success: (result: unknown) => void
  fail: (err: unknown) => void
}) => void
type Message = { playerId: string; msg: string }
type Manager = {
  createRoom: Request
  matchRoom: Request
  joinRoom: Request
  sendCustomMessage: Request
  registerListener(listener: { onCustomMessageReceived: (info: Message) => void }): void
}
type Tap = {
  login: Request
  getOnlineBattleManager?: () => Manager
  createRewardedVideoAd?: (options: { orientation: string; adUnitId?: string }) => Ad
  getStorageSync(key: string): string
  setStorageSync(key: string, value: string): void
  getMenuButtonBoundingClientRect?: () => { bottom: number }
}
declare global {
  interface Window {
    tap?: Tap
  }
}
const errorCode = (e: unknown) => {
  const err = e as { errCode?: unknown; errno?: unknown }
  return Number(err?.errCode ?? err?.errno ?? e)
}
const bytes = (str: string) => new TextEncoder().encode(str).length
type Attempt = {
  phase: 'show1' | 'retry' | 'showing'
  error: boolean
  finish: (ok: boolean) => void
}
export class TapTapRewardedAds {
  private ad?: Ad
  private pending?: Attempt
  lastErrCode = 0
  constructor(private tap?: Tap) {}
  get available() {
    return typeof this.tap?.createRewardedVideoAd === 'function'
  }
  preload() {
    if (this.ad || !this.available) return this.ad
    const orientation = innerWidth > innerHeight ? 'landscape' : 'portrait'
    const adUnitId = import.meta.env.VITE_AD_UNIT_ID?.trim()
    const ad = this.tap!.createRewardedVideoAd!(
      adUnitId ? { orientation, adUnitId } : { orientation },
    )
    ad.onLoad(() => {
      this.lastErrCode = 0
    })
    ad.onClose((res) => this.pending?.finish(res?.isEnded === true))
    ad.onError((err) => {
      this.lastErrCode = errorCode(err)
      const p = this.pending
      if (p?.phase === 'show1') p.error = true
      if (p?.phase === 'showing') p.finish(false)
    })
    return (this.ad = ad)
  }
  // Grant and receipt must be persisted together in the game save.
  async show(receipt: string, receipts: Record<string, true>, grant: (id: string) => boolean) {
    const prefix = 'video/' + Math.floor(Date.now() / 86400000) + '/'
    const id = prefix + receipt
    if (
      !receipt ||
      this.pending ||
      Object.keys(receipts).some((k) => k.startsWith('video/') && k.endsWith('/' + receipt)) ||
      Object.keys(receipts).filter((k) => k.startsWith(prefix)).length >= 6
    )
      return false
    let ad
    try {
      ad = this.preload()
    } catch (e) {
      this.lastErrCode = errorCode(e)
      return false
    }
    if (!ad) return false
    const video = ad
    return new Promise<boolean>((resolve) => {
      const timer = setTimeout(() => p.finish(false), 120000)
      const p: Attempt = {
        phase: 'show1',
        error: false,
        finish: (ok) => {
          if (this.pending !== p) return
          clearTimeout(timer)
          this.pending = undefined
          try {
            resolve(ok && !receipts[id] && grant(id))
          } catch {
            resolve(false)
          }
        },
      }
      this.pending = p
      void (async () => {
        try {
          await video.show()
        } catch (e) {
          if (this.pending !== p) return
          this.lastErrCode = errorCode(e)
          p.phase = 'retry'
          p.error = false
          try {
            await video.load()
            if (this.pending === p) await video.show()
          } catch (err) {
            this.lastErrCode = errorCode(err)
            return p.finish(false)
          }
        }
        if (p.error) p.finish(false)
        else p.phase = 'showing'
      })()
    })
  }
}
function call(fn: Request, data?: object) {
  return new Promise<unknown>((success, fail) =>
    fn({ ...(data ? { data } : { timeout: 10000 }), success, fail }),
  )
}
const roomCfg = { type: 'ReelLegion', maxPlayerCount: 2, matchParams: { level: '1', score: '0' } }
function valid(s: ArmySnapshot) {
  return (
    s?.boss === null && s.waveTrait === undefined &&
    (s.manuals === undefined || (Array.isArray(s.manuals) && s.manuals.length === bases.length &&
      s.manuals.every(n => Number.isSafeInteger(n) && n >= 0))) &&
    Array.isArray(s.units) &&
    s.units.length > 0 &&
    s.units.length <= 9 &&
    (s.traits === undefined ||
      (Array.isArray(s.traits) &&
        s.traits.length === s.units.length &&
        s.traits.every((bits) => {
          if (!Number.isInteger(bits) || bits < 0 || bits >= 8 ** traitIds.length) return false
          const traits = unpackTraits(bits)
          return packTraits(traits) === bits && Object.keys(traits).length <= traitLimit
        }))) &&
    s.units.every(
      (u) =>
        bases.includes(u.unitId) &&
        (!u.promotionId || (branches[u.unitId] as readonly string[]).includes(u.promotionId)) &&
        [u.col, u.row, u.starTier].every((n) => Number.isInteger(n) && n >= 0) &&
        [u.bonusAtk, u.bonusHp].every((n) => Number.isFinite(n) && n >= 0) &&
        u.col < 3 &&
        u.row < 3 &&
        Number.isSafeInteger(u.level) &&
        u.level >= 1 &&
        u.starTier <= 3,
    ) &&
    [relics, cores, decrees].every((table, i) => {
      const ids = [s.relicIds, s.coreIds, s.decreeIds][i]
      return Array.isArray(ids) && ids.every((id) => Object.keys(table).includes(id))
    }) &&
    s.passive &&
    Object.entries(s.passive).every(
      ([k, v]) =>
        ['hp', 'atk', 'crit', 'shield', 'heal', 'reflect'].includes(k) &&
        Number.isFinite(v) &&
        Math.abs(v) <= 10,
    )
  )
}
export class TapTapOnlineBattle {
  private manager?: Manager
  private queue = Promise.resolve()
  private rounds = new Map<number, { mine?: ArmySnapshot; other?: ArmySnapshot; left?: boolean }>()
  private completed = new Set<number>()
  onReplay?: (seed: number, replay: ReturnType<typeof simulateBattle>) => void
  constructor(private tap?: Tap) {}
  get available() {
    return typeof this.tap?.getOnlineBattleManager === 'function'
  }
  async login() {
    const tap = this.tap
    if (typeof tap?.getOnlineBattleManager !== 'function') throw Error(t('upgrade'))
    if (this.manager) return this.manager
    await call(tap.login.bind(tap))
    const manager = tap.getOnlineBattleManager()
    manager.registerListener({
      onCustomMessageReceived: ({ msg }) => {
        if (typeof msg !== 'string' || bytes(msg) >= 2048) return
        try {
          const { roundSeed, army, left } = JSON.parse(msg)
          if (
            typeof left !== 'boolean' ||
            !Number.isSafeInteger(roundSeed) ||
            !valid(army) ||
            this.completed.has(roundSeed)
          )
            return
          const entry = this.rounds.get(roundSeed) ?? {}
          if (entry.left === left || entry.other || this.rounds.size > 8) return
          army.synergies = synergies(army.units)
          this.rounds.set(roundSeed, { ...entry, other: army, left: !left })
          this.replay(roundSeed)
        } catch {
          return
        }
      },
    })
    return (this.manager = manager)
  }
  private async room(method: 'createRoom' | 'joinRoom' | 'matchRoom', data: object) {
    const m = await this.login()
    this.rounds.clear()
    this.completed.clear()
    return call(m[method].bind(m), data)
  }
  createRoom() {
    return this.room('createRoom', { roomCfg: { ...roomCfg, name: 'ReelLegion' } })
  }
  matchRoom() {
    return this.room('matchRoom', { roomCfg })
  }
  joinRoom(roomId: string) {
    return this.room('joinRoom', { roomId })
  }
  // Both seats use the room's shared seed and host-left ordering.
  async exchange(roundSeed: number, army: ArmySnapshot, left: boolean) {
    const m = await this.login()
    const entry = this.rounds.get(roundSeed) ?? {}
    if (this.completed.has(roundSeed) || entry.mine) return
    const msg = JSON.stringify({ roundSeed, army, left })
    if (
      bytes(msg) >= 2048 ||
      !Number.isSafeInteger(roundSeed) ||
      !valid(army) ||
      entry.left === !left
    )
      throw RangeError()
    this.rounds.set(roundSeed, { ...entry, mine: JSON.parse(msg).army, left })
    const task = this.queue.then(async () => {
      await call(m.sendCustomMessage.bind(m), { msg, type: 0 })
    })
    this.queue = task.catch(() => {}).then(() => new Promise<void>((r) => setTimeout(r, 180)))
    try {
      await task
      this.replay(roundSeed)
    } catch (e) {
      const pending = this.rounds.get(roundSeed)
      if (pending) delete pending.mine
      throw e
    }
  }
  private replay(seed: number) {
    const r = this.rounds.get(seed)
    if (!r?.mine || !r.other) return
    const { mine, other, left } = r
    this.rounds.delete(seed)
    this.completed.add(seed)
    this.onReplay?.(seed, simulateBattle(seed, left ? mine : other, left ? other : mine, {}))
  }
}
export function connect() {
  const tap = window.tap,
    ads = new TapTapRewardedAds(tap),
    online = new TapTapOnlineBattle(tap)
  const key = 'reellegion.v1'
  let top = 52
  try {
    top = tap?.getMenuButtonBoundingClientRect?.().bottom || top
  } catch {}
  document.documentElement.style.setProperty('--top', top + 4 + 'px')
  return {
    ads,
    online,
    ready() {
      setTimeout(() => {
        try {
          ads.preload()
        } catch {}
      }, 950)
    },
    read() {
      try {
        return tap?.getStorageSync(key)
      } catch {
        return undefined
      }
    },
    write(raw: string) {
      if (bytes(raw) < 900 * 1024) tap?.setStorageSync(key, raw)
    },
  }
}
