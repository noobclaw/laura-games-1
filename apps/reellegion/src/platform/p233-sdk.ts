import { P233RewardedAds } from './p233-ads'
import { Publisher, timed, type PublisherAPI } from './p233-publisher'
import './p233.css'

type Config = {
  gameId: string
  appKey: string
  cpId: string
  gamePackageName: string
  leaderboardId: string
}
declare const __P233_CONFIG__: Config
type Status = { allowed: boolean; reason?: string }
type User = { uid?: string; userIcon?: string | null; userName?: string | null }
type Session = { status: string; code?: string; userInfo?: User }
type Row = { rank?: number; nickname?: string; displayScore?: string; score?: number }
interface SDK extends PublisherAPI {
  init(
    config: Omit<Config, 'leaderboardId' | 'gameId'> & { gameId: number },
  ): Promise<{ platform: string; canAutoLogin: boolean }>
  onPlayStatusChange(fn: (s: Status) => void): void
  getPlayStatus(): Status
  getUserInfo?(): User | null
  login(): Promise<Session>
  fetchUserInfo(permissions: string[]): Promise<Session>
  openLeaderboard?(id?: string): Promise<void>
  getLeaderboardData(options: {
    leaderboardId: string
    scope: 1
    pageSize: number
  }): Promise<{ items: Row[] }>
  submitScore(options: { leaderboardId: string; score: number }): Promise<unknown>
  openSharePopup(options: {
    copyToClipboard: true
  }): Promise<{ shareText: string; copied: boolean } | undefined>
  openCreatorInfo?(): Promise<void>
}
declare global {
  interface Window {
    '233DS'?: SDK
    ready: boolean
  }
}
const messages: Record<string, string> = {
  REAL_NAME_REQUIRED: '请先在 233 乐园完成实名认证。',
  PLAY_TIME_LIMIT: '已到休息时间，下次再来指挥军团吧！',
  PLAY_TIME_CHECK_PENDING: '正在确认剩余游戏时间，请稍候…',
  PLAY_TIME_CHECK_FAILED: '暂时无法确认游戏时间，请检查网络并等待恢复。',
}
function scriptReady() {
  const el = document.getElementById('ds233')
  if (window['233DS'] || !el || document.readyState === 'complete') return Promise.resolve()
  return new Promise<void>((resolve) => {
    const done = () => {
      clearTimeout(timer)
      resolve()
    }
    const timer = window.setTimeout(done, 15000)
    el.addEventListener('load', done, { once: true })
    el.addEventListener('error', done, { once: true })
    window.addEventListener('load', done, { once: true })
  })
}

export function connect(credit: (id: string, n: number) => boolean, received: (id: string) => boolean) {
  const { gameId, appKey, cpId, gamePackageName, leaderboardId } = __P233_CONFIG__
  const refresh = () => window.dispatchEvent(new Event('p233change'))
  const panel = document.getElementById('playLimit')!
  let restricted = false,
    inside = false,
    authenticated = false,
    auto = false,
    attempted = false
  let sdk: SDK | undefined, publisher: Publisher | undefined, pending: Promise<boolean> | undefined
  let epoch = 0,
    name = '',
    avatar = '',
    hint = '正在连接 233 乐园…'
  const ads = new P233RewardedAds(() => restricted, refresh)
  const profile = () => ({ name: name || '军团长', avatar, authHint: hint, authenticated })
  function failed(e: unknown) {
    if ((e as { code?: string })?.code === 'SESSION_EXPIRED') {
      authenticated = false
      epoch++
      publisher?.reset()
      name = avatar = ''
      hint = '登录已过期，可重新同步。'
      refresh()
    }
  }
  function status(value: Status) {
    const reason = value?.reason || ''
    if (reason === 'SESSION_EXPIRED') failed({ code: reason })
    const stop = Object.prototype.hasOwnProperty.call(messages, reason)
    if (!stop && value?.allowed !== true) return
    panel.querySelector('p')!.textContent = stop ? messages[reason] : ''
    panel.hidden = !stop
    if (stop === restricted) return
    restricted = stop
    epoch++
    publisher?.reset()
    if (stop) ads.stop()
    window.dispatchEvent(new CustomEvent('reellegion-phase', { detail: stop ? 'paused' : 'active' }))
    window.dispatchEvent(new Event('p233limit'))
    if (!stop) {
      ads.probe()
      if (sdk) void sync().catch(failed)
    }
  }
  function allowed() {
    if (!sdk || restricted) return false
    try {
      const before = epoch
      const state = sdk.getPlayStatus()
      if (before !== epoch) return false
      status(state)
      return !restricted && state.allowed === true
    } catch {
      return false
    }
  }
  function identify(user?: User) {
    if (typeof user?.userName === 'string' && user.userName.trim())
      name = Array.from(user.userName.trim()).slice(0, 24).join('')
    if (typeof user?.userIcon === 'string') {
      try {
        const url = new URL(user.userIcon.replace(/^http:/i, 'https:'))
        if (url.protocol === 'https:' && !url.username && !url.password) avatar = url.href
      } catch {}
    }
    authenticated = true
    hint = '已同步 233 乐园账号，进度保存在本机。'
    refresh()
  }
  async function accept(user?: User) {
    if (!sdk || !allowed()) return false
    identify(user)
    if (inside) publisher?.sync()
    if (restricted || !authenticated) return false
    const id = epoch
    try {
      const info = await timed(sdk.fetchUserInfo(['user_info']))
      if (id !== epoch || restricted) return false
      if (info?.status === 'success') identify(info.userInfo)
      else failed(info)
    } catch (e) {
      if (id === epoch) failed(e)
    }
    return authenticated && !restricted
  }
  async function authenticate() {
    await ready
    if (!sdk || restricted) return false
    if (authenticated && allowed()) return true
    if (restricted) return false
    const id = epoch
    hint = '正在同步头像与昵称…'
    refresh()
    try {
      const result = await timed(sdk.login(), 30000)
      if (id !== epoch || restricted) return false
      if (result?.status === 'success') return await accept(result.userInfo)
      failed(result)
    } catch (e) {
      if (id === epoch) failed(e)
    }
    if (id === epoch) hint = '暂未同步，可稍后重试。'
    return false
  }
  function login() {
    if (!pending)
      pending = authenticate().finally(() => {
        pending = undefined
        refresh()
      })
    return pending
  }
  async function sync() {
    if (!sdk || restricted) return
    const canPlay = allowed()
    if (restricted) return
    if (authenticated) {
      if (canPlay && inside) publisher?.sync()
      return
    }
    let user
    try {
      user = sdk.getUserInfo?.()
    } catch {}
    if (canPlay && user?.uid) await accept(user)
    else if (canPlay && inside && auto && !attempted) {
      attempted = true
      await login()
    }
  }
  async function initialize() {
    if (!Number.isSafeInteger(+gameId) || +gameId <= 0 || !appKey || !cpId || !gamePackageName) {
      hint = '当前使用本机存档，账号服务尚未开通。'
      return
    }
    await scriptReady()
    try {
      const client = window['233DS']
      if (!client) throw Error()
      client.onPlayStatusChange(status)
      if (restricted) return
      const info = await timed(client.init({ gameId: +gameId, appKey, cpId, gamePackageName }), 18000)
      sdk = client
      inside = info.platform === 'inside'
      auto = info.canAutoLogin === true
      hint = '可手动同步 233 乐园头像与昵称。'
      publisher = new Publisher(
        client,
        () => inside && authenticated && allowed() && authenticated,
        refresh,
        credit,
        received,
        failed,
      )
    } catch {
      hint = '账号服务暂不可用，进度保存在本机。'
    }
  }
  const ready = initialize()
  void ready
    .then(() => {
      refresh()
      return sync()
    })
    .catch(failed)
  document.getElementById('ad233')?.addEventListener('load', () => ads.probe())
  ads.probe()
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden && !restricted) {
      ads.probe()
      void sync().catch(failed)
    }
  })
  async function rank() {
    if (!(await login()) || !sdk || !allowed() || !authenticated) return '暂时无法查看军团波次榜。'
    if (sdk.openLeaderboard) {
      await sdk.openLeaderboard(leaderboardId || undefined)
      return ''
    }
    if (!leaderboardId) return '军团波次榜尚未开放。'
    const page = await timed(sdk.getLeaderboardData({ leaderboardId, scope: 1, pageSize: 20 }))
    return (
      page.items
        .map((r) => [r.rank ?? '—', r.nickname || '军团长', r.displayScore ?? r.score ?? '—'].join('　'))
        .join('\n') || '暂无排名'
    )
  }
  async function submit(wave: number, wins: number) {
    const score = wave * 100 + Math.min(99, wins)
    if (
      !leaderboardId ||
      !Number.isSafeInteger(score) ||
      score < 1 ||
      !sdk ||
      !authenticated ||
      !allowed() ||
      !authenticated
    )
      return
    try {
      await sdk.submitScore({ leaderboardId, score })
    } catch (e) {
      failed(e)
    }
  }
  async function share(wave: number) {
    const summary = '我在《齿轮铸炉军团》用符阵军团冲到了第 ' + wave + ' 波！来比比谁的阵容更能打～'
    await ready
    if (restricted) return ''
    if (sdk) {
      try {
        const result = await timed(sdk.openSharePopup({ copyToClipboard: true }))
        if (!result) return { native: true, text: summary }
        return summary + '\n' + (result.shareText || '')
      } catch (e) {
        failed(e)
      }
    }
    return summary
  }
  const canOpenCreatorInfo = () => !restricted && typeof sdk?.openCreatorInfo === 'function'
  return {
    ads,
    profile,
    login,
    rank,
    submit,
    share,
    failed,
    canOpenCreatorInfo,
    blocked: () => restricted,
    canLogin: () => !!sdk && !restricted,
    creator: () => canOpenCreatorInfo() && sdk?.openCreatorInfo?.(),
    hasActivity: () => !restricted && publisher?.hasActivity(),
    activity: () => publisher?.open(),
  }
}
