import { state as s, summary } from './session'
import { texture } from '../engine/sprites'
import { cover, backdrop } from '../engine/battleCanvas'
import { t } from '../i18n'
import { review } from '../host'
const form = (u: any) => u.promotionId || u.unitId
const flow = () =>
  [t('bp' + s.blueprint), ...s.coreIds.slice(0, 2).map((id) => t('item.' + id))].join(' · ')
const name = (u: any) => t('unit.' + form(u))
let last = '',
  line = ''
export function verdict() {
  return s.phase === 'cleared'
    ? '全线大捷'
    : s.phase === 'defeat'
      ? '惜败再战'
      : s.meta.runs
        ? '整军待发'
        : '新军集结'
}
export function comment() {
  const key = [s.seed, s.wave, s.meta.runs, s.phase, summary.power].join('/')
  if (last !== key) {
    last = key
    const hero = name(s.army[summary.mvp] || s.army[0])
    line =
      s.phase === 'cleared'
        ? hero + '举起战旗，二十波敌军全退了！'
        : hero + '还没打够，锻炉里已经响起下一轮战鼓！'
    if (['defeat', 'cleared'].includes(s.phase))
      void review(
        '用一两句热血幽默的简体中文点评军团战报，不超过36字，不加标题。' +
          flow() +
          '，' +
          verdict() +
          '，最高通过第' +
          summary.passed +
          '波，主力' +
          hero +
          '，战力' +
          summary.power,
      ).then((reply) => {
        if (last !== key || !reply) return
        line = reply
        const el = document.getElementById('comment')
        if (el) el.textContent = line
        const canvas = document.querySelector<HTMLCanvasElement>('main #poster')
        if (canvas) poster(canvas, canvas.height === 1440)
      })
  }
  return line
}
export function poster(canvas: HTMLCanvasElement, tall = false) {
  const h = tall ? 1440 : 1350,
    offset = (h - 1350) / 2
  canvas.width = 1080
  canvas.height = h
  const c = canvas.getContext('2d')!
  cover(c, backdrop, 1080, h)
  const shade = c.createLinearGradient(0, 0, 0, h)
  shade.addColorStop(0, '#100c26')
  shade.addColorStop(0.37, '#37192e55')
  shade.addColorStop(0.6, '#14162ef5')
  shade.addColorStop(1, '#080d21')
  c.fillStyle = shade
  c.fillRect(0, 0, 1080, h)
  const gold = '#ffce72',
    mint = '#72ffe1'
  c.strokeStyle = gold
  c.lineWidth = 8
  c.strokeRect(18, 18, 1044, h - 36)
  c.lineWidth = 2
  c.strokeRect(32, 32, 1016, h - 64)
  c.translate(0, offset)
  function text(str: string, y: number, size: number, color = '#fff5df', x = 540, max = 960) {
    c.font = '900 ' + size + 'px system-ui'
    c.fillStyle = color
    c.textAlign = 'center'
    c.shadowColor = '#080623'
    c.shadowBlur = 9
    c.fillText(str, x, y, max)
  }
  function draw(id: string, x: number, y: number, size: number) {
    const img = texture(id)
    if (img.naturalWidth) c.drawImage(img, x - size / 2, y, size, size)
  }
  text('✦　拉霸召唤军团　✦', 113, 54, gold)
  text(verdict(), 258, 138)
  draw(form(s.army[summary.mvp] || s.army[0]), 540, 260, 415)
  draw('crown', 540, 260, 120)
  text('通过 ' + summary.passed + ' 波　◆　战力 ' + summary.power, 729, 65, gold)
  text(flow() + (s.trial.length ? ' · 全核心' : ''), 806, 43, mint)
  const step = Math.min(200, 960 / s.army.length)
  s.army.forEach((u, i) => {
    const x = 540 + step * (i - (s.army.length - 1) / 2)
    draw(form(u), x, 845 + (200 - step) / 2, step)
    text(name(u), 1070, 32, '#fff', x, step - 4)
    text(u.level + ' 级', 1110, 29, gold, x)
  })
  const quote = comment()
  text(quote.slice(0, 21), 1190, 42)
  text(quote.slice(21), 1240, 42)
  text('挑战种子　' + s.seed, 1300, 30, mint)
}
