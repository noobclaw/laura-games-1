export const prefs = {
  mute: false,
  bgm: 0.52,
  sfx: 0.72,
  reducedMotion: matchMedia('(prefers-reduced-motion: reduce)').matches,
  reducedFlash: matchMedia('(prefers-reduced-motion: reduce)').matches,
}
try {
  Object.assign(prefs, JSON.parse(localStorage.getItem('rl.preferences') || '{}'))
} catch {}
let context: AudioContext,
  music: GainNode,
  fx: GainNode,
  beat = 0,
  next = 0,
  voices = 0
export function mix() {
  if (!context) return
  music.gain.value = prefs.mute ? 0 : prefs.bgm ** 2
  fx.gain.value = prefs.mute ? 0 : prefs.sfx ** 2
}
function note(
  bus: GainNode,
  hz: number,
  end: number,
  len: number,
  type: OscillatorType,
  vol: number,
  delay = 0,
) {
  if (!context || voices >= 32 || document.hidden || prefs.mute) return
  const t = context.currentTime + delay,
    o = context.createOscillator(),
    g = context.createGain()
  voices++
  o.type = type
  o.frequency.setValueAtTime(hz, t)
  o.frequency.exponentialRampToValueAtTime(end, t + len)
  g.gain.setValueAtTime(0.0001, t)
  g.gain.linearRampToValueAtTime(vol, t + 0.007)
  g.gain.exponentialRampToValueAtTime(0.0001, t + len)
  o.connect(g).connect(bus)
  o.start(t)
  o.stop(t + len)
  o.onended = () => {
    voices--
    o.disconnect()
    g.disconnect()
  }
}
function score() {
  if (document.hidden || context.state !== 'running') return
  const now = context.currentTime
  if (next < now) next = now
  while (next < now + 0.12) {
    const bass = [146.83, 116.54, 174.61, 130.81][Math.floor(beat / 8) % 4]
    const n = bass * [2, 3, 4, 3, 5, 4, 3, 2][beat % 8],
      delay = next - now
    if (beat % 4 === 0) note(music, bass, bass, 1.95, 'sine', 0.22, delay)
    note(music, n, n, 1.2, 'triangle', beat % 2 ? 0.045 : 0.1, delay)
    note(music, 1610, 600, 0.05, 'sine', 0.035, delay)
    next += 0.32
    beat++
  }
}
let background = false
window.addEventListener('reellegion-phase', (e) => {
  background = (e as CustomEvent).detail !== 'active'
  if (background) void context?.suspend()
  else if (context) wake()
})
export function wake() {
  if (background) return
  if (document.hidden || !window.AudioContext) return
  if (!context) {
    context = new AudioContext()
    const limiter = context.createDynamicsCompressor()
    limiter.connect(context.destination)
    music = context.createGain()
    fx = context.createGain()
    music.connect(limiter)
    fx.connect(limiter)
    mix()
    setInterval(score, 60)
  }
  if (context.state !== 'running') void context.resume().catch(() => {})
}
for (const event of ['pointerdown', 'keydown']) window.addEventListener(event, wake)
document.addEventListener('visibilitychange', () => {
  if (document.hidden) void context?.suspend()
  else if (context) for (const ms of [0, 300, 1000, 2500]) setTimeout(wake, ms)
})
const presets = {
  jackpot: [148, 39, 0.48],
  crit: [180, 49, 0.24],
  tap: [640, 320, 0.09],
  reject: [160, 72, 0.18],
  tick: [1200, 140, 0.06],
  rise: [220, 1340, 0.51],
  arrow: [850, 90, 0.23],
  clash: [1710, 300, 0.16],
  boom: [123, 28, 0.54],
  coin: [960, 1440, 0.34],
  forge: [640, 308, 0.45],
  win: [392, 392, 0.5],
  lose: [260, 120, 0.8],
}
export function sound(key: keyof typeof presets, column = 0) {
  if (!context || prefs.mute) return
  if (key === 'tick') {
    const root = [330, 415, 494][column] ?? 330
    for (const [i, k] of [1, 2, 3.03, 5.1].entries())
      note(fx, root * k * 1.22, root * k, 0.145 - i * 0.023, 'triangle', 0.17 / (1 + i))
    note(fx, 2100, 290, 0.045, 'square', 0.038, 0.024)
    return
  }
  if (key === 'forge') {
    note(fx, 170, 42, 0.42, 'triangle', 0.27)
    for (const [i, k] of [548, 939, 1548, 2380].entries())
      note(fx, k * 1.022, k, 1.16 - i * 0.19, 'sine', 0.14 / (1 + i), 0.013)
  }
  if (key === 'crit' || key === 'jackpot') {
    note(fx, 115, 38, key === 'crit' ? 0.3 : 0.58, 'sine', 0.41)
    note(fx, 3250, 770, 0.078, 'square', 0.046)
    note(fx, 1560, 1500, 0.34, 'sine', 0.09)
    if (key === 'jackpot') sound('win')
  }
  const [a, b, d] = presets[key]
  note(fx, a * (1 + Math.random() * 0.025), b, d, key === 'boom' ? 'sawtooth' : 'triangle', 0.19)
  if (['forge', 'clash', 'boom'].includes(key)) note(fx, a * 2.7, b * 1.3, d * 0.7, 'square', 0.038)
  if (key === 'coin' || key === 'win')
    (key === 'win' ? [494, 587, 784, 988, 1175] : [1680]).forEach((f, i) =>
      note(fx, f, f, 0.54, 'sine', 0.14, 0.07 * (i + 1)),
    )
}
