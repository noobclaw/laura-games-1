// Build flags default to the restricted release when imported outside the packager.
const local = typeof CG_ALLOW_LOCALHOST !== 'undefined' && CG_ALLOW_LOCALHOST
const basic = typeof CG_BASIC_LAUNCH === 'undefined' || CG_BASIC_LAUNCH

export function isAllowedCrazyGamesHost(hostname, allowLocalhost = local) {
  const host = String(hostname || '').toLowerCase()
  if (allowLocalhost && (host === 'localhost' || host === '127.0.0.1')) return true
  const domain = 'crazygames.com'
  if (host === domain) return true
  return host.endsWith('.' + domain) && host.slice(0, -domain.length - 1).split('.')
    .every(label => /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/.test(label))
}

export function enforceCrazyGamesSitelock() {
  if (isAllowedCrazyGamesHost(window.location.hostname)) return true
  document.body.textContent = 'Available only on CrazyGames'
  document.body.style.cssText = 'display:grid;place-items:center;background:#081619;color:#ffe4a2;font:600 18px system-ui;text-align:center'
  return false
}

export function createCrazyGamesPlatform(basicLaunch = basic) {
  let sdk, initializing, ready = false, requested = false, playing = false
  let muted = false, blurred = false, pending = false, showing = false
  const bridge = {
    crazygames: true, cn: false, basicLaunch, enforceSitelock: enforceCrazyGamesSitelock,
    onAudioMuteChange() {}, onPauseChange() {},
    init() { return initializing || (initializing = initialize()) },
    ready() {
      if (ready) return
      ready = true
      signal('loadingStop')
      syncGameplay()
    },
    setGameplay(active) { requested = !!active; syncGameplay() },
    happytime() { signal('happytime') },
    read(key) {
      try {
        const value = sdk?.data?.getItem(key)
        if (value != null) return value
      } catch {}
      try { return window.localStorage.getItem(key) } catch { return null }
    },
    write(key, value) {
      try {
        if (sdk?.data?.setItem) return sdk.data.setItem(key, value)
      } catch {}
      try { window.localStorage.setItem(key, value) } catch {}
    },
    reward: () => basicLaunch ? Promise.resolve(false) : request('rewarded'),
    midgame: () => basicLaunch ? Promise.resolve(false) : request('midgame')
  }
  function signal(event) {
    try { sdk?.game?.[event]?.() } catch {}
  }
  function paused() { return showing || blurred || document.hidden }
  function syncGameplay() {
    const active = ready && requested && !paused()
    if (active === playing) return
    playing = active
    signal(active ? 'gameplayStart' : 'gameplayStop')
  }
  function sync() {
    bridge.onAudioMuteChange(muted || paused())
    bridge.onPauseChange(paused())
    syncGameplay()
  }
  async function initialize() {
    document.addEventListener('contextmenu', e => e.preventDefault())
    document.addEventListener('visibilitychange', sync)
    window.addEventListener('blur', () => { blurred = true; sync() })
    window.addEventListener('focus', () => { blurred = false; sync() })
    try {
      sdk = window.CrazyGames?.SDK
      await sdk?.init()
    } catch { sdk = null }
    muted = local && new URLSearchParams(window.location.search).get('muteAudio') === 'true'
    try {
      muted ||= sdk?.game?.settings?.muteAudio === true
      sdk?.game?.addSettingsChangeListener?.(settings => {
        if (typeof settings?.muteAudio === 'boolean') muted = settings.muteAudio
        sync()
      })
    } catch {}
    sync()
    signal('loadingStart')
  }
  async function request(type) {
    // Keep the ad implementation out of Basic output even before string encoding.
    if (typeof CG_BASIC_LAUNCH !== 'undefined' && CG_BASIC_LAUNCH) return false
    if (pending || !sdk || paused()) return false
    pending = true
    return new Promise(resolve => {
      let settled = false
      function finish(success) {
        if (settled) return
        settled = true
        clearTimeout(timer)
        pending = showing = false
        sync()
        resolve(success && type === 'rewarded')
      }
      const timer = setTimeout(() => finish(false), 65000)
      try {
        const result = sdk.ad.requestAd(type, {
          adStarted() {
            if (settled || showing) return
            showing = true
            sync()
          },
          adFinished: () => finish(true),
          adError: () => finish(false)
        })
        result?.catch?.(() => finish(false))
      } catch { finish(false) }
    })
  }
  return bridge
}

export const platform = createCrazyGamesPlatform()
