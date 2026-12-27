import { videoKey, videoCount, dailyLimit, type Slot } from '../core/growth'
import { crazyGames } from '../core/channel'
import { cg, tapRuntime } from '../platform/bridge'
import { t } from '../i18n'
import { button as b } from './button'
import { dispatch, state as s, summary } from './session'

const hasAds = () => (crazyGames ? cg?.adsEnabled : tapRuntime()?.ads.available)
const today = () => Math.floor(Date.now() / 86400000)
function shareKey() {
  const prefix = 'growth/share/' + today() + '/'
  return [prefix + '1', prefix + '2'].find((k) => !s.meta.receipts[k])
}
export function placement(slot: Slot) {
  if (!hasAds() || !videoKey(s, slot, today()) || (slot === 'bonus' && !summary.shards)) return ''
  const label =
    slot === 'gold'
      ? '+12G'
      : slot === 'refill'
        ? '+2 ↕'
        : t(slot === 'bonus' ? 'video' : 'gift.revive')
  return b(slot, '🎬 ' + label, 'gold extra')
}
export function benefits() {
  const m = s.meta,
    count = m.adCount ?? 0
  const entry = (cmd: string, title: string, subtitle: string, off = false) =>
    b(cmd, '<strong>' + title + '</strong><small>' + subtitle + '</small>', '', off)
  const levels = [2, 5, 10]
    .map((n, i) => {
      const theme = ['sunforge', 'eclipse', ''][i]
      const owned = count >= n
      const title = (owned ? '✓ ' : '') + t('gift.times', { n }) + ' · ' + t('gift.level' + i)
      const equip = owned && theme && m.activeTheme !== theme
      return entry(
        'theme:' + theme,
        title,
        '◆ +' + [40, 80, 150][i] + (equip ? ' · ' + t('equip') : ''),
        !equip,
      )
    })
    .join('')
  return (
    '<div class="offers perks">' +
    (crazyGames
      ? ''
      : entry(
          'shortcut',
          '📱 ' + t('gift.shortcut'),
          (m.shortcutBonus ? '✓ ' : '') + t('gift.first'),
          !!m.shortcutBonus,
        ) + entry('friends', '📤 ' + t('gift.friends'), t('gift.extra'), !shareKey())) +
    entry(
      'supply',
      '🎬 ' + t('gift.supply'),
      '+30 ' + t('shards') + ' · ' + videoCount(m.receipts, today()) + '/' + dailyLimit,
      !hasAds() || !videoKey(s, 'supply', today()),
    ) +
    levels +
    '</div><div class="row bottom">◆ ' +
    m.shards +
    '　🏆 ' +
    t('gift.total') +
    ' · ' +
    count +
    b('theme:classic', t('classic'), '', m.activeTheme === 'classic') +
    '</div>'
  )
}
export function guide() {
  return (
    '<div class="steps">📱 ⋯　→　⊞　→　🏠</div><p>' +
    t('gift.guide') +
    '</p>' +
    b('confirmGuide', t('gift.collect'), 'gold wide')
  )
}
export async function claim(cmd: string, inRun: boolean) {
  const before = s
  const slot = cmd as Slot
  const grant = (receipt: string) =>
    s === before &&
    !!dispatch(
      slot === 'revive'
        ? { type: 'REVIVE_RUN', receipt }
        : { type: 'GRANT_VIDEO', slot, receipt, amount: summary.shards },
    )
  if (crazyGames) {
    if (!['gold', 'refill', 'revive', 'supply', 'bonus'].includes(cmd)) return false
    const day = today()
    const key = videoKey(s, slot, day)
    if (!key || !(await cg?.requestRewardedAd())) return false
    return grant('video/' + day + '/' + key)
  }
  const host = tapRuntime()
  if (!host) return false
  if (cmd === 'shortcut' || cmd === 'confirmGuide' || cmd === 'friends') {
    const receipt = cmd === 'friends' ? shareKey() : 'growth/shortcut'
    if (!receipt || s.meta.receipts[receipt]) return false
    const result =
      cmd === 'friends'
        ? await host.shareToFriends()
        : cmd === 'shortcut'
          ? await host.addToDesktop()
          : 'ok'
    if (result === 'guide') return 'guide'
    return result === 'ok' && s === before && !!dispatch({ type: 'GRANT_GROWTH', receipt, inRun })
  }
  return host.ads.show(videoKey(s, slot, today()), s.meta.receipts, grant)
}
