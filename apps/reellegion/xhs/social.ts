import { button as b } from './button'
import {
  state as s,
  summary,
  best,
  gifts,
  grant,
  committing,
  persist,
  revive,
  dateKey,
} from './session'
import {
  call,
  has,
  canSave,
  challenge,
  screen,
  warning,
  ranks,
  ranking,
  canTip,
  firstResult,
} from '../host'
import { mix, prefs, sound } from '../engine/audio'
import { sprite } from '../engine/sprites'
import { poster, comment, verdict } from './poster'
import { dailyChallenge } from '../core'
import { ui } from './views'
import { openCommunity } from './community'

const names = ['军费补给', '发条微调包', '传奇锻炉大礼包']
const rewards = [
  '军费 +80 · 免费重摇 +2',
  '微调 +3 · 复活护盾 ×1',
  '军费 +40 · 微调 +1<br>职业手册 +1 · 今日全核心畅玩',
]
let sharing = false,
  board = 1,
  period = 'all',
  tall = false
const canComment = () => has('interactionOpenApi', 9490) && has('writeTempFile')
const available = () => has('share', 9530) || has('postNote') || canComment()
export function entry() {
  if (!available() || s.practice) return ''
  return b(
    'ladder',
    '今日分享 ' +
      gifts.count +
      '/3 · ' +
      (gifts.count === 3 ? '奖励已领完' : '再分享领 ' + names[gifts.count]),
    'feature',
  )
}
export function homeTools() {
  return (
    socialPair() +
    '<div class="extras">' +
    entry() +
    (ranks() ? b('rank', '排行榜') : '') +
    (canTip() ? b('tip', '赞赏作者') : '') +
    '</div>'
  )
}
export function theme() {
  return (
    '<div class="row">' +
    ['classic', 'sunforge', 'eclipse']
      .map((key, i) =>
        b(
          'theme:' + key,
          ['经典铸炉', '鎏金铸炉', '蚀月星辉'][i],
          s.meta.activeTheme === key ? 'on' : '',
        ),
      )
      .join('') +
    '</div>'
  )
}
const canAlbum = () => has('saveMediaToPhotosAlbum') || has('saveImageToPhotosAlbum', 9420)
function socialPair() {
  return (
    '<div class="socialPair">' +
    b('pk', '评论区晒军团', 'mint') +
    b('note', '分享笔记', 'gold') +
    '</div>'
  )
}
function publish() {
  return (
    socialPair() +
    '<div class="publish">' +
    (has('share', 9530) ? b('share', '分享好友') : '') +
    (canAlbum() ? b('album', '保存相册') : '') +
    '</div>'
  )
}
export function result() {
  return (
    '<div class="report"><div class="print"><canvas id="poster"></canvas>' +
    b('format', tall ? '切换 4∶5' : '切换 3∶4') +
    '</div>' +
    '<section><h2>' +
    verdict() +
    '　<small>通过 ' +
    summary.passed +
    ' 波 · 战力 ' +
    summary.power +
    ' · 余烬 +' +
    summary.shards +
    '</small></h2>' +
    '<div id="comment"></div>' +
    publish() +
    entry() +
    '<div class="route">' +
    b('home', '大厅') +
    (ranks() ? b('rank', '双榜') : '') +
    (canTip() ? b('tip', '自愿赞赏') : '') +
    (s.phase === 'defeat' && gifts.shield && !s.daily
      ? b('shield', '护盾续战 ×' + gifts.shield, 'mint')
      : '') +
    (s.phase === 'cleared' ? b('endless', '无尽', 'mint') : '') +
    b('again', '再战一局', 'gold') +
    '</div>' +
    '<div class="follow">作者主页还有更多免下载小游戏，点胶囊 ··· 可关注追更</div></section></div>'
  )
}
const shell = (title: string, body: string) =>
  '<div class="bar"><h2>' + title + '</h2>' + b('close', '×', 'x') + '</div>' + body
const periods = ['all', 'month', 'week', 'day']
let preview = ''
export function panel() {
  if (ui.panel === 'socialPreview')
    return shell(
      '军团战报 · 可截图保存',
      '<img class="socialPreview" alt="军团战报" src="' + preview + '">',
    )
  preview = ''
  if (ui.panel === 'card') return shell('军团战报', '<canvas id="poster"></canvas>' + publish())
  if (ui.panel === 'rank')
    return shell(
      '军团排行榜',
      '<div class="row">' +
        [1, 2]
          .map((i) =>
            b(
              'board:' + i,
              (i === 1 ? '通过波次' : '军团战力') + ' · 最佳 ' + best[i - 1],
              board === i ? 'on' : '',
            ),
          )
          .join('') +
        '</div><div class="row">' +
        periods
          .map((p, i) =>
            b('period:' + p, ['总榜', '月榜', '周榜', '日榜'][i], period === p ? 'on' : ''),
          )
          .join('') +
        '</div><div id="scores">正在查看战绩…</div>',
    )
  if (ui.panel !== 'ladder') return ''
  const n = gifts.count
  const stock = gifts.gold || gifts.free || gifts.nudge || gifts.manual
  return shell(
    '今日分享 ' + n + '/3　·　每日补给',
    '<div class="tiers">' +
      names
        .map(
          (name, i) =>
            '<article class="' +
            (n === i ? 'current' : '') +
            '">' +
            sprite(['coin', 'wild_gear', 'crown'][i]) +
            '<div><strong>' +
            (i + 1) +
            '　' +
            name +
            '</strong><p>' +
            rewards[i] +
            '</p></div><small>' +
            (i < n ? '已领取' : i === n ? '下一档' : '待领取') +
            '</small></article>',
        )
        .join('') +
      '</div>' +
      '<p class="stock">' +
      (stock
        ? '待入军营 · ' +
          gifts.gold +
          ' 金币 / ' +
          gifts.free +
          ' 重摇 / ' +
          gifts.nudge +
          ' 微调 / ' +
          gifts.manual +
          ' 手册'
        : '普通战役即用，结算后留给下一局') +
      '　护盾 ×' +
      gifts.shield +
      '</p>' +
      (n === 3
        ? '<strong>今日已全部领取，明天再来</strong>'
        : '<div class="route">' +
          (has('share', 9530)
            ? b('send', '分享好友领' + names[n], 'gold', sharing || !canSave())
            : '') +
          (canComment() ? b('pk', '评论区晒军团', 'mint', sharing || !canSave()) : '') +
          (has('postNote') ? b('note', '分享笔记', 'gold', sharing || !canSave()) : '') +
          '</div>') +
      '<small>评论、笔记和好友分享共用 3 次 · 取消或保存图片不计次</small>',
  )
}

function cancelled(r: any) {
  return (
    !r ||
    r.cancel ||
    r.canceled ||
    r.cancelled ||
    r.isCancel ||
    r.isCancelled ||
    r.isCanceled ||
    r.success === false ||
    r.published === false ||
    r.routed === false ||
    r.shared === false ||
    r.completed === false ||
    /cancel|fail|取消/i.test([r.errMsg, r.status, r.result, r.message].join(' '))
  )
}
async function album(filePath: string) {
  if (has('saveMediaToPhotosAlbum')) {
    const r = await call('saveMediaToPhotosAlbum', { items: [{ type: 'image', filePath }] }, 15000)
    if (cancelled(r) || r.results?.[0]?.errCode !== 0) throw Error()
  } else {
    const r = await call('saveImageToPhotosAlbum', { filePath }, 15000)
    if (cancelled(r) || r.errMsg !== 'saveImageToPhotosAlbum:ok') throw Error()
  }
}
async function media(action: string, render: () => void, flash: (s: string) => void) {
  if (sharing) return
  const day = dateKey(),
    n = gifts.count,
    run = s.meta.runs,
    home = ui.home
  sharing = true
  try {
    let result
    if (action === 'send') result = await call('share', { type: 'card' }, 15000)
    else {
      const canvas = document.createElement('canvas')
      const primary = action === 'pk' || action === 'note'
      poster(canvas, !primary && tall)
      const data = canvas.toDataURL('image/png')
      const snapshot = JSON.stringify({
        level: 1,
        seed: s.seed,
        bp: s.blueprint,
        asc: s.ascension,
        daily: s.daily,
        guided: summary.guided,
      })
      let filePath = ''
      if (has('writeTempFile')) {
        try {
          filePath = (await call('writeTempFile', { data })).filePath || ''
        } catch {
          // Album and preview can still use the image data directly.
        }
      }
      const fallback =
        (action === 'pk' && (!canComment() || !filePath)) ||
        (action === 'note' && (!has('postNote') || !filePath))
      if (fallback || action === 'album') {
        try {
          if (!canAlbum()) throw Error()
          await album(filePath || data)
          if (!fallback) return flash('战报已保存')
          return flash(
            action === 'pk' ? '已保存战报，请去评论区贴图' : '已保存战报，请到相册选图发笔记',
          )
        } catch {
          if (!fallback) return flash('未能保存到相册')
          preview = data
          ui.panel = 'socialPreview'
          render()
          return flash(action === 'pk' ? '请截图后去评论区贴图' : '请截图后发笔记')
        }
      }
      const content =
        '我的军团通过了 ' +
        summary.passed +
        ' 波，战力 ' +
        summary.power +
        '。同一颗种子，你能过几波？'
      if (action === 'pk') {
        result = await call('interactionOpenApi', {
          payload: {
            action: 'post_comment',
            content,
            media_bean: [{ media_type: 'image', cover_image_url: filePath }],
            miniToolSnapshotInfo: snapshot,
          },
          saveToAlbum: false,
        })
      } else if (action === 'note') {
        result = await call(
          'postNote',
          {
            title: '拉霸召唤军团 · 我的军团战报',
            content,
            pageType: 'photo_publish',
            mediaInfo: { image_resources: [{ url: filePath }] },
          },
          60000,
        )
      } else
        result = await call('share', { type: 'image', image_resource: filePath || data }, 15000)
    }
    if (cancelled(result)) return flash('分享未完成，未计次')
    // The public share contract allows an identical resolution on cancellation.
    // Never infer delivery from :ok alone. postNote:ok confirms a publish tap.
    const confirmed =
      action === 'pk'
        ? result.routed === true // The host only confirms routing to the comment composer.
        : action === 'note'
          ? result.errMsg === 'postNote:ok'
          : result.shared === true ||
            result.status === 'shared' ||
            (result.errMsg === 'share:ok' &&
              (result.cancelled === false || result.canceled === false || result.cancel === false))
    if (!confirmed) return flash('未确认分享，未计次。可选发笔记晒阵容')
    if (n >= 3) return flash('今日补给已领完')
    if (
      day !== dateKey() ||
      run !== s.meta.runs ||
      ui.home !== home ||
      s.phase === 'combat' ||
      ui.spinning
    )
      return flash('场景已变化，未计次')
    if (!(await grant(day, n, !home))) {
      if (gifts.count !== n || gifts.day !== day) {
        sharing = false
        render()
        return flash('领取记录已更新，未重复发放')
      }
      return flash('未能保存补给，未计次')
    }
    sound('coin')
    sharing = false
    render()
    flash(names[n] + '已到账')
  } catch {
    flash(action === 'album' ? '未能保存到相册' : '操作未完成，未计次')
  } finally {
    sharing = false
    document
      .querySelectorAll<HTMLButtonElement>(
        'dialog[open] [data-act=send],dialog[open] [data-act=note],dialog[open] [data-act=pk]',
      )
      .forEach((el) => (el.disabled = !canSave() && ui.panel === 'ladder'))
  }
}
export function social(k: string, id: string, render: () => void, flash: (t: string) => void) {
  if (committing) return true
  if (k === 'games' || k === 'follow') {
    openCommunity(k, render)
    return true
  }
  if (k === 'bgm' || k === 'sfx') {
    prefs[k] = !prefs[k]
    mix()
    void persist()
    refreshBar()
    const box = document.querySelector<HTMLInputElement>('[data-pref=' + k + ']')
    if (box) box.checked = prefs[k]
    return true
  }
  if (k === 'ladder' || k === 'rank') ui.panel = k
  else if (k === 'format') tall = !tall
  else if (k === 'board') board = Number(id)
  else if (k === 'period') period = id
  else if (k === 'shield') {
    if (revive()) {
      sound('evolve')
      ui.panel = ''
      ui.lines = []
      ui.react = ''
    }
  } else if (k === 'tip') {
    if (canTip()) void call('rewardAuthor', undefined, 30000).catch(() => flash('赞赏未完成'))
    return true
  } else if (['share', 'send', 'pk', 'album', 'note'].includes(k)) {
    void media(k, render, flash)
    return true
  } else return false
  render()
  return true
}
const bar = document.createElement('div')
bar.id = 'controls'
export function refreshBar() {
  bar.innerHTML =
    b('bgm', '音乐 ' + (prefs.bgm ? '开' : '关'), prefs.bgm ? 'lit' : '') +
    b('sfx', '音效 ' + (prefs.sfx ? '开' : '关'), prefs.sfx ? 'lit' : '') +
    b('games', '更多游戏', 'library') +
    (ui.home ? b('follow', '关注福利', 'library') : '') +
    (warning ? '<small>仅本次有效</small>' : '')
}
export function decorate(dialog: HTMLDialogElement, done: boolean, render: () => void) {
  ;(dialog.open ? dialog : document.body).appendChild(bar)
  refreshBar()
  screen(!ui.home && !done && !document.hidden)
  const canvas = document.querySelector<HTMLCanvasElement>('dialog[open] #poster,main #poster')
  if (canvas) poster(canvas, tall)
  const el = document.getElementById('comment')
  if (el) el.textContent = comment()
  if (done && !s.practice && firstResult()) openCommunity('follow', render)
  const scores = dialog.open && dialog.querySelector('#scores')
  if (scores)
    void ranking(board, period).then(
      (lines) => {
        scores.innerHTML = ''
        for (const line of lines) {
          const item = document.createElement('p')
          item.textContent = line
          scores.append(item)
        }
      },
      () => {
        if (!scores.isConnected) return
        if (!ranks()) {
          ui.panel = ''
          render()
        } else scores.innerHTML = b('rank', '暂时不可用，点击重试')
      },
    )
}
export function validChallenge() {
  if (!challenge) return false
  try {
    return !challenge.daily || dailyChallenge(challenge.daily).seed === challenge.seed
  } catch {
    return false
  }
}
