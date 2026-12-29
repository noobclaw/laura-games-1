type Activity = { jumpType: string | number; jumpUrl: string }
type Reward = { propsId: string; propsCode: string; quantity: number; status: string }
export interface PublisherAPI {
  getParticipableInfo(): Promise<Activity | null>
  openActivity(value: Activity): Promise<void>
  getPendingRewards(): Promise<Reward[]>
  updatePropsStatus(id: string, status: 'CLAIMING' | 'GRANTED'): Promise<boolean>
  checkPropsClaiming(id: string): Promise<boolean>
}
export function timed<T>(value: Promise<T>, ms = 15000) {
  let timer = 0
  return Promise.race([
    value,
    new Promise<never>((_, reject) => {
      timer = window.setTimeout(() => reject(Error('timeout')), ms)
    }),
  ]).finally(() => clearTimeout(timer))
}

export class Publisher {
  private activity?: Activity
  private pending = Promise.resolve()
  private generation = 0
  constructor(
    private api: PublisherAPI,
    private allowed: () => boolean,
    private refresh: () => void,
    private grant: (id: string, amount: number) => boolean,
    private received: (id: string) => boolean,
    private failed: (e: unknown) => void,
  ) {}
  hasActivity() {
    return !!this.activity
  }
  async open() {
    if (this.activity && this.allowed()) await timed(this.api.openActivity(this.activity))
  }
  reset() {
    this.generation++
    this.activity = undefined
  }
  sync() {
    const generation = this.generation
    const active = () =>
      generation === this.generation && this.allowed() && generation === this.generation
    const fail = (error: unknown) => {
      if (generation === this.generation) this.failed(error)
    }
    if (!active()) return
    const query = async () => {
      const info = await timed(this.api.getParticipableInfo())
      if (!active()) return
      this.activity =
        info &&
        typeof info.jumpUrl === 'string' &&
        info.jumpUrl.trim() &&
        (Number.isSafeInteger(info.jumpType) ||
          (typeof info.jumpType === 'string' && info.jumpType.trim())) &&
        typeof this.api.openActivity === 'function'
          ? info
          : undefined
      this.refresh()
    }
    void query().catch(fail)
    this.pending = this.pending
      .then(async () => {
        if (!active()) return
        const list = await timed(this.api.getPendingRewards())
        if (!Array.isArray(list)) return
        const seen = new Set<string>()
        for (const item of list) {
          if (!active()) return
          if (!item) continue
          const { propsId: id, propsCode: code, quantity, status } = item
          // One shard per shard_pack, or the configured integer denomination.
          const rate = code === 'shard_pack' ? 1 : /^[1-9]\d*$/.test(code) ? Number(code) : 0
          const amount = rate * quantity
          if (
            typeof id !== 'string' ||
            !id.trim() ||
            seen.has(id) ||
            !Number.isSafeInteger(quantity) ||
            !Number.isSafeInteger(amount) ||
            amount <= 0 ||
            !['PENDING', 'CLAIMING'].includes(status)
          )
            continue
          seen.add(id)
          const receipt = 'p233/props/' + id
          try {
            if (!this.received(receipt)) {
              const locked =
                status === 'PENDING'
                  ? await timed(this.api.updatePropsStatus(id, 'CLAIMING'))
                  : await timed(this.api.checkPropsClaiming(id))
              if (locked !== true || !active() || !this.grant(receipt, amount)) continue
              this.refresh()
            }
            if (active()) await timed(this.api.updatePropsStatus(id, 'GRANTED'))
          } catch (e) {
            fail(e)
          }
        }
      })
      .catch(fail)
  }
}
