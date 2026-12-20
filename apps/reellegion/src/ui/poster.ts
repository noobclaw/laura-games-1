import { state as s, summary as stats, milestones } from './session'
import { texture } from '../engine/sprites'
import { cover, backdrop } from '../engine/battleCanvas'
import { t } from '../i18n'
export async function poster(canvas: HTMLCanvasElement, hideSeed: boolean) {
  canvas.width = 1080
  canvas.height = 1350
  const c = canvas.getContext('2d')!,
    hero = s.army[stats.mvp] ?? s.army[0],
    form = hero.promotionId ?? hero.unitId
  const image = texture(form),
    crown = texture('crown')
  await Promise.all([image, backdrop, crown].map((img) => img.decode().catch(() => {})))
  cover(c, backdrop, 1080, 1350)
  const shade = c.createLinearGradient(0, 0, 0, 1350)
  for (const [stop, color] of [
    [0, '#080922'],
    [0.38, '#19132f33'],
    [0.63, '#11152cfb'],
    [1, '#090d21'],
  ] as const)
    shade.addColorStop(stop, color)
  c.fillStyle = shade
  c.fillRect(0, 0, 1080, 1350)
  const gold = '#ffca55',
    mint = '#38f2e6'
  c.strokeStyle = gold
  c.lineWidth = 12
  c.strokeRect(12, 12, 1056, 1326)
  c.lineWidth = 3
  c.strokeRect(31, 31, 1018, 1288)
  function text(str: string, y: number, size: number, color = 'white', x = 540, max = 960) {
    c.textAlign = 'center'
    c.font = `900 ${size}px system-ui`
    c.fillStyle = color
    c.shadowColor = '#0a101e'
    c.shadowBlur = 9
    c.fillText(str, x, y, max)
  }
  text(t('emblem') + '   ◆   ' + t('wave', { n: s.wave }), 105, 47, gold)
  const finished = s.phase === 'cleared' || s.phase === 'defeat'
  text(
    finished
      ? t(s.phase === 'cleared' ? 'victory' : 'defeat')
      : t('best', { n: milestones.bestWave }),
    250,
    finished ? 148 : 105,
    gold,
  )
  c.save()
  c.translate(540, 525)
  c.shadowBlur = 0
  const glow = c.createRadialGradient(0, 0, 30, 0, 0, 445)
  glow.addColorStop(0, '#fffdbf')
  glow.addColorStop(0.45, '#ffac15a8')
  glow.addColorStop(1, '#f4770000')
  c.fillStyle = glow
  c.fillRect(-450, -450, 900, 900)
  for (let i = 0; i < 32; i++) {
    c.rotate(Math.PI / 16)
    c.beginPath()
    c.moveTo(0, 0)
    c.lineTo(445, -18)
    c.lineTo(445, 20)
    c.fill()
  }
  c.restore()
  c.shadowBlur = 42
  c.shadowColor = gold
  if (image.naturalWidth) c.drawImage(image, 327, 325, 426, 426)
  if (crown.naturalWidth) c.drawImage(crown, 452, 239, 176, 176)
  text(t('mvp') + '  ·  ' + t('unit.' + form), 802, 62, mint)
  const items = s.relicIds.map((id) => t('item.' + id))
  if (!items.length) text(t('relics') + '  —', 900, 40)
  for (let i = 0; i < items.length; i += 9)
    text(
      items.slice(i, i + 9).join('  ◆  '),
      862 + Math.floor(i / 9) * 35,
      items.length > 9 ? 32 : 44,
    )
  text(t('max'), 1044, 41, gold, 292, 450)
  text(t('fused'), 1044, 41, gold, 786, 450)
  text(stats.peak + '×', 1165, 106, 'white', 292)
  text(String(stats.fused), 1165, 106, 'white', 786)
  if (!hideSeed) text(t('seed', { n: s.seed }), 1235, 40, mint)
  text(t('tagline'), 1294, 31, '#d5d7ea')
}
