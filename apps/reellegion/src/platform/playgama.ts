import type { Slot } from '../core/growth'

export const keys = { save: 'reellegion.v1', prefs: 'rl.preferences', language: 'rl.lang.playgama' }
export const placements: Record<Slot, string> = {
  supply: 'supply',
  gold: 'bonus_gold',
  refill: 'refill',
  bonus: 'double_shards',
  revive: 'revive',
}

type Unit = 'interstitial' | 'rewarded'
type Ad = {
  type: Unit
  earned: boolean
  opened: boolean
  resolve: (ok: boolean) => void
  timer?: ReturnType<typeof setTimeout>
}
type Emitter<T> = { on: (key: string, fn: (value: T) => void) => void }
export interface Bridge {
  engine: string
  gameVersion: string
  initialize(): Promise<unknown>
  setGameLoadingProgress(percent: number): unknown
  EVENT_NAME?: Record<string, string>
  platform: Emitter<boolean> & {
    language?: string
    isAudioEnabled?: boolean
    isPaused?: boolean
    sendMessage(name: string, data?: { world: string; level: string }): unknown
  }
  storage: {
    get(keys: string[], parse: false): Promise<unknown[]>
    set(key: string, raw: string): unknown
    flush(): unknown
  }
  advertisement: Emitter<string> & {
    isRewardedSupported: boolean
    isInterstitialSupported: boolean
    showInterstitial(id: string): unknown
    showRewarded(id: string): unknown
  }
}

export function mapPlatformLanguage(raw?: string) {
  const code = raw?.trim().toLowerCase().replace(/_/g, '-') || ''
  const base = code.split('-')[0]
  if (base === 'zh')
    return !code.includes('hans') && /-(hant|tw|hk|mo)\b/.test(code) ? 'zh-Hant' : 'zh-Hans'
  if (base === 'pt') return 'pt-BR'
  return ['ja', 'ko', 'de', 'fr', 'es', 'it'].includes(base) ? base : 'en'
}

export function createPlaygama(
  getBridge: () => Bridge = () => (window as Window & { bridge?: Bridge }).bridge!,
) {
  let sdk: Bridge | undefined, init: Promise<void> | undefined, pending: Ad | undefined
  let audio = true,
    hostPaused = false,
    blurred = false,
    hidden = false,
    paused = false,
    muted = false
  let ready = false,
    playing = false,
    requested = false,
    readable = false
  const values = new Map<string, string>()
  function safely(call: () => unknown, fail = () => {}) {
    try {
      return Promise.resolve(call()).catch(fail)
    } catch {
      fail()
    }
  }
  function send(name: string, data?: { world: string; level: string }) {
    void safely(() =>
      data ? sdk?.platform.sendMessage(name, data) : sdk?.platform.sendMessage(name),
    )
  }
  function sync() {
    const frozen = !!(hostPaused || blurred || hidden || pending?.opened)
    if (muted !== (frozen || !audio)) api.onMute((muted = frozen || !audio))
    if (paused !== frozen) {
      paused = frozen
      api.onPause(paused)
      if (paused) api.flush()
    }
    const active = ready && requested && !paused
    if (playing !== active) {
      playing = active
      send(active ? 'gameplay_started' : 'gameplay_stopped')
    }
  }
  function settle(ad: Ad, ok: boolean) {
    if (pending !== ad) return
    clearTimeout(ad.timer)
    pending = undefined
    sync()
    ad.resolve(ok)
  }
  function event(type: Unit, state: string) {
    const ad = pending
    if (!ad || ad.type !== type) return
    if (state === 'opened' && !ad.opened) {
      ad.opened = true
      clearTimeout(ad.timer)
      ad.timer = setTimeout(() => settle(ad, false), type === 'rewarded' ? 90000 : 65000)
      sync()
    } else if (state === 'rewarded' && type === 'rewarded') ad.earned = true
    else if (state === 'closed') settle(ad, type === 'interstitial' || ad.earned)
    else if (state === 'failed') settle(ad, false)
  }
  function show(type: Unit, id: string) {
    const ads = sdk?.advertisement
    if (
      !ready ||
      pending ||
      paused ||
      !ads ||
      !(type === 'rewarded' ? api.canReward() : ads.isInterstitialSupported)
    )
      return Promise.resolve(false)
    return new Promise<boolean>((resolve) => {
      const ad: Ad = { type, resolve, opened: false, earned: false }
      pending = ad
      const fail = () => settle(ad, false)
      ad.timer = setTimeout(fail, type === 'rewarded' ? 10000 : 8000)
      void safely(
        () => (type === 'rewarded' ? ads.showRewarded(id) : ads.showInterstitial(id)),
        fail,
      )
    })
  }
  async function initialize() {
    if (typeof document !== 'undefined') {
      hidden = document.hidden
      document.addEventListener('contextmenu', (e) => e.preventDefault())
      document.addEventListener('visibilitychange', () => {
        hidden = document.hidden
        sync()
      })
      window.addEventListener('blur', () => {
        blurred = true
        sync()
      })
      window.addEventListener('focus', () => {
        blurred = false
        sync()
      })
      window.addEventListener('pagehide', () => api.flush())
    }
    try {
      sdk = getBridge()
      sdk.engine = 'javascript'
      sdk.gameVersion = '1.0.0'
      await sdk.initialize()
      void safely(() => sdk?.setGameLoadingProgress(50))
      const { platform, advertisement, EVENT_NAME: n } = sdk
      audio = platform.isAudioEnabled !== false
      hostPaused = platform.isPaused === true
      platform.on(n?.PAUSE_STATE_CHANGED || 'pause_state_changed', (v) => {
        hostPaused = v
        sync()
      })
      platform.on(n?.AUDIO_STATE_CHANGED || 'audio_state_changed', (v) => {
        audio = v
        sync()
      })
      advertisement.on(n?.INTERSTITIAL_STATE_CHANGED || 'interstitial_state_changed', (v) =>
        event('interstitial', v),
      )
      advertisement.on(n?.REWARDED_STATE_CHANGED || 'rewarded_state_changed', (v) =>
        event('rewarded', v),
      )
    } catch {
      sdk = undefined
    }
    sync()
    if (!sdk) return
    try {
      const names = Object.values(keys)
      const data = await sdk.storage.get(names, false)
      if (data.length !== names.length) return
      data.forEach((v, i) => {
        if (typeof v === 'string') values.set(names[i], v)
        else if (v && typeof v === 'object') values.set(names[i], JSON.stringify(v))
      })
      readable = true
    } catch {
      /* Never overwrite an unreadable profile with a fresh run. */
    }
  }
  const api = {
    onPause: (_value: boolean) => {},
    onMute: (_value: boolean) => {},
    onWriteError: () => {},
    init: () => init ?? (init = initialize()),
    language: () => mapPlatformLanguage(sdk?.platform.language),
    read: (key: string) => values.get(key),
    write(key: string, raw: string) {
      if (!readable) throw Error()
      if (values.get(key) === raw) return
      values.set(key, raw)
      return safely(
        () => sdk?.storage.set(key, raw),
        () => {
          if (values.get(key) === raw) {
            values.delete(key)
            api.onWriteError()
          }
        },
      )
    },
    flush() {
      return safely(() => sdk?.storage.flush())
    },
    ready() {
      if (ready) return
      ready = true
      void safely(() => sdk?.setGameLoadingProgress(100))
      send('game_ready')
      sync()
    },
    gameplay(active: boolean) {
      requested = active
      sync()
    },
    level(status: 'started' | 'completed' | 'failed', wave: number) {
      send('level_' + status, { world: String(Math.ceil(wave / 5)), level: String(wave) })
    },
    achievement() {
      send('player_got_achievement')
    },
    interstitial: (id: 'wave_clear' | 'run_end') => show('interstitial', id),
    canReward: () => sdk?.advertisement.isRewardedSupported === true,
    reward: (slot: Slot) => show('rewarded', placements[slot]),
    get busy() {
      return !!pending
    },
  }
  return api
}
export const pg = __PLAYGAMA__ ? createPlaygama() : undefined
