import {codes, locale} from '../i18n/translations.js'

export function mapPlatformLanguage(rawLang) {
  return codes[locale(typeof rawLang === 'string' ? rawLang.trim() : '')]
}

export function createPlaygamaPlatform(getBridge = () => window.bridge) {
  let sdk, initialization, pendingAd = null
  let platformAudioEnabled = true, platformPaused = false, blurred = false, adShowing = false
  let paused, muted, readySent = false, requested = false, playing = false, lastLevel = ''
  const lastWritten = new Map()
  const doc = typeof document !== 'undefined' ? document : null
  const win = typeof window !== 'undefined' ? window : null

  function safely(call) {
    try { return Promise.resolve(call()).catch(() => {}) } catch (_) { return Promise.resolve() }
  }
  function send(name, data) {
    const id = sdk?.PLATFORM_MESSAGE?.[name.toUpperCase()] || name
    safely(() => data ? sdk.platform.sendMessage(id, data) : sdk.platform.sendMessage(id))
  }
  function syncGameplay() {
    const active = readySent && requested && !paused
    if (playing === active) return
    playing = active
    send(active ? 'gameplay_started' : 'gameplay_stopped')
  }
  function sync() {
    const nextPause = Boolean(adShowing || platformPaused || blurred || doc?.hidden)
    const nextMute = !platformAudioEnabled || nextPause
    const changed = paused !== nextPause
    paused = nextPause
    if (muted !== nextMute) {
      muted = nextMute
      api.onAudioMuteChange?.(muted)
    }
    if (changed) api.onPauseChange?.(paused)
    syncGameplay()
  }
  async function initialize() {
    doc?.addEventListener('contextmenu', event => event.preventDefault())
    doc?.addEventListener('visibilitychange', sync)
    win?.addEventListener('blur', () => { blurred = true; sync() })
    win?.addEventListener('focus', () => { blurred = false; sync() })
    try {
      sdk = getBridge()
      try { sdk.engine = 'javascript' } catch (_) {}
      try { sdk.gameVersion = '1.1.1' } catch (_) {}
      await sdk.initialize()
      safely(() => sdk.setGameLoadingProgress?.(50))
      platformAudioEnabled = sdk.platform?.isAudioEnabled !== false
      platformPaused = sdk.platform?.isPaused === true
      const events = sdk.EVENT_NAME || {}
      sdk.platform?.on?.(events.PAUSE_STATE_CHANGED || 'pause_state_changed', value => {
        platformPaused = value === true
        sync()
      })
      sdk.platform?.on?.(events.AUDIO_STATE_CHANGED || 'audio_state_changed', value => {
        platformAudioEnabled = value !== false
        sync()
      })
      const ads = sdk.advertisement
      ads?.on?.(events.INTERSTITIAL_STATE_CHANGED || 'interstitial_state_changed', state => handleAd('interstitial', state))
      ads?.on?.(events.REWARDED_STATE_CHANGED || 'rewarded_state_changed', state => handleAd('rewarded', state))
    } catch (_) {
      sdk = null
    }
    sync()
  }
  function levelEvent(name, world, level) {
    const data = {world: String(world), level: String(level)}
    const signature = name + JSON.stringify(data)
    if (lastLevel === signature) return
    lastLevel = signature
    send(name, data)
  }

  function settle(ad, result) {
    if (pendingAd !== ad) return
    clearTimeout(ad.timer)
    pendingAd = null
    adShowing = false
    sync()
    ad.resolve(result)
  }
  function handleAd(type, state) {
    const ad = pendingAd
    if (!ad || ad.type !== type) return
    if (state === 'opened' && !ad.opened) {
      ad.opened = adShowing = true
      clearTimeout(ad.timer)
      ad.timer = setTimeout(() => settle(ad, false), type === 'rewarded' ? 90000 : 65000)
      sync()
    } else if (state === 'rewarded' && type === 'rewarded') ad.earned = true
    else if (state === 'closed') settle(ad, type === 'interstitial' || ad.earned)
    else if (state === 'failed') settle(ad, false)
  }
  function show(type, placement) {
    const rewarded = type === 'rewarded'
    if (pendingAd || paused || (rewarded ? !api.canReward() : !readySent || !sdk?.advertisement?.isInterstitialSupported))
      return Promise.resolve(false)
    return new Promise(resolve => {
      const ad = pendingAd = {type, resolve, opened: false, earned: false}
      const fail = () => settle(ad, false)
      ad.timer = setTimeout(fail, rewarded ? 10000 : 8000)
      try {
        const ads = sdk.advertisement
        Promise.resolve(rewarded ? ads.showRewarded(placement) : ads.showInterstitial(placement)).catch(fail)
      } catch (_) { fail() }
    })
  }

  const api = {
    playgama: true, cn: false,
    init() { return initialization || (initialization = initialize()) },
    getLanguageIndex(list) {
      return Math.max(0, list.indexOf(mapPlatformLanguage(sdk?.platform?.language)))
    },
    async loadState(profileKey, langKey) {
      try {
        const [raw, lang] = await sdk.storage.get([profileKey, langKey], false)
        const profile = raw && typeof raw === 'object' ? JSON.stringify(raw) : raw
        return {profile: typeof profile === 'string' ? profile : null, lang: typeof lang === 'string' ? lang : null}
      } catch (_) { return {profile: null, lang: null, unavailable: true} }
    },
    write(key, value) {
      if (!sdk?.storage || lastWritten.get(key) === value) return
      lastWritten.set(key, value)
      const retry = () => { if (lastWritten.get(key) === value) lastWritten.delete(key) }
      try { return Promise.resolve(sdk.storage.set(key, value)).catch(retry) } catch (_) { retry() }
    },
    flush() { return safely(() => sdk?.storage?.flush?.()) },
    ready() {
      if (readySent) return
      readySent = true
      safely(() => sdk?.setGameLoadingProgress?.(100))
      send('game_ready')
      syncGameplay()
    },
    setGameplay(active) { requested = Boolean(active); syncGameplay() },
    levelStarted(world, level) { levelEvent('level_started', world, level) },
    levelCompleted(world, level) { levelEvent('level_completed', world, level) },
    levelFailed(world, level) { levelEvent('level_failed', world, level) },
    achievement() { send('player_got_achievement') },
    interstitial(placement = 'act_transition') { return show('interstitial', placement) },
    canReward() { return Boolean(sdk?.advertisement?.isRewardedSupported) },
    reward(placement = 'reroll') { return show('rewarded', placement) }
  }
  return api
}

export const platform = createPlaygamaPlatform()
