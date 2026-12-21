import { afterEach, describe, it, expect, vi } from 'vitest'
import { armySnapshot, createState, packTraits, simulateBattle } from '../src/core'
import { shouldReview } from '../src/platform/review'
import { TapTapOnlineBattle, TapTapRewardedAds } from '../src/platform/taptapAdapter'

afterEach(() => vi.unstubAllGlobals())
const day = 86400000,
  now = 100 * day
const meta = { installedAt: now - 3 * day, bestWave: 1, lastReviewPrompt: now - 30 * day }
describe('review milestones', () => {
  for (const milestone of ['ram', 'sovereign', 'codex']) {
    it(milestone + ' only at qualified moments', () => {
      const old = createState(),
        next = createState()
      if (milestone === 'codex') next.meta.codex = Array.from({ length: 10 }, (_, i) => String(i))
      else next.meta.achievements.push(milestone)
      expect(shouldReview(meta, old, next, now, 300000)).toBe(true)
      expect(shouldReview(meta, next, next, now, 300000)).toBe(false)
      expect(shouldReview(meta, old, next, now, 299999)).toBe(false)
      expect(
        shouldReview({ ...meta, installedAt: meta.installedAt + 1 }, old, next, now, 300000),
      ).toBe(false)
      expect(
        shouldReview(
          { ...meta, lastReviewPrompt: meta.lastReviewPrompt + 1 },
          old,
          next,
          now,
          300000,
        ),
      ).toBe(false)
      for (const phase of ['combat', 'defeat'] as const)
        expect(shouldReview(meta, old, { ...next, phase }, now, 300000)).toBe(false)
    })
  }
})
type Tap = NonNullable<Window['tap']>
function mockVideo() {
  vi.stubGlobal('innerWidth', 390)
  vi.stubGlobal('innerHeight', 844)
  let close: (event: { isEnded?: boolean }) => void, error: (err: unknown) => void
  const load = vi.fn(async () => {}),
    show = vi.fn(async () => {
      close({ isEnded: true })
      close({ isEnded: true })
    })
  const createRewardedVideoAd = vi.fn(() => ({
    onLoad() {},
    onClose(fn: typeof close) {
      close = fn
    },
    onError(fn: typeof error) {
      error = fn
    },
    load,
    show,
  }))
  const ads = new TapTapRewardedAds({ createRewardedVideoAd } as unknown as Tap)
  const receipts: Record<string, true> = {}
  const grant = vi.fn((id: string) => (receipts[id] = true))
  return {
    ads,
    load,
    show,
    createRewardedVideoAd,
    grant,
    run: (id: string) => ads.show(id, receipts, grant),
    reject: async () => {
      const e = { errCode: '1004' }
      error(e)
      throw e
    },
    skip: async () => close({ isEnded: false }),
  }
}
describe('reward receipts', () => {
  it('preloads once, retries first synchronous onError, ignores duplicate closes', async () => {
    const m = mockVideo()
    m.ads.preload()
    m.ads.preload()
    m.show.mockImplementationOnce(m.reject)
    expect(await m.run('1')).toBe(true)
    expect(m.createRewardedVideoAd).toHaveBeenCalledExactlyOnceWith({ orientation: 'portrait' })
    expect(m.ads.lastErrCode).toBe(1004)
    expect(m.load).toHaveBeenCalledTimes(1)
    expect(await m.run('1')).toBe(false)
    expect(m.grant).toHaveBeenCalledTimes(1)
  })
  it('releases on retry failure and awards nothing for early close', async () => {
    const m = mockVideo()
    m.show
      .mockImplementationOnce(m.reject)
      .mockImplementationOnce(m.reject)
      .mockImplementationOnce(m.skip)
    expect(await m.run('1')).toBe(false)
    expect(await m.run('1')).toBe(false)
    expect(m.grant).not.toHaveBeenCalled()
    expect(await m.run('1')).toBe(true)
  })
  it('caps at six per UTC day', async () => {
    const m = mockVideo()
    for (let i = 0; i < 7; i++) expect(await m.run(String(i))).toBe(i < 6)
    expect(m.grant).toHaveBeenCalledTimes(6)
  })
})
describe('online transport', () => {
  it('works without profile permission and preserves seed, seat order and serial writes', async () => {
    type M = ReturnType<NonNullable<Tap['getOnlineBattleManager']>>
    let receive: Parameters<M['registerListener']>[0]
    const room = vi.fn<NonNullable<Tap['login']>>((o) => o.success({}))
    const messages: string[] = []
    let writing = 0,
      peak = 0
    const manager: M = {
      registerListener(l) {
        receive = l
      },
      createRoom: room,
      matchRoom: room,
      joinRoom: room,
      sendCustomMessage(o) {
        peak = Math.max(++writing, peak)
        messages.push((o.data as { msg: string }).msg)
        setTimeout(() => {
          writing--
          o.success({})
        }, 15)
      },
    }
    const client = new TapTapOnlineBattle({
      login: (o) => o.success({}),
      getOnlineBattleManager: () => manager,
    } as Tap)
    await client.createRoom()
    await client.matchRoom()
    await client.joinRoom('123')
    const args = room.mock.calls.map(([opts]) => opts.data as { roomCfg: object })
    expect(args[0].roomCfg).toHaveProperty('name')
    expect(args[1].roomCfg).not.toHaveProperty('name')
    expect(args[2]).toEqual({ roomId: '123' })
    const mine = armySnapshot(createState()),
      other = armySnapshot(createState(2, undefined, 1))
    Object.assign(other.units[0], { level: 10, promotionId: 'volt_lancer' })
    other.traits = [packTraits({ chaos: 5, swift: 4 })]
    const replay = vi.fn()
    client.onReplay = replay
    await Promise.all([
      client.exchange(12, mine, false),
      client.exchange(12, mine, false),
      client.exchange(13, mine, false),
    ])
    expect(peak).toBe(1)
    expect(messages).toHaveLength(2)
    expect(new TextEncoder().encode(messages[0]).length).toBeLessThan(2048)
    const incoming = {
      msg: JSON.stringify({ roundSeed: 12, army: other, left: true }),
      playerId: '2',
    }
    for (const bits of [6, 7 << 18, 1 << 21]) {
      receive!.onCustomMessageReceived({
        ...incoming,
        msg: JSON.stringify({ roundSeed: 12, army: { ...other, traits: [bits] }, left: true }),
      })
    }
    expect(replay).not.toHaveBeenCalled()
    receive!.onCustomMessageReceived(incoming)
    receive!.onCustomMessageReceived(incoming)
    expect(replay).toHaveBeenCalledExactlyOnceWith(12, simulateBattle(12, other, mine, {}))
    await expect(
      client.exchange(14, { ...mine, relicIds: Array(400).fill('prism') }, true),
    ).rejects.toThrow()
  })
  it('signals upgrade when battle manager is absent', async () => {
    await expect(new TapTapOnlineBattle().login()).rejects.toThrow(/TapTap/)
  })
})
