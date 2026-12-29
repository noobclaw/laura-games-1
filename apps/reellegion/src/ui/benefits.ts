import { videoKey, videoCount, dailyLimit, type Slot } from '../core/growth'
import { tapRuntime, is233, adRuntime } from '../platform/bridge'
import { t } from '../i18n'
import { button as b } from './button'
import { dispatch, state as s, summary } from './session'

const today = () => Math.floor(Date.now() / 86400000)
function shareKey() {
  const prefix = 'growth/share/' + today() + '/'
  return [prefix + '1', prefix + '2'].find((k) => !s.meta.receipts[k])
}
export function placement(slot: Slot) {
  if (!adRuntime()?.available || !videoKey(s, slot, today()) || (slot === 'bonus' && !summary.shards))
    return ''
  const label =
    slot === 'gold' ? '+12G' : slot === 'refill' ? '+2 ↕' : t(slot === 'bonus' ? 'video' : 'gift.revive')
  return b(slot, '🎬 ' + label, 'gold extra')
}
export function benefits() {
  const m = s.meta,
    count = m.adCount ?? 0
  const entry = (cmd: string, title: string, subtitle: string, off = false) =>
    b(cmd, '<strong>' + title + '</strong><small>' + subtitle + '</small>', '', off)
  if (is233 && !adRuntime()?.available)
    return '<p>◆ ' + m.shards + ' 余烬碎片</p><p>每日补给可在铸炉天赋中领取。</p>'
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
    (is233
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
      !adRuntime()?.available || !videoKey(s, 'supply', today()),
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
  const ads = adRuntime()
  if (!ads) return false
  const before = s
  if (!is233 && (cmd === 'shortcut' || cmd === 'confirmGuide' || cmd === 'friends')) {
    const host = tapRuntime()
    if (!host) return false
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
  const slot = cmd as Slot
  const day = today(),
    key = videoKey(s, slot, day)
  // A publisher credit may replace the state object during playback.
  const current = () =>
    is233
      ? s.meta.runs === before.meta.runs &&
        s.seed === before.seed &&
        s.wave === before.wave &&
        s.phase === before.phase &&
        today() === day &&
        videoKey(s, slot, day) === key
      : s === before
  return ads.show(
    is233 && key ? 'video/' + day + '/' + key : key,
    s.meta.receipts,
    (receipt: string, request?: string) =>
      current() &&
      !!dispatch(
        slot === 'revive'
          ? { type: 'REVIVE_RUN', receipt }
          : { type: 'GRANT_VIDEO', slot, receipt, amount: summary.shards },
        request,
      ),
  )
}
