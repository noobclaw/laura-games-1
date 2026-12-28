import { afterEach, describe, expect, it, vi } from 'vitest'
import { CrazyGamesBridge } from '../src/platform/crazygamesAdapter'
import { isAllowedCrazyGamesHost } from '../src/platform/sitelock'

describe('CrazyGames host boundary', () => {
  it.each(['crazygames.com', 'games.crazygames.com', 'a.b.crazygames.com', 'CRAZYGAMES.COM'])(
    'allows %s',
    (host) => {
      expect(isAllowedCrazyGamesHost(host)).toBe(true)
    },
  )
  it.each([
    'evilcrazygames.com',
    'crazygames.com.evil.net',
    'example.com',
    'evil-clone.example',
    '.crazygames.com',
    'example..crazygames.com',
    'localhost.example',
    '::1',
  ])('blocks %s', (host) => {
    expect(isAllowedCrazyGamesHost(host, true)).toBe(false)
  })
  it.each(['localhost', '127.0.0.1'])('requires explicit opt-in on %s', (host) => {
    expect(isAllowedCrazyGamesHost(host)).toBe(false)
    expect(isAllowedCrazyGamesHost(host, false)).toBe(false)
    expect(isAllowedCrazyGamesHost(host, true)).toBe(true)
  })
})

afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

function setup(basicLaunch = false) {
  const doc = Object.assign(new EventTarget(), { hidden: false })
  const game = {
    loadingStart: vi.fn(),
    loadingStop: vi.fn(),
    gameplayStart: vi.fn(),
    gameplayStop: vi.fn(),
    happytime: vi.fn(),
    settings: { muteAudio: false },
    addSettingsChangeListener: vi.fn<(s: (settings: { muteAudio: boolean }) => void) => void>(),
  }
  const ad = { requestAd: vi.fn() }
  const data = { getItem: vi.fn(), setItem: vi.fn() }
  const sdk = { init: vi.fn(async () => {}), game, ad, data }
  const location = { hostname: 'localhost', search: '' }
  const win = Object.assign(new EventTarget(), { CrazyGames: { SDK: sdk }, location })
  const local = { getItem: vi.fn(), setItem: vi.fn() }
  vi.stubGlobal('window', win)
  vi.stubGlobal('document', doc)
  vi.stubGlobal('localStorage', local)
  const pause = vi.fn(),
    mute = vi.fn()
  const bridge = new CrazyGamesBridge({
    basicLaunch,
    onPauseChange: pause,
    onAudioMuteChange: mute,
  })
  return { bridge, doc, win, game, ad, data, sdk, local, pause, mute }
}

describe('CrazyGames SDK v3', () => {
  it('reports each loading and gameplay transition once and blocks context menus', async () => {
    const { bridge, sdk, game, doc } = setup()
    await Promise.all([bridge.init(), bridge.init()])
    expect(sdk.init).toHaveBeenCalledTimes(1)
    expect(game.loadingStart).toHaveBeenCalledTimes(1)
    bridge.loadingStop()
    bridge.loadingStop()
    expect(game.loadingStop).toHaveBeenCalledTimes(1)
    bridge.gameplayStart()
    bridge.gameplayStart()
    bridge.gameplayStop()
    bridge.gameplayStop()
    expect(game.gameplayStart).toHaveBeenCalledTimes(1)
    expect(game.gameplayStop).toHaveBeenCalledTimes(1)
    expect(doc.dispatchEvent(new Event('contextmenu', { cancelable: true }))).toBe(false)
  })
  it('keeps SDK mute on across ad recovery and visibility transitions', async () => {
    const { game, bridge, mute, doc, pause, ad } = setup()
    game.settings.muteAudio = true
    await bridge.init()
    expect(mute).toHaveBeenLastCalledWith(true)
    const pending = bridge.requestRewardedAd()
    doc.hidden = true
    doc.dispatchEvent(new Event('visibilitychange'))
    ad.requestAd.mock.calls[0][1].adFinished()
    expect(await pending).toBe(true)
    expect(pause).toHaveBeenLastCalledWith(true)
    doc.hidden = false
    doc.dispatchEvent(new Event('visibilitychange'))
    expect(mute).toHaveBeenLastCalledWith(true)
    game.addSettingsChangeListener.mock.calls[0][0]({ muteAudio: false })
    expect(mute).toHaveBeenLastCalledWith(false)
  })
  it('disables both ad types in Basic, including local SDK mode', async () => {
    const { win, bridge, ad, mute } = setup(true)
    win.location.search = '?muteAudio=true'
    await bridge.init()
    expect(mute).toHaveBeenLastCalledWith(true)
    expect(await bridge.requestMidgameAd()).toBe(false)
    expect(await bridge.requestRewardedAd()).toBe(false)
    expect(ad.requestAd).not.toHaveBeenCalled()
  })
  it.each(['finished', 'error', 'throw', 'timeout', 'midgame'])(
    'settles once and recovers after %s',
    async (outcome) => {
      vi.useFakeTimers()
      const { game, bridge, mute, pause, ad } = setup()
      await bridge.init()
      bridge.loadingStop()
      bridge.gameplayStart()
      if (outcome === 'throw')
        ad.requestAd.mockImplementation(() => {
          throw Error('blocked')
        })
      const pending = outcome === 'midgame' ? bridge.requestMidgameAd() : bridge.requestRewardedAd()
      const [type, cb] = ad.requestAd.mock.calls[0]
      expect(type).toBe(outcome === 'midgame' ? 'midgame' : 'rewarded')
      if (outcome !== 'throw') {
        cb.adStarted()
        expect(await bridge.requestRewardedAd()).toBe(false)
        expect(mute).toHaveBeenLastCalledWith(true)
        expect(pause).toHaveBeenLastCalledWith(true)
        if (outcome === 'timeout') vi.advanceTimersByTime(65000)
        else if (outcome === 'error') cb.adError('adblock')
        else cb.adFinished()
      }
      cb.adStarted()
      cb.adFinished()
      expect(await pending).toBe(outcome === 'finished')
      expect(game.gameplayStop).toHaveBeenCalledTimes(1)
      expect(game.gameplayStart).toHaveBeenCalledTimes(2)
      expect(mute).toHaveBeenLastCalledWith(false)
      expect(pause).toHaveBeenLastCalledWith(false)
      expect(bridge.adInFlight).toBe(false)
      expect(vi.getTimerCount()).toBe(0)
    },
  )
  it('prefers SDK data, mirrors locally and survives disabled cloud storage', async () => {
    const { bridge, local, data } = setup()
    await bridge.init()
    data.getItem.mockReturnValue('cloud')
    expect(bridge.loadMirroredSave()).toBe('cloud')
    bridge.mirrorSave('new')
    for (const target of [local, data])
      expect(target.setItem).toHaveBeenCalledWith('reellegion.v1', 'new')
    const fail = () => {
      throw Error('dataModuleDisabled')
    }
    data.getItem.mockImplementation(fail)
    data.setItem.mockImplementation(fail)
    local.getItem.mockReturnValue('saved')
    expect(bridge.loadMirroredSave()).toBe('saved')
    expect(bridge.mirrorSave('offline')).toBe(true)
    expect(local.setItem).toHaveBeenLastCalledWith('reellegion.v1', 'offline')
    local.setItem.mockImplementation(fail)
    expect(bridge.mirrorSave('offline')).toBe(false)
  })
  it('continues in local mode after rejected init', async () => {
    const { bridge, sdk, local } = setup()
    sdk.init.mockRejectedValue(Error())
    await bridge.init()
    expect(bridge.adsEnabled).toBe(false)
    local.getItem.mockReturnValue('offline')
    expect(bridge.loadMirroredSave()).toBe('offline')
  })
})

describe('CrazyGames poster restrictions', () => {
  async function loadViews() {
    vi.resetModules()
    setup(true)
    vi.stubGlobal('__CG__', true)
    vi.stubGlobal('__CG_BASIC__', true)
    vi.stubGlobal('Image', class {})
    vi.stubGlobal('matchMedia', () => ({ matches: false }))
    vi.stubEnv('VITE_CHANNEL', 'crazygames_h5')
    return import('../src/ui/views')
  }
  afterEach(() => {
    vi.unstubAllEnvs()
    vi.resetModules()
  })

  it('keeps the Codex tabs but removes both paths to the share dialog', async () => {
    const { ui, modal } = await loadViews()
    ui.panel = 'codex'
    const html = modal()
    expect(html.match(/data-act="tab:/g)).toHaveLength(5)
    expect(html.includes('data-act="card"')).toBe(false)
    expect(html.includes('data-act="share"')).toBe(false)
    ui.panel = 'card'
    expect(modal()).toBe('')
  })

  it.each(['defeat', 'cleared'] as const)('keeps only playable actions on %s', async (phase) => {
    const { result } = await loadViews()
    const { state } = await import('../src/ui/session')
    state.phase = phase
    const html = result()
    expect(html).toContain('<canvas id="poster"')
    expect(html).not.toMatch(/hideSeed|privacy-toggle|data-act="(share|card)"/)
    expect(html.match(/class="row"/g) ?? []).toHaveLength(phase === 'cleared' ? 1 : 0)
    expect([...html.matchAll(/data-act="([^"]+)"/g)].map((m) => m[1])).toEqual(
      phase === 'cleared' ? ['home', 'endless', 'again'] : ['home', 'again'],
    )
  })

  it('ignores share requests even with Web Share and a download fallback available', async () => {
    await loadViews()
    const { platformBridge } = await import('../src/platform/bridge')
    const share = vi.fn(),
      canShare = vi.fn(() => false),
      click = vi.fn()
    vi.stubGlobal('navigator', { share, canShare })
    vi.stubGlobal('document', { createElement: () => ({ click }) })
    await platformBridge.shareImage('data:image/png;base64,AA==')
    expect(canShare).not.toHaveBeenCalled()
    expect(share).not.toHaveBeenCalled()
    expect(click).not.toHaveBeenCalled()
  })
})
