import {
  TICKS_PER_SECOND,
  attributes,
  branches,
  waveArmy,
  type GameState,
  type BattleReplay,
  type BattleEvent,
  type Placement,
} from '../core'
import { arrow, slash, lightning, crater, meteor, blast } from './combatArt'
import { texture, silhouette } from './sprites'
import { sound, prefs } from './audio'
import { t } from '../i18n'
import { compact } from '../ui/compact'
export const backdrop = new Image()
backdrop.src = './assets/arena-bg.webp'
export function cover(ctx: CanvasRenderingContext2D, img: HTMLImageElement, w: number, h: number) {
  if (!img.naturalWidth) return
  const k = Math.max(w / img.naturalWidth, h / img.naturalHeight),
    a = img.naturalWidth * k,
    b = img.naturalHeight * k
  ctx.drawImage(img, (w - a) / 2, (h - b) / 2, a, b)
}
export const grid = (col: number, row: number, right = false) => ({
  x: right ? 0.905 - 0.148 * col : 0.095 + 0.148 * col,
  y: 0.22 + row * 0.275,
})
export const bossKey = (boss: number | null, i: number) =>
  boss !== null && (i === 0 || (boss === 1 && i === 1)) ? 'boss' + boss : ''
const gold = '#ffbd35',
  cyan = '#38f2e6',
  red = '#ff5555',
  violet = '#c484ff'
// Sky, ground, sparks, highlights and relative rise speed.
const acts = [
  ['#ffaf3747', '#8a3c1014', '#ffb32d', '#fff4ac', 1],
  ['#57001991', '#fc39044d', '#ff491c', '#ffc144', 1.8],
  ['#23229099', '#00cfff33', '#37ebff', '#c7ffff', 1.35],
  ['#32095ea8', '#7926ac47', '#ffc748', '#f0bcff', 0.55],
] as const
type LabelBox = { x: number; y: number; half: number; size: number }
const clamp = (x: number) => Math.max(0, Math.min(1, x))
type Effect = { e: BattleEvent; start: number; life: number }
type Spark = {
  x: number
  y: number
  dx: number
  dy: number
  start: number
  color: string
  coin: boolean
  fountain: boolean
}
export class Arena {
  canvas = document.createElement('canvas')
  c = this.canvas.getContext('2d')!
  replay?: BattleReplay
  tick = 0
  clock = 0
  cursor = 0
  roster: Placement[] = []
  scars: { x: number; y: number; start: number }[] = []
  warningFlash = -1000
  nextWarning = Infinity
  speed = 1
  end = 0
  stop = 0
  slow = 0
  shake = 0
  statuses: { stun: number; chill: number; venom: number }[] = []
  flashes: number[] = []
  hurt: number[] = []
  attacks: number[] = []
  deaths: number[] = []
  nextFlash = 0
  list: Effect[] = []
  particles: Spark[] = []
  hp: number[] = []
  shield: number[] = []
  w = 0
  h = 0
  constructor() {
    this.canvas.id = 'field'
  }
  load(r?: BattleReplay) {
    this.replay = r
    this.roster = r?.initial.flatMap((t) => t.units) ?? []
    this.statuses = this.roster.map(() => ({ stun: 0, chill: 0, venom: 0 }))
    this.scars = []
    this.warningFlash = -1000
    this.nextWarning = r?.events.find((e) => e.type === 'warning')?.tick ?? Infinity
    this.cursor = this.end = this.tick = this.stop = this.slow = this.shake = 0
    this.list = []
    this.particles = []
    this.hurt = []
    this.flashes = []
    this.attacks = []
    this.deaths = []
    this.hp = r?.keyframes[0].units.map((v) => v[2]) ?? []
    this.shield = r?.keyframes[0].units.map((v) => v[3]) ?? []
  }
  pos(i: number) {
    const r = this.replay!,
      frames = r.keyframes,
      k = Math.min(frames.length - 1, Math.floor(this.tick / 15)),
      a = frames[k],
      b = frames[k + 1] ?? a
    const u = a.units[i],
      v = b.units[i],
      p = clamp((this.tick - a.tick) / (b.tick - a.tick || 1))
    const right = i >= r.initial[0].units.length
    const x = (u[0] + (v[0] - u[0]) * p) / 100,
      y = (u[1] + (v[1] - u[1]) * p) / 100
    // Spread the two ranks apart at contact so melee silhouettes remain readable.
    const factor = clamp(this.tick / 30)
    const start = grid(right ? 10 - x : x, y, right)
    return {
      x:
        this.w *
        (0.06 +
          0.88 *
            clamp(
              ((1 - factor) * start.x +
                factor * (0.05 + 0.09 * x + (right ? 0.035 : -0.035)) -
                0.06) /
                0.88,
            )),
      y: this.h * start.y,
      moving: v[0] !== u[0] || v[1] !== u[1],
    }
  }
  chief(i: number) {
    const r = this.replay!,
      j = i - r.initial[0].units.length
    return j >= 0 ? bossKey(r.initial[1].boss, j) : ''
  }
  impact(e: BattleEvent) {
    const { type: k, source: a, target: b, value: v } = e,
      dead = k === 'death',
      chief = dead && !!this.chief(b)
    if (k === 'haste') return
    if (k === 'stun' || k === 'chill' || k === 'venom') {
      this.statuses[b][k] = e.tick + (k === 'venom' ? 90 : v)
      return
    }
    if (k === 'warning' && !prefs.reducedFlash && this.clock >= this.nextFlash) {
      this.warningFlash = this.clock
      this.nextFlash = this.clock + 340
    }
    if (k === 'warning')
      this.nextWarning =
        this.replay!.events.find((v) => v.tick > e.tick && v.type === 'warning')?.tick ?? Infinity
    if (k === 'meteor') this.scars.push({ ...this.pos(b), start: this.clock })
    const hit =
      v > 0 &&
      !['boss_skill', 'projectile', 'gold', 'shield', 'heal', 'lifesteal', 'block'].includes(k)
    if (hit) this.hp[b] -= v
    if (k === 'heal' || k === 'lifesteal') this.hp[b] += v
    if (k === 'block') this.shield[b] -= v
    if (k === 'shield') this.shield[b] += v
    if (dead) {
      this.hp[b] = 0
      this.deaths[b] = this.clock
      if (b >= this.replay!.initial[0].units.length && !prefs.reducedMotion) {
        const wallet = document.querySelector('.wallet')?.getBoundingClientRect()
        const rect = this.canvas.getBoundingClientRect()
        if (wallet) {
          const p = this.pos(b)
          const coin = texture('coin').cloneNode() as HTMLImageElement
          coin.className = 'flyingCoin'
          this.canvas.parentElement?.append(coin)
          const x = p.x + rect.x,
            y = p.y + rect.y
          const anim = coin.animate(
            [
              { transform: `translate(${x}px,${y}px) scale(.5)` },
              { transform: `translate(${x - 25}px,${y - 60}px) scale(1.1)`, offset: 0.3 },
              {
                transform: `translate(${wallet.x + wallet.width / 2}px,${wallet.y + wallet.height / 2}px) scale(.5)`,
              },
            ],
            { duration: 610, easing: 'ease-out' },
          )
          anim.onfinish = () => coin.remove()
        }
      }
    }
    if (k === 'attack' || k === 'double') {
      this.attacks[a] = this.clock
      if (attributes(this.roster[a]).range < 3 && !prefs.reducedMotion)
        this.list.push({ e, start: this.clock, life: 195 })
      return
    }
    const heavy =
      k === 'crit' || k === 'ram' || k === 'blast' || k === 'meteor' || k === 'boss_skill'
    if (hit) {
      this.hurt[b] = this.clock
      if (
        !prefs.reducedFlash &&
        this.clock >= this.nextFlash &&
        e.tick < this.nextWarning - 11 * this.speed
      ) {
        this.flashes[b] = this.clock
        this.nextFlash = this.clock + 340
      }
    }
    if (hit || dead || heavy || k === 'gold') {
      this.shake = Math.max(
        this.shake,
        chief || k === 'boss_skill' ? 8 : heavy || dead ? 3 : k === 'gold' ? 0 : 1,
      )
      if ((heavy || chief) && !prefs.reducedMotion && (chief || this.stop <= 0)) {
        this.stop = chief ? 150 : 43
        if (chief) this.slow = 350
      }
      const p = this.pos(b)
      if (!prefs.reducedMotion)
        for (
          let j = 0;
          j < (chief ? 58 : dead ? 26 : heavy ? 14 : k === 'gold' ? 10 : 5) &&
          this.particles.length < 235;
          j++
        ) {
          this.particles.push({
            ...p,
            dx: Math.random() * 185 - 92,
            dy: -Math.random() * 145 - (k === 'gold' ? 110 : 0),
            start: this.clock,
            color: j % 2 ? gold : '#fff3bd',
            coin: k === 'gold' || (dead && b >= this.replay!.initial[0].units.length && j < 5),
            fountain: k === 'gold',
          })
        }
    }
    if (k === 'projectile') sound(this.roster[a].unitId === 'bolt_marksman' ? 'arrow' : 'magic')
    else if (chief) sound('boom')
    else if (dead || k === 'gold') sound('coin')
    else if (k === 'crit') sound('crit')
    else if (heavy) sound('boom')
    else if (k === 'hit' || k === 'block') sound('clash')
    this.list.push({
      e,
      start: this.clock,
      life: chief ? 820 : k === 'warning' ? 800 : k === 'blink' ? 440 : 650,
    })
  }
  step(dt: number, speed: number) {
    this.speed = speed
    this.clock += dt
    const r = this.replay
    if (!r) return false
    this.particles = this.particles.filter((q) => this.clock - q.start < 650)
    this.scars = this.scars.filter((q) => this.clock - q.start < 1420)
    this.shake = Math.max(0, this.shake - dt * 0.021)
    if (this.stop > 0) this.stop -= dt
    else {
      this.tick += (dt * TICKS_PER_SECOND * speed * (this.slow > 0 ? 0.2 : 1)) / 1000
      this.slow -= dt
    }
    while (this.cursor < r.events.length && r.events[this.cursor].tick <= this.tick)
      this.impact(r.events[this.cursor++])
    if (this.tick >= r.ticks) this.end += dt
    return this.end > 820
  }
  ring(x: number, y: number, r: number, color: string) {
    const c = this.c
    c.beginPath()
    c.arc(x, y, r, 0, Math.PI * 2)
    c.strokeStyle = color
    c.lineWidth = 3
    c.stroke()
  }
  line(color: string, w: number, ...points: number[]) {
    const c = this.c
    c.beginPath()
    c.moveTo(points[0], points[1])
    for (let j = 2; j < points.length; j += 2) c.lineTo(points[j], points[j + 1])
    c.strokeStyle = color
    c.lineWidth = w
    c.stroke()
  }
  label(str: string, x: number, y: number, size: number, col: string) {
    const c = this.c
    c.font = `900 ${size}px system-ui`
    c.textAlign = 'center'
    c.lineWidth = 4
    c.strokeStyle = '#101328'
    c.strokeText(str, x, y)
    c.fillStyle = col
    c.fillText(str, x, y)
  }
  effects(s: number, placed: LabelBox[]) {
    const c = this.c,
      now = this.clock
    const darkBoss = (this.replay!.initial[1].boss ?? 0) > 1
    const signal = darkBoss ? violet : red
    if (!prefs.reducedFlash && now - this.warningFlash < 240) {
      c.globalAlpha = 0.2 * (1 - (now - this.warningFlash) / 240)
      c.fillStyle = signal
      c.fillRect(0, 0, this.w, this.h)
      c.globalAlpha = 1
    }
    this.list = this.list.filter(({ e, start, life }) =>
      e.type === 'warning'
        ? this.tick < e.tick + 24
        : e.type === 'projectile'
          ? this.tick < e.tick + e.value
          : now - start < life,
    )
    // One recent readout per target. Cluster volleys without touching replay damage.
    const readouts = new Map<number, { value: number; kind: string; age: number }>()
    for (const { e, start, life } of this.list) {
      const a = this.pos(e.source),
        b = this.pos(e.target),
        k = e.type,
        x = b.x,
        y = b.y,
        v = e.value,
        elapsed = k === 'warning' ? clamp((this.tick - e.tick) / 24) : (now - start) / life,
        p = prefs.reducedMotion ? 0.36 : elapsed
      c.globalAlpha =
        (prefs.reducedFlash ? 0.74 : 1) * (k === 'projectile' ? 1 : clamp((1 - elapsed) * 2))
      if (k === 'attack' || k === 'double') {
        slash(c, x, y, s, p, e.source >= this.replay!.initial[0].units.length)
        continue
      }
      if (k === 'boss_skill' || (k === 'death' && this.chief(e.target))) {
        const color = k === 'death' ? gold : signal
        c.save()
        c.shadowColor = color
        c.shadowBlur = prefs.reducedFlash ? 0 : 15
        for (const scale of [1.7, 2.6, 3.8])
          this.ring(x, y, s * (0.23 + scale * Math.sqrt(p)), color)
        c.restore()
        continue
      }
      if (k === 'projectile') {
        const f = prefs.reducedMotion ? 1 : clamp((this.tick - e.tick) / v),
          u = a.x + (x - a.x) * f,
          z = a.y + (y - a.y) * f - Math.sin(f * Math.PI) * s * 0.55
        const unit = this.roster[e.source]
        if (unit.unitId === 'wild_jester') {
          c.save()
          c.translate(u, z)
          c.rotate(9 * f)
          if (e.source >= this.replay!.initial[0].units.length) {
            c.drawImage(texture('wild_gear'), -s * 0.14, -s * 0.14, s * 0.28, s * 0.28)
          } else {
            c.fillStyle = '#fff6cc'
            c.strokeStyle = violet
            c.lineWidth = 2
            c.fillRect(-s * 0.105, -s * 0.15, s * 0.21, s * 0.3)
            c.strokeRect(-s * 0.105, -s * 0.15, s * 0.21, s * 0.3)
            c.rotate(Math.PI / 4)
            c.fillStyle = '#db214a'
            c.fillRect(-s * 0.05, -s * 0.05, s * 0.1, s * 0.1)
          }
          c.restore()
        } else if (unit.unitId === 'bolt_marksman') {
          arrow(
            c,
            u,
            z,
            Math.atan2(y - a.y - Math.cos(f * Math.PI) * Math.PI * s * 0.55, x - a.x),
            s,
          )
        } else {
          const orb = c.createRadialGradient(u, z, 0, u, z, s * 0.2)
          orb.addColorStop(0, '#fffad4')
          orb.addColorStop(0.38, gold)
          orb.addColorStop(1, '#ff381000')
          c.fillStyle = orb
          c.fillRect(u - s * 0.2, z - s * 0.2, s * 0.4, s * 0.4)
        }
        continue
      }
      if (k === 'warning') {
        this.ring(x, y, s * (1.2 - p * 0.66), signal)
        this.label('!', x, y + s * 0.2, s * 0.7, signal)
      }
      if (k === 'barrel' || k === 'nova') {
        blast(c, x, y, s, p, k === 'nova')
        this.ring(x, y, s * (0.2 + 2 * p), k === 'nova' ? '#d2ecff' : red)
      }
      if (k === 'ram' || k === 'fire_ring' || k === 'blast')
        this.ring(x, y, s * (0.3 + p * 1.6), gold)
      if (k === 'snare') c.globalAlpha *= 0.6
      if (k === 'snare')
        for (let j = 0; j < 8; j++) {
          const f = (j * Math.PI) / 4
          this.line(violet, 2, x, y, x + s * Math.sin(f), y + s * Math.cos(f))
          if (j < 3) this.ring(x, y, (s * (j + 1)) / 4, violet)
        }
      if (k === 'eclipse') {
        c.globalAlpha *= 0.72
        this.line(violet, s * 0.22, a.x, a.y, x, y)
        this.line('#170624', s * 0.12, a.x, a.y, x, y)
      }
      if (k === 'meteor') {
        if (p < 0.34) meteor(c, x, y, s, p)
        else this.ring(x, y + s * 0.24, s * (p - 0.3) * 1.75, '#ff671c')
      }
      if (k === 'eruption' || k === 'flame_wave') {
        const dx = k === 'flame_wave' ? s * (p - 0.5) * 2 : 0
        this.line('#fa4319', s * 0.23, x + dx, y - s * (1.4 - p), x, y + s * 0.3)
        this.line(gold, s * 0.09, x + dx, y - s * (1.4 - p), x, y + s * 0.3)
      }
      if (k === 'ricochet') this.line(violet, 3, a.x, a.y, x, y)
      if (k === 'chain') lightning(c, a.x, a.y, x, y, s)
      if (!prefs.reducedMotion && (k === 'blink' || k === 'charge' || k === 'ambush')) {
        for (let j = 1; j < 6; j++) {
          c.globalAlpha = (1 - p) * 0.45
          const img = texture(
            k === 'ambush'
              ? this.roster[e.source].unitId
              : k === 'blink'
                ? 'shade_blink'
                : 'vanguard_charger',
          )
          if (img.naturalWidth) c.drawImage(img, a.x - j * s * 0.46, a.y - s * 0.5, s, s)
        }
      }
      if (k === 'heal' || k === 'lifesteal' || k === 'shield')
        this.ring(x, y, s * (0.42 + p * 0.42), k === 'shield' ? cyan : '#46ffa4')
      if (v > 0 && elapsed < 0.87) {
        const kind =
          k === 'lifesteal'
            ? 'heal'
            : ['heal', 'shield', 'block', 'gold', 'crit'].includes(k)
              ? k
              : 'damage'
        const key = k === 'lifesteal' ? ~e.target : e.target
        const prev = readouts.get(key)
        const sum = prev && prev.kind === kind ? prev.value : 0
        if (!prev || prev.kind !== 'crit' || kind === 'crit')
          readouts.set(key, { value: sum + v, kind, age: elapsed })
      }
    }
    for (const q of this.particles) {
      const p = (now - q.start) / 650
      c.globalAlpha = 1 - p ** 4
      const x = q.x + q.dx * p,
        y = q.y + q.dy * p + 120 * p * p
      if (q.coin) {
        const img = texture('coin')
        const width = 17 * (0.2 + 0.8 * Math.abs(Math.cos(p * 10)))
        if (img.naturalWidth)
          c.drawImage(
            img,
            (q.fountain ? x : x * (1 - p) + this.w * 0.69 * p) - width / 2,
            q.fountain ? y + 105 * p * p : y * (1 - p),
            width,
            17,
          )
      } else {
        c.fillStyle = q.color
        c.fillRect(x, y, 5, 3)
      }
    }
    for (const [target, { kind, value, age }] of readouts) {
      const point = this.pos(target < 0 ? ~target : target)
      const crit = kind === 'crit',
        gain = ['heal', 'shield', 'gold'].includes(kind)
      const str = crit ? t('crit', { n: compact(value) }) : (gain ? '+' : '') + compact(value)
      const size = Math.max(14, s * (crit ? 0.37 : 0.28))
      c.font = `900 ${size}px system-ui`
      const half = c.measureText(str).width / 2 + 4
      const x = Math.max(half + 4, Math.min(this.w - half - 4, point.x))
      const top = point.y - s * (0.76 + (prefs.reducedMotion ? 0 : age * 0.45))
      // Reserve space for the boss name plate and avoid drawing over another number.
      for (const offset of [0, -1, 1, -2, 2]) {
        const y = top + offset * (size + 4)
        if (
          y < size + 4 ||
          y > this.h - 4 ||
          (this.replay!.initial[1].boss !== null &&
            Math.abs(x - this.w / 2) < this.w * 0.19 + half &&
            y < this.h * 0.2 + size)
        )
          continue
        if (
          placed.some(
            (o) =>
              Math.abs(o.x - x) < o.half + half && Math.abs(o.y - y) < Math.max(o.size, size) + 3,
          )
        )
          continue
        placed.push({ x, y, half, size })
        c.globalAlpha = clamp((0.87 - age) * 3)
        this.label(
          str,
          x,
          y,
          size,
          crit || kind === 'gold' ? gold : gain ? '#69ff97' : kind === 'block' ? cyan : '#fff',
        )
        break
      }
    }
    c.globalAlpha = 1
  }
  drawStatus(i: number, x: number, y: number, size: number, now: number) {
    const { stun, chill, venom } = this.statuses[i]
    const c = this.c
    if (chill > this.tick) {
      c.save()
      c.translate(x, y + size * 0.18)
      c.scale(size, size)
      c.fillStyle = '#75ecff35'
      c.strokeStyle = '#affaff'
      c.lineWidth = 0.026
      c.beginPath()
      for (let k = 0; k < 16; k++) {
        const f = (k * Math.PI) / 8
        const r = k % 2 ? 0.39 : 0.59
        c.lineTo(Math.cos(f) * r, Math.sin(f) * r * 0.64)
      }
      c.closePath()
      c.fill()
      c.stroke()
      c.restore()
    }
    if (venom > this.tick) {
      c.save()
      c.lineWidth = 1.5
      c.strokeStyle = '#62ffad'
      c.fillStyle = '#009e61aa'
      for (let j = 0; j < 5; j++) {
        const p = (j * 0.37 + now / 940) % 1
        c.beginPath()
        c.arc(
          x + size * (j % 2 ? 1 : -1) * (0.26 + 0.12 * Math.cos(j + p * 5)),
          y + size * (0.35 - p),
          size * (0.034 + 0.035 * p),
          0,
          2 * Math.PI,
        )
        c.fill()
        c.stroke()
      }
      c.restore()
    }
    if (stun > this.tick) {
      for (let j = 0; j < 3; j++) {
        const f = now / 135 + (j * 2 * Math.PI) / 3
        this.label(
          '★',
          x + Math.cos(f) * size * 0.34,
          Math.max(15, y - size * (0.74 + 0.08 * Math.sin(f))),
          Math.max(12, size * 0.23),
          '#ffdb3e',
        )
      }
    }
  }
  draw(state: GameState, home: boolean, selected = false) {
    const c = this.c,
      el = this.canvas,
      w = (this.w = el.clientWidth),
      h = (this.h = el.clientHeight)
    if (!w || !h) return
    const d = Math.min(devicePixelRatio, 2, 2000 / Math.max(w, h))
    if (el.width !== Math.round(w * d) || el.height !== Math.round(h * d)) {
      el.width = Math.round(w * d)
      el.height = Math.round(h * d)
    }
    const now = prefs.reducedMotion ? 0 : this.clock,
      shake = prefs.reducedMotion ? 0 : this.shake
    c.setTransform(d, 0, 0, d, 0, 0)
    c.globalAlpha = 1
    c.filter = 'none'
    c.shadowBlur = 0
    c.fillStyle = '#11152c'
    c.fillRect(0, 0, w, h)
    cover(c, backdrop, w, h)
    const [sky, ground, spark, light, rise] =
      acts[home ? 0 : Math.min(3, Math.floor((state.wave - 1) / 5))]
    const tint = c.createLinearGradient(0, 0, 0, h)
    tint.addColorStop(0, sky)
    tint.addColorStop(1, ground)
    c.fillStyle = tint
    c.fillRect(0, 0, w, h)
    const bw = Math.max(w, (h * 16) / 9),
      bh = (bw * 9) / 16
    for (const dir of [-1, 1])
      for (const off of [0.34, 0.47]) {
        const x = w / 2 + bw * dir * off,
          y = h / 2 + (off === 0.34 ? 0 : 0.19) * bh
        c.shadowColor = spark
        c.shadowBlur = 13
        for (let i = 0; i < 3; i++) {
          const r = bh * (0.028 + 0.009 * Math.sin(now * 0.012 + i + dir)) * (1 - i * 0.23)
          c.fillStyle = [spark, light, '#fff4db'][i]
          c.beginPath()
          c.moveTo(x - r * 0.38, y)
          c.lineTo(x + Math.sin(now * 0.01 + i) * r * 0.28, y - r)
          c.lineTo(x + r * 0.36, y)
          c.fill()
        }
      }
    c.shadowBlur = 0
    for (let j = 0; j < 38; j++) {
      c.fillStyle = j % 2 ? spark : light
      c.globalAlpha = 0.54 + 0.35 * Math.sin(j * 31 + now * 0.003)
      c.fillRect(
        w * ((j * 0.618 + now * 0.000018) % 1),
        h * (1 - ((j * 0.273 + now * rise * ((j % 5) + 1) * 0.000037) % 1)),
        2,
        3,
      )
    }
    c.globalAlpha = 1
    if (home) return
    c.translate(shake * Math.sin(now * 0.073), shake * Math.cos(now * 0.063))
    const r = this.replay,
      enemy = r?.initial[1] ?? waveArmy(state.wave, state.ascension)
    if (!r)
      for (const right of [false, true])
        for (let j = 0; j < 9; j++) {
          const { x, y } = grid(j % 3, Math.floor(j / 3), right),
            a = w * 0.142,
            b = h * 0.242
          c.beginPath()
          c.roundRect(x * w - a / 2, y * h - b / 2, a, b, 8)
          c.fillStyle = right ? '#791d3c55' : selected ? '#06ddbf55' : '#08225066'
          c.fill()
          c.strokeStyle = right ? '#ff9379' : selected ? '#fff898' : cyan
          c.lineWidth = selected && !right ? 2.8 : 1.5
          c.stroke()
        }
    const landscape = matchMedia('(min-aspect-ratio: 1/1)').matches
    const s = Math.min(w * 0.148, h * (r ? 0.22 : 0.19))
    for (const mark of this.scars) {
      const age = this.clock - mark.start
      if (age < 210 && !prefs.reducedMotion) continue
      c.globalAlpha = clamp((1420 - age) / 500)
      crater(c, mark.x, mark.y, s)
    }
    c.globalAlpha = 1
    const allies = r?.initial[0].units ?? state.army
    const placed: LabelBox[] = []
    const actors: {
      u: Placement
      i: number
      right: boolean
      key: string
      x: number
      y: number
      moving: boolean
    }[] = []
    for (const right of [false, true]) {
      const group = right ? enemy.units : allies
      group.forEach((u, j) => {
        const i = right ? j + allies.length : j
        if (
          r &&
          this.hp[i] <= 0 &&
          (prefs.reducedMotion || this.clock - (this.deaths[i] ?? -9999) > 390)
        )
          return
        const g = grid(u.col, u.row, right),
          key = (right && bossKey(enemy.boss, j)) || u.promotionId || u.unitId
        actors.push({
          u,
          i,
          right,
          key,
          ...(r ? this.pos(i) : { x: g.x * w, y: g.y * h, moving: false }),
        })
      })
    }
    for (const { u, i, right, key, x, y, moving } of actors.sort((a, b) => a.y - b.y)) {
      const dir = right ? -1 : 1,
        img = texture(key, right),
        size =
          s *
          (r || !landscape
            ? key.startsWith('boss')
              ? r
                ? 1.46
                : 1.24
              : u.promotionId
                ? 1.15
                : 1
            : key.startsWith('boss')
              ? 1.04
              : u.promotionId
                ? 0.91
                : 0.96)
      const age = now - (this.attacks[i] ?? -9999)
      const kick = prefs.reducedMotion ? 0 : Math.exp(-(now - (this.hurt[i] ?? -9999)) / 122)
      const dying = clamp((this.clock - (this.deaths[i] ?? Infinity)) / 390)
      const stride = moving && !prefs.reducedMotion ? Math.sin(now * 0.021 + i) : 0
      const wind =
        r && !prefs.reducedMotion
          ? r.events
              .slice(this.cursor, this.cursor + 64)
              .find((e) => e.type === 'attack' && e.source === i && e.tick - this.tick < 4)
          : null
      const pull = wind ? 1 - (wind.tick - this.tick) / 4 : 0
      const lunge = prefs.reducedMotion
        ? 0
        : Math.sin(clamp(age / 210) * Math.PI * 1.5) * Math.exp(-age / 135) * (1 - clamp(age / 270))
      const px = x + dir * size * (lunge * 0.67 - pull * 0.16 - kick * 0.36 - dying * 0.72)
      const py =
        y -
        size *
          (0.14 * Math.abs(stride) +
            0.44 * Math.sin(dying * Math.PI) +
            (r ? 0 : !landscape ? (right ? 0 : 0.16) : 0.14))
      const echo = u.echoOf !== undefined
      const branchA = branches[u.unitId][0] === u.promotionId
      const rim = echo
        ? cyan
        : u.level >= 10
          ? gold
          : u.level >= 6
            ? cyan
            : branchA
              ? '#ffcc39'
              : violet
      c.fillStyle = '#080b20aa'
      c.beginPath()
      c.ellipse(px, y + size * 0.36, size * 0.47, size * 0.13, 0, 0, Math.PI * 2)
      c.fill()
      c.save()
      c.translate(px, py)
      if (!prefs.reducedMotion) {
        const squash = 1 + kick * 0.18 + lunge * 0.15 - pull * 0.11 - 0.075 * Math.abs(stride)
        c.rotate(dir * (stride * 0.09 + lunge * 0.23 - pull * 0.16 - dying * 3.1))
        c.scale(squash, 1 / squash)
      }
      c.globalAlpha = (echo ? 0.6 : 1) * (1 - dying)
      if (u.promotionId || key.startsWith('boss')) {
        c.shadowBlur = prefs.reducedFlash ? 3 : u.level >= 10 ? 20 : u.level >= 6 ? 15 : 10
        c.shadowColor = right ? red : rim
      }
      if (u.promotionId) {
        c.save()
        c.strokeStyle = {
          ironwall: '#68baff',
          ember: '#ff5b20',
          zephyr: '#2affe0',
          mythril: '#ffb934',
        }[attributes(u).factions[0]]
        c.shadowColor = c.strokeStyle
        c.lineWidth = 2
        c.translate(0, size * 0.32)
        c.scale(1, 0.32)
        c.rotate(now * 0.001)
        for (const radius of u.level >= 10 ? [0.51, 0.62, 0.72] : [0.51, 0.62]) {
          c.beginPath()
          c.arc(0, 0, size * radius, 0, Math.PI * 2)
          c.stroke()
          c.setLineDash([size * 0.22, size * 0.08])
        }
        c.restore()
      }
      if (img.naturalWidth) {
        const flash = this.clock - this.flashes[i] < 100 && !prefs.reducedFlash
        c.drawImage(flash ? silhouette(img) : img, -size / 2, -size * 0.56, size, size)
      }
      if (u.level >= 10 && !echo) {
        c.save()
        c.strokeStyle = '#ffe584'
        c.shadowColor = gold
        c.shadowBlur = prefs.reducedFlash ? 0 : 8
        c.lineWidth = 2
        c.beginPath()
        c.ellipse(
          0,
          -size * 0.58,
          size * 0.33,
          size * 0.085,
          0.12 * Math.sin(now / 450),
          0,
          2 * Math.PI,
        )
        c.stroke()
        c.restore()
      }
      if ((u.promotionId || u.level >= 10) && !echo) {
        const crown = texture('crown')
        if (crown.naturalWidth)
          c.drawImage(crown, -size * 0.22, -size * 0.79, size * 0.44, size * 0.44)
      }
      c.restore()
      if (r && this.hp[i] > 0) {
        this.drawStatus(i, px, py, size, now)
        if (this.shield[i] > 0) this.ring(px, py, size * 0.55, cyan)
        const barY = py - size * (u.promotionId && !echo ? 0.84 : 0.64)
        c.fillStyle = '#08091a'
        c.fillRect(px - size * 0.4, barY, size * 0.8, 7)
        c.fillStyle = right ? red : cyan
        c.fillRect(
          px - size * 0.4 + 1,
          barY + 1,
          (size * 0.8 - 2) * clamp(this.hp[i] / r.keyframes[0].units[i][2]),
          5,
        )
        if (!right && !echo) {
          const hero = state.army[i]
          const count = Object.keys(hero?.traits ?? {}).length
          const mark = (hero?.locked ? '🔒' : '') + (count ? '✦' + count : '')
          if (mark) {
            const font = Math.max(11, Math.round(s * 0.23))
            c.save()
            c.font = '900 ' + font + 'px system-ui'
            const half = c.measureText(mark).width / 2 + 3
            const x = Math.max(half, px - size * 0.4 - half)
            const y = barY + font * 0.65
            c.fillStyle = '#100f29ed'
            c.fillRect(x - half, y - font, half * 2, font + 3)
            this.label(mark, x, y, font, '#ffdd69')
            placed.push({ x, y, half, size: font })
            c.restore()
          }
        }
      }
    }
    if (r) this.effects(s, placed)
  }
}
