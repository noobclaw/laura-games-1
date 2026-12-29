type AdResult = {
  code: number
  adType?: number
  data?: number | { status?: number }
  requestId?: string
}
type Callback = (result?: AdResult) => void
declare global {
  interface Window {
    MetaH5Ad?: { isAdSupport(type: 1, cb: Callback): void; showAd(type: 1, cb: Callback): void }
  }
}

export class P233RewardedAds {
  private supported = false
  private probing = false
  private cancel?: () => void
  constructor(
    private blocked: () => boolean,
    private refresh: () => void,
  ) {}
  get available() {
    return this.supported && !this.blocked()
  }
  probe() {
    if (!window.MetaH5Ad || this.blocked() || this.probing || this.supported) return
    this.probing = true
    try {
      window.MetaH5Ad.isAdSupport(1, (result) => {
        this.probing = false
        this.supported = result?.code === 0 && result.data === 1
        if (!this.blocked()) this.refresh()
      })
    } catch {
      this.probing = false
    }
  }
  stop() {
    this.cancel?.()
  }
  async show(
    key: string,
    receipts: Record<string, true>,
    grant: (key: string, request?: string) => boolean,
  ) {
    const api = window.MetaH5Ad
    if (!key || receipts[key] || !this.available || !api || this.cancel) return false
    const requestId = crypto.randomUUID()
    return new Promise<boolean>((resolve) => {
      const cancel = () => finish()
      const finish = (result?: AdResult) => {
        if (this.cancel !== cancel) return
        const status = typeof result?.data === 'object' ? result.data?.status : undefined
        const valid = !this.blocked() && result?.code === 0 && result.adType === 1
        if (valid && (status === 0 || status === 3)) return
        clearTimeout(timeout)
        this.cancel = undefined
        const receipt = 'p233/request/' + (result?.requestId || requestId)
        try {
          resolve(valid && status === 4 && !receipts[receipt] && grant(key, receipt))
        } catch {
          resolve(false)
        }
      }
      const timeout = window.setTimeout(cancel, 90000)
      this.cancel = cancel
      try {
        api.showAd(1, finish)
      } catch {
        cancel()
      }
    })
  }
}
