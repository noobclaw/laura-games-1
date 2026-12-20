type Brush = CanvasRenderingContext2D
const tau = Math.PI * 2
export function slash(c: Brush, x: number, y: number, s: number, p: number, enemy: boolean) {
  c.save()
  c.translate(x, y)
  c.scale((enemy ? -1 : 1) * s, s)
  c.rotate(-1.2 + 2 * p)
  c.shadowBlur = 7
  c.shadowColor = enemy ? '#ff183d' : '#ffad19'
  for (const [i, color] of (enemy
    ? ['#ff1638', '#ffbb8f', '#fff']
    : ['#ffae23', '#b8e8ff', '#fff']
  ).entries()) {
    c.fillStyle = color
    c.beginPath()
    c.moveTo(-0.64, -0.65)
    c.bezierCurveTo(0.54, -0.55, 0.75, 0.35, -0.34, 0.71)
    c.bezierCurveTo(0.33 + i * 0.14, 0.22, 0.2 + i * 0.13, -0.39, -0.64, -0.65)
    c.fill()
  }
  c.restore()
}

export function arrow(c: Brush, x: number, y: number, angle: number, s: number) {
  c.save()
  c.translate(x, y)
  c.rotate(angle)
  c.scale(s / 60, s / 60)
  c.shadowBlur = 7
  c.shadowColor = '#ffab24'
  const streak = c.createLinearGradient(-63, 0, 0, 0)
  streak.addColorStop(0, '#ff7f0000')
  streak.addColorStop(0.8, '#ffb321')
  streak.addColorStop(1, '#fff')
  c.fillStyle = streak
  c.beginPath()
  c.moveTo(-66, 0)
  c.lineTo(-7, -3)
  c.lineTo(-7, 3)
  c.fill()
  c.fillStyle = '#fff8c5'
  c.fillRect(-26, -1, 24, 2)
  for (const d of [-1, 1]) {
    c.beginPath()
    c.moveTo(4, 0)
    c.lineTo(-9, d * 6)
    c.lineTo(-6, 0)
    c.fill()
    c.beginPath()
    c.moveTo(-20, 0)
    c.lineTo(-26, d * 5)
    c.lineTo(-34, d * 5)
    c.lineTo(-28, 0)
    c.fill()
  }
  c.restore()
}

export function lightning(c: Brush, x: number, y: number, u: number, v: number, s: number) {
  c.save()
  c.shadowBlur = 10
  c.shadowColor = '#00edff'
  c.lineJoin = 'round'
  c.beginPath()
  c.moveTo(x, y)
  for (let j = 1; j <= 9; j++) {
    const f = j / 9,
      d = j === 9 ? 0 : (j % 2 ? 1 : -1) * s * 0.11
    const px = x + (u - x) * f + d * 0.53,
      py = y + (v - y) * f + d
    c.lineTo(px, py)
    if (j === 3 || j === 6) {
      c.lineTo(px + s * 0.14, py + d * 1.5)
      c.lineTo(px + s * 0.11, py + d * 2)
      c.lineTo(px + s * 0.26, py + d * 3)
      c.moveTo(px, py)
    }
  }
  c.strokeStyle = '#27deff'
  c.lineWidth = 4
  c.stroke()
  c.strokeStyle = '#eaffff'
  c.lineWidth = 1.5
  c.stroke()
  c.restore()
}

export function crater(c: Brush, x: number, y: number, s: number) {
  c.save()
  c.translate(x, y + s * 0.34)
  c.scale(1, 0.35)
  const lava = c.createRadialGradient(0, 0, 0, 0, 0, s * 0.9)
  for (const [p, col] of [
    [0, '#ffca53'],
    [0.26, '#fa4417'],
    [0.54, '#350b15'],
    [0.72, '#fa5819'],
    [1, '#24091200'],
  ] as const)
    lava.addColorStop(p, col)
  c.fillStyle = lava
  c.fillRect(-s, -s, s * 2, s * 2)
  c.restore()
}

export function meteor(c: Brush, x: number, y: number, s: number, p: number) {
  c.save()
  const height = (1 - Math.min(1, p * 3) ** 2) * s * 2.7
  c.translate(x + height * 0.52, y + s * 0.28 - height)
  c.rotate(0.48)
  c.shadowColor = '#ff4113'
  c.shadowBlur = 18
  c.scale(s, s)
  for (const [i, col] of ['#ef2e0a', '#ffb411', '#fffacb'].entries()) {
    c.fillStyle = col
    const r = 0.34 - i * 0.09
    c.beginPath()
    c.arc(0, 0, r, 0, Math.PI)
    c.lineTo(-r * 0.6, -r * 3)
    c.lineTo(-r * 0.19, -r * 2)
    c.lineTo(r * 0.2, -r * 5)
    c.lineTo(r * 0.48, -r * 2.4)
    c.lineTo(r, -r * 3)
    c.fill()
  }
  c.restore()
}

export function blast(c: Brush, x: number, y: number, s: number, p: number, spikes: boolean) {
  c.save()
  c.translate(x, y)
  for (let i = 0; i < 14; i++) {
    c.rotate(tau / 14)
    const r = s * (0.25 + p * 1.65)
    if (spikes) {
      c.fillStyle = '#d2ecff'
      c.beginPath()
      c.moveTo(-4, r)
      c.lineTo(0, r + s * 0.44)
      c.lineTo(4, r)
      c.fill()
    } else {
      const radius = s * (0.12 + p * 0.33)
      const smoke = c.createRadialGradient(0, r, 0, 0, r, radius)
      smoke.addColorStop(0, '#390f24cc')
      smoke.addColorStop(0.7, '#db234088')
      smoke.addColorStop(1, '#d8001300')
      c.fillStyle = smoke
      c.fillRect(-radius, r - radius, 2 * radius, 2 * radius)
    }
  }
  c.restore()
}
