import { afterEach, describe, it, expect, vi } from 'vitest'
import { applyAction, armySnapshot, createState, packTraits, simulateBattle } from '../src/core'
import { shouldReview } from '../src/platform/review'
import { growthActions, TapTapOnlineBattle, TapTapRewardedAds } from '../src/platform/taptapAdapter'

afterEach(() => {
  vi.unstubAllGlobals()
  vi.unstubAllEnvs()
  vi.useRealTimers()
})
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
  vi.stubEnv('VITE_AD_UNIT_ID', '')
  vi.stubGlobal('innerWidth', 390)
  vi.stubGlobal('innerHeight', 844)
  let close: (event: { isEnded?: boolean }) => void, error: (err: unknown) => void
  const load = vi.fn(async () => {}),
    show = vi.fn(async () => {
      close({ isEnded: true })
      close({ isEnded: true })
    })
  const createRewardedVideoAd = vi.fn((_options: { orientation: string; adUnitId?: string }) => ({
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
    close: (ended: boolean) => close({ isEnded: ended }),
    error: (err: unknown) => error(err),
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
    expect(m.load).not.toHaveBeenCalled()
    expect(m.createRewardedVideoAd.mock.calls[0][0]).not.toHaveProperty('adUnitId')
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
  it('holds the pending lock through show1, retry and asynchronous close', async () => {
    const m = mockVideo()
    m.show.mockImplementationOnce(m.reject).mockResolvedValueOnce(undefined)
    const first = m.run('supply-0')
    expect(await m.run('supply-1')).toBe(false)
    await vi.waitFor(() => expect(m.show).toHaveBeenCalledTimes(2))
    expect(m.show.mock.invocationCallOrder[0]).toBeLessThan(m.load.mock.invocationCallOrder[0])
    expect(m.load.mock.invocationCallOrder[0]).toBeLessThan(m.show.mock.invocationCallOrder[1])
    expect(m.ads.lastErrCode).toBe(1004)
    expect(m.grant).not.toHaveBeenCalled()
    expect(await m.run('supply-1')).toBe(false)
    m.close(true)
    m.close(true)
    expect(await first).toBe(true)
    expect(m.grant).toHaveBeenCalledTimes(1)
    expect(await m.run('supply-0')).toBe(false)
  })
  it('normalizes a string code during showing and ignores a late close after failure', async () => {
    const m = mockVideo()
    m.show.mockResolvedValueOnce(undefined)
    const pending = m.run('1')
    await Promise.resolve()
    m.error({ errCode: '2004', errno: -1 })
    m.close(true)
    expect(await pending).toBe(false)
    expect(m.ads.lastErrCode).toBe(2004)
    expect(m.grant).not.toHaveBeenCalled()
    expect(await m.run('1')).toBe(true)
  })
  it('caps at twelve per UTC day', async () => {
    vi.useFakeTimers()
    vi.setSystemTime(now)
    const m = mockVideo()
    for (let i = 0; i < 13; i++) expect(await m.run(String(i))).toBe(i < 12)
    expect(m.grant).toHaveBeenCalledTimes(12)
    expect(m.show).toHaveBeenCalledTimes(12)
    vi.setSystemTime(now + day)
    expect(await m.run('0')).toBe(false)
    expect(await m.run('12')).toBe(true)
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

describe('growth callbacks and receipts', () => {
  it('adds the desktop shortcut once and keeps the extra starting nudge across runs', async () => {
    vi.stubGlobal('navigator', { userAgent: 'Android' })
    const addShortcut = vi.fn<NonNullable<Tap['addShortcut']>>()
    const host = growthActions({ addShortcut } as unknown as Tap, '')
    const pending = host.addToDesktop()
    expect(await host.addToDesktop()).toBe('failed')
    expect(addShortcut).toHaveBeenCalledTimes(1)
    const callback = addShortcut.mock.calls[0][0]
    callback.success()
    callback.success()
    expect(await pending).toBe('ok')
    const receipt = { type: 'GRANT_GROWTH', receipt: 'growth/shortcut' } as const
    const s = applyAction(createState(), receipt).nextState
    expect(s.meta).toMatchObject({ shards: 60, shortcutBonus: true })
    expect(applyAction(s, receipt).nextState).toBe(s)
    const run = applyAction(s, { type: 'START_RUN', seed: 1 }).nextState
    expect(run.nudges).toBe(2)
    expect(applyAction(run, { type: 'START_RUN', seed: 2 }).nextState.nudges).toBe(2)
  })
  it('requires the completed share callback and grants each daily slot only once', async () => {
    let result!: Parameters<NonNullable<Tap['onShareMessage']>>[0]
    const showShareboard = vi.fn<NonNullable<Tap['showShareboard']>>((o) => o.success())
    const onShareMessage: Tap['onShareMessage'] = (fn) => {
      result = fn
    }
    const host = growthActions({ showShareboard, onShareMessage } as unknown as Tap, 'fixture')
    const cancel = host.shareToFriends()
    expect(await host.shareToFriends()).toBe('failed')
    result({ errMsg: 'onShareMessage:cancel' })
    expect(await cancel).toBe('failed')
    const share = host.shareToFriends()
    result({ errMsg: 'onShareMessage:ok' })
    result({ errMsg: 'onShareMessage:ok' })
    expect(await share).toBe('ok')
    expect(showShareboard).toHaveBeenCalledTimes(2)
    const first = { type: 'GRANT_GROWTH', receipt: 'growth/share/100/1' } as const
    const home = applyAction(createState(), first).nextState
    expect(home.meta.shards).toBe(30)
    expect(home.gold).toBe(10)
    expect(applyAction(home, first).nextState).toBe(home)
    const run = applyAction(home, { type: 'START_RUN', seed: 42 }).nextState
    const second = { ...first, receipt: 'growth/share/100/2', inRun: true }
    const s = applyAction(run, second).nextState
    expect(s).toMatchObject({ gold: 18, nudges: 2, meta: { shards: 60 } })
    expect(applyAction(s, second).nextState).toBe(s)
    expect(applyAction(s, { ...second, receipt: 'growth/share/100/3' }).nextState).toBe(s)
  })
})
