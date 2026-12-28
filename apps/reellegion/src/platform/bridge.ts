import { crazyBasic, crazyGames } from '../core/channel'
import { setPlatformMute } from '../engine/audio'
import { CrazyGamesBridge } from './crazygamesAdapter'
import { ios } from './iosBridge'

type Channel = 'crazygames_h5' | 'buyout_ios' | 'buyout_android' | 'buyout_steam' | 'taptap_h5'
const channel: Channel = import.meta.env.VITE_CHANNEL || 'buyout_ios'
const isTap = import.meta.env.VITE_CHANNEL === 'taptap_h5'
let adapter: ReturnType<typeof import('./taptapAdapter').connect> | undefined
export const cg = crazyGames
  ? new CrazyGamesBridge({
      basicLaunch: crazyBasic,
      onAudioMuteChange: setPlatformMute,
      onPauseChange(paused) {
        for (const element of document.querySelectorAll<HTMLElement>('main,dialog'))
          element.inert = paused
        window.dispatchEvent(
          new CustomEvent('reellegion-phase', {
            detail: paused ? 'paused' : 'active',
          }),
        )
      },
    })
  : undefined
export async function initPlatform() {
  if (cg) return cg.init()
  if (import.meta.env.VITE_CHANNEL === 'taptap_h5') {
    const { connect } = await import('./taptapAdapter')
    adapter = connect()
  }
}
function openExternalUrl(url: string) {
  if (crazyGames) return
  if (!url.startsWith('https://')) return
  if (channel === 'buyout_ios' && ios('openPrivacy', url)) return
  if (channel === 'buyout_steam' && window.__TAURI__)
    return void window.__TAURI__.core.invoke('open_link', { url })
  window.open(url, '_blank', 'noopener,noreferrer')
}
async function shareImage(data: string) {
  if (import.meta.env.VITE_CHANNEL === 'crazygames_h5' || import.meta.env.VITE_CHANNEL === 'crazygames') return
  if (channel === 'buyout_ios' && ios('shareImage', data)) return
  if (channel === 'buyout_steam' && window.__TAURI__)
    return window.__TAURI__.core.invoke('save_card', { data })
  if (navigator.share && navigator.canShare) {
    const bytes = Uint8Array.from(atob(data.split(',')[1]), (x) => x.charCodeAt(0))
    const files = [new File([bytes], 'ReelLegion.png', { type: 'image/png' })]
    try {
      if (navigator.canShare({ files })) {
        await navigator.share({ files })
        return
      }
    } catch (e) {
      if ((e as Error).name === 'AbortError') return
    }
  }
  const a = document.createElement('a')
  a.href = data
  a.download = 'ReelLegion.png'
  a.click()
}
function rate() {
  if (crazyGames) return
  if (isTap)
    return openExternalUrl(
      import.meta.env.VITE_TAPTAP_URL || 'https://www.taptap.cn/search/ReelLegion',
    )
  if (channel === 'buyout_android')
    return openExternalUrl('https://play.google.com/store/apps/details?id=com.laura.reellegion')
  if (channel === 'buyout_steam')
    return openExternalUrl(
      'https://store.steampowered.com/' +
        (import.meta.env.VITE_STEAM_APP_ID
          ? 'app/' + import.meta.env.VITE_STEAM_APP_ID + '/#app_reviews_hash'
          : 'search/?term=ReelLegion'),
    )
  const id = import.meta.env.VITE_APPLE_APP_ID
  openExternalUrl(
    id
      ? 'https://apps.apple.com/app/id' + id + '?action=write-review'
      : 'https://apps.apple.com/us/search?term=ReelLegion',
  )
}
export const platformBridge = {
  channel,
  openExternalUrl,
  shareImage,
  shareCard: shareImage,
  rate,
  requestSystemReview() {
    if (channel === 'buyout_ios') return ios('requestReview')
    if (channel === 'buyout_android' && window.ReelLegionAndroid) {
      window.ReelLegionAndroid.requestReview()
      return true
    }
    return false
  },
  haptic() {
    if (channel === 'buyout_ios') ios('haptic')
  },
  notifyReady() {
    if (channel === 'buyout_ios') ios('ready')
    cg?.loadingStop()
    adapter?.ready()
  },
  mirrorSave(raw: string) {
    return cg ? cg.mirrorSave(raw) : adapter?.write(raw)
  },
  loadMirroredSave() {
    return cg ? cg.loadMirroredSave() : adapter?.read()
  },
  isOnlinePvpEnabled: () => !!adapter?.online.available,

  get online() {
    return adapter?.online
  },
}
export function tapRuntime() {
  return adapter
}
