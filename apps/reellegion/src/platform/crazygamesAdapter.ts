export interface CrazyBridgeOptions {
  basicLaunch: boolean
  onAudioMuteChange: (muted: boolean) => void
  onPauseChange: (paused: boolean) => void
}
type Settings = { muteAudio?: boolean }
type Signal = 'loadingStart' | 'loadingStop' | 'gameplayStart' | 'gameplayStop' | 'happytime'
type AdType = 'midgame' | 'rewarded'
interface SDK {
  init(): Promise<void>
  environment?: string
  game: Record<Signal, () => void> & {
    settings?: Settings
    addSettingsChangeListener?(fn: (settings: Settings) => void): void
  }
  ad?: {
    requestAd(
      type: AdType,
      callbacks: {
        adStarted(): void
        adFinished(): void
        adError(error: unknown): void
      },
    ): void
  }
  data?: Pick<Storage, 'getItem' | 'setItem'>
}
declare global {
  interface Window {
    CrazyGames?: { SDK?: SDK }
  }
}

const saveKey = 'reellegion.v1'

export class CrazyGamesBridge {
  private sdk?: SDK
  private initializing?: Promise<void>
  private loaded = false
  private playing = false
  private wantsPlay = false
  private muted = false
  private blurred = false
  private pending = false
  private paused = false

  constructor(private opts: CrazyBridgeOptions) {}

  get adsEnabled() {
    try {
      return !this.opts.basicLaunch && !!this.sdk?.ad?.requestAd
    } catch {
      return false
    }
  }
  get adInFlight() {
    return this.pending
  }

  init() {
    return this.initializing ?? (this.initializing = this.initialize())
  }
  private async initialize() {
    try {
      const sdk = window.CrazyGames?.SDK
      if (sdk) {
        await sdk.init()
        this.sdk = sdk
        this.muted = !!sdk.game.settings?.muteAudio
        sdk.game.addSettingsChangeListener?.((settings) => {
          if (typeof settings?.muteAudio === 'boolean') this.muted = settings.muteAudio
          this.sync()
        })
      }
    } catch {
      /* SDK blocked or unavailable. Local play remains possible. */
    }
    const local =
      this.sdk?.environment === 'local' ||
      ['localhost', '127.0.0.1'].includes(window.location.hostname)
    if (local && new URLSearchParams(window.location.search).get('muteAudio') === 'true')
      this.muted = true

    document.addEventListener('contextmenu', (event) => event.preventDefault())
    document.addEventListener('visibilitychange', () => this.sync())
    window.addEventListener('blur', () => {
      this.blurred = true
      this.sync()
    })
    window.addEventListener('focus', () => {
      this.blurred = false
      this.sync()
    })
    this.sync()
    this.signal('loadingStart')
  }

  private signal(name: Signal) {
    try {
      this.sdk?.game[name]()
    } catch {}
  }
  loadingStop() {
    if (this.loaded) return
    this.loaded = true
    this.signal('loadingStop')
    this.syncGameplay()
  }
  happytime() {
    this.signal('happytime')
  }
  gameplayStart() {
    this.wantsPlay = true
    this.syncGameplay()
  }
  gameplayStop() {
    this.wantsPlay = false
    this.syncGameplay()
  }

  // Keep the current screen's intent separate from overlapping interruptions.
  private syncGameplay() {
    const active = this.wantsPlay && !this.paused && this.loaded
    if (active === this.playing) return
    this.playing = active
    this.signal(active ? 'gameplayStart' : 'gameplayStop')
  }
  private sync() {
    const paused = this.pending || this.blurred || !!document.hidden
    this.opts.onAudioMuteChange(paused || this.muted)
    if (paused !== this.paused) {
      this.paused = paused
      this.opts.onPauseChange(paused)
    }
    this.syncGameplay()
  }

  requestMidgameAd() {
    return this.request('midgame')
  }
  requestRewardedAd() {
    return this.request('rewarded')
  }
  private async request(type: AdType): Promise<boolean> {
    if (this.paused || this.pending || !this.adsEnabled) return false
    this.pending = true
    // Lock before handing control to the SDK, including the wait for adStarted.
    this.sync()
    return new Promise((resolve) => {
      let settled = false
      const finish = (completed: boolean) => {
        if (settled) return
        settled = true
        clearTimeout(timer)
        this.pending = false
        this.sync()
        resolve(completed && type === 'rewarded')
      }
      const timer = setTimeout(() => finish(false), 65_000)
      try {
        const request = this.sdk!.ad!.requestAd(type, {
          adStarted: () => {
            if (!settled) this.sync()
          },
          adFinished: () => finish(true),
          adError: () => finish(false),
        })
        Promise.resolve(request).catch(() => finish(false))
      } catch {
        finish(false)
      }
    })
  }

  mirrorSave(raw: string) {
    let saved = false
    try {
      localStorage.setItem(saveKey, raw)
      saved = true
    } catch {}
    try {
      if (this.sdk?.data) {
        this.sdk.data.setItem(saveKey, raw)
        saved = true
      }
    } catch {}
    return saved
  }
  loadMirroredSave() {
    try {
      const raw = this.sdk?.data?.getItem(saveKey)
      if (raw != null) return raw
    } catch {}
    try {
      return localStorage.getItem(saveKey)
    } catch {
      return null
    }
  }
}
