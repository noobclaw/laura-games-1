import { afterEach, expect, it, vi } from 'vitest'
import {
  createPlaygama,
  keys,
  placements,
  mapPlatformLanguage,
  type Bridge,
} from '../src/platform/playgama'
import config from '../playgama-bridge-config.json'

const common = '../scripts/playgama-common.mjs'
const { validateConfig } = await import(common)
it('validates the closed v2 release profile and every placement reference', () => {
  validateConfig(config)
  expect(config.advertisement.rewarded.placements.map((p) => p.id).sort()).toEqual(
    Object.values(placements).sort(),
  )
  for (const edit of [
    { version: 1 },
    { $schema: '' },
    { sendAnalyticsEvents: false },
    { device: { ...config.device, unexpected: true } },
    { device: { ...config.device, supportedOrientations: ['landscape', 'square'] } },
    { advertisement: { ...config.advertisement, minimumDelayBetweenInterstitial: '60' } },
    { advertisement: { ...config.advertisement, adUnitId: 'test' } },
  ])
    expect(() => validateConfig({ ...config, ...edit })).toThrow()
  for (const kind of ['interstitial', 'rewarded'] as const) {
    const unit = config.advertisement[kind]
    for (const patch of [
      { preloadOnStart: true },
      { preloadOnStart: 'absent' },
      { placementFallback: 'unknown' },
      { disable: 1 },
      { placements: [] },
      { placements: [{ id: 4 }] },
      { placements: unit.placements.concat(unit.placements) },
      { placements: unit.placements.map((p) => ({ ...p, unknown: false })) },
    ]) {
      expect(() =>
        validateConfig({
          ...config,
          advertisement: { ...config.advertisement, [kind]: { ...unit, ...patch } },
        }),
      ).toThrow()
    }
  }
})
it.each([
  [' zh_HK ', 'zh-Hant'],
  ['zh-TW', 'zh-Hant'],
  ['zh-Hans', 'zh-Hans'],
  ['zh', 'zh-Hans'],
  ['pt-PT', 'pt-BR'],
  ['ja-JP', 'ja'],
  ['ko', 'ko'],
  ['de', 'de'],
  ['es', 'es'],
  ['fr', 'fr'],
  ['it', 'it'],
  ['ar', 'en'],
  ['', 'en'],
])('maps %s to %s', (input, output) => expect(mapPlatformLanguage(input)).toBe(output))

function host() {
  const events = new Map<string, Function>()
  const on = (key: string, fn: Function) => {
    events.set(key, fn)
  }
  const emit = (type: string, value: string | boolean) =>
    events.get(type + '_state_changed')!(value)
  const set = vi.fn(),
    sendMessage = vi.fn(),
    get = vi.fn(async () => ['{}', null, 'fr'])
  const ads = {
    on,
    isRewardedSupported: true,
    isInterstitialSupported: true,
    showRewarded: vi.fn(),
    showInterstitial: vi.fn(),
  }
  const platform = { on, isPaused: false, isAudioEnabled: true, sendMessage, language: 'ja' }
  const sdk: Bridge = {
    engine: '',
    gameVersion: '',
    initialize: vi.fn(async () => {}),
    setGameLoadingProgress: vi.fn(),
    platform,
    storage: { get, set, flush: vi.fn() },
    advertisement: ads,
  }
  const api = createPlaygama(() => sdk)
  api.onMute = vi.fn()
  api.onPause = vi.fn()
  return { api, sdk, ads, platform, emit, get, set, sendMessage }
}
afterEach(() => {
  vi.useRealTimers()
})
it('initializes once, reads raw strings and only writes changed positional pairs', async () => {
  const { api, sdk, set, get, sendMessage } = host()
  await Promise.all([api.init(), api.init()])
  expect(sdk.initialize).toHaveBeenCalledTimes(1)
  expect(get).toHaveBeenCalledWith(Object.values(keys), false)
  expect(api.language()).toBe('ja')
  expect(api.read(keys.language)).toBe('fr')
  await api.write(keys.save, '{}')
  await api.write(keys.prefs, '{"mute":true}')
  await api.write(keys.prefs, '{"mute":true}')
  expect(set.mock.calls).toEqual([[keys.prefs, '{"mute":true}']])
  api.ready()
  api.ready()
  expect(sdk.setGameLoadingProgress).toHaveBeenNthCalledWith(1, 50)
  expect(sdk.setGameLoadingProgress).toHaveBeenNthCalledWith(2, 100)
  expect(sendMessage.mock.calls).toEqual([['game_ready']])
})
it('retries rejected writes and protects unreadable saves', async () => {
  const h = host()
  await h.api.init()
  h.set.mockRejectedValueOnce(Error())
  h.api.onWriteError = vi.fn()
  await h.api.write(keys.save, 'next')
  expect(h.api.onWriteError).toHaveBeenCalledOnce()
  await h.api.write(keys.save, 'next')
  expect(h.set).toHaveBeenCalledTimes(2)
  const broken = host()
  broken.get.mockRejectedValueOnce(Error())
  await broken.api.init()
  expect(() => broken.api.write(keys.save, 'fresh')).toThrow()
  expect(broken.set).not.toHaveBeenCalled()
})
it('aggregates initial and live platform, ad and gameplay states', async () => {
  const { api, platform, emit, sdk, sendMessage } = host()
  platform.isPaused = true
  platform.isAudioEnabled = false
  await api.init()
  api.ready()
  api.gameplay(true)
  expect(api.onPause).toHaveBeenCalledWith(true)
  expect(api.onMute).toHaveBeenCalledWith(true)
  expect(sdk.storage.flush).toHaveBeenCalledOnce()
  emit('pause', false)
  expect(api.onMute).toHaveBeenCalledTimes(1)
  emit('audio', true)
  expect(api.onMute).toHaveBeenLastCalledWith(false)
  api.gameplay(true)
  const ad = api.interstitial('wave_clear')
  emit('interstitial', 'opened')
  emit('pause', true)
  emit('interstitial', 'closed')
  expect(await ad).toBe(true)
  expect(api.onPause).toHaveBeenLastCalledWith(true)
  emit('pause', false)
  api.gameplay(false)
  expect(sendMessage.mock.calls.map((e) => e[0])).toEqual([
    'game_ready',
    'gameplay_started',
    'gameplay_stopped',
    'gameplay_started',
    'gameplay_stopped',
  ])
})
it('gates ads on ready, support, host pause and cross-unit lock', async () => {
  const { api, ads, emit } = host()
  await api.init()
  expect(await api.interstitial('run_end')).toBe(false)
  api.ready()
  ads.isRewardedSupported = false
  expect(await api.reward('gold')).toBe(false)
  ads.isRewardedSupported = true
  emit('pause', true)
  expect(await api.reward('gold')).toBe(false)
  emit('pause', false)
  const ad = api.interstitial('run_end')
  expect(await api.reward('revive')).toBe(false)
  expect(ads.showRewarded).not.toHaveBeenCalled()
  expect(ads.showInterstitial).toHaveBeenCalledWith('run_end')
  emit('interstitial', 'failed')
  expect(await ad).toBe(false)
  ads.showRewarded.mockRejectedValueOnce(Error())
  expect(await api.reward('gold')).toBe(false)
  expect(api.busy).toBe(false)
})
it.each([
  ['closed', false],
  ['failed', false],
  ['rewarded,failed', false],
  ['closed,rewarded', false],
  ['rewarded,closed', true],
] as const)('reward sequence %s', async (sequence, result) => {
  const { api, emit } = host()
  await api.init()
  api.ready()
  const ad = api.reward('supply')
  emit('rewarded', 'opened')
  emit('interstitial', 'closed')
  expect(api.busy).toBe(true)
  for (const event of sequence.split(',')) emit('rewarded', event)
  expect(await ad).toBe(result)
  expect(api.busy).toBe(false)
})
it.each(['rewarded', 'interstitial'])(
  'releases silent and opened %s ads on separate deadlines',
  async (type) => {
    vi.useFakeTimers()
    const { api, emit } = host()
    await api.init()
    api.ready()
    const show = () => (type === 'rewarded' ? api.reward('bonus') : api.interstitial('wave_clear'))
    const loading = show()
    vi.advanceTimersByTime(type === 'rewarded' ? 10000 : 8000)
    expect(await loading).toBe(false)
    const opened = show()
    emit(type, 'opened')
    if (type === 'rewarded') emit(type, 'rewarded')
    vi.advanceTimersByTime(10000)
    expect(api.busy).toBe(true)
    vi.advanceTimersByTime(type === 'rewarded' ? 80000 : 55000)
    expect(await opened).toBe(false)
    expect(api.onPause).toHaveBeenLastCalledWith(false)
  },
)
