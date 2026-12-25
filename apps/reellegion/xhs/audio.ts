const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches
export const prefs = { bgm: true, sfx: true, reducedMotion: reduced, reducedFlash: reduced }
const bg = document.querySelector<HTMLAudioElement>('#music')!
const clips = {
  tap: 'reel_tick',
  tick: 'reel_tick',
  stop: 'reel_stop',
  lever: 'lever',
  rise: 'lever',
  reject: 'reel_stop',
  line: 'win_line',
  jackpot: 'jackpot',
  clash: 'hit_melee',
  arrow: 'hit_melee',
  magic: 'hit_crit',
  crit: 'hit_crit',
  boom: 'hit_crit',
  coin: 'coin',
  forge: 'forge_anvil',
  evolve: 'evolve',
  horn: 'forge_anvil',
  win: 'victory',
  lose: 'defeat',
}
// Dedicated sources prevent a rapid attack from aborting an in-flight media load.
const pool = new Map<string, HTMLAudioElement>()
for (const clip of new Set(Object.values(clips))) {
  const el = new Audio()
  el.setAttribute('playsinline', '')
  el.preload = 'auto'
  el.src = './audio/' + clip + '.mp3'
  el.volume = 0.55
  pool.set(clip, el)
}
const voices = Array.from(pool.values())
let sleeping = false,
  musicReady = false,
  lastTap = -Infinity
const ready = new Set<HTMLAudioElement>()
const active = () => !sleeping && !document.hidden
function start(el: HTMLAudioElement) {
  try {
    const p = el.play()
    if (p)
      p.then(
        () => {
          if (el.paused) return
          if (el === bg) musicReady = true
          else {
            ready.add(el)
            if (el.muted) el.pause()
          }
        },
        () => {
          if (el === bg) musicReady = false
          else ready.delete(el)
        },
      )
  } catch {
    if (el === bg) musicReady = false
    else ready.delete(el)
  }
}
export function sound(key: keyof typeof clips, column = 1) {
  if (!active() || !prefs.sfx) return
  const now = performance.now()
  if (key === 'tap') {
    if (now - lastTap < 100) return
    lastTap = now
  }
  const el = pool.get(clips[key])!
  if (!el.paused && el.currentTime < 0.04) return
  el.currentTime = 0
  el.muted = false
  el.playbackRate = key === 'stop' ? 0.93 + column * 0.07 : 1
  start(el)
}
export function mix() {
  if (!active() || !prefs.bgm) bg.pause()
  else if (bg.paused) start(bg)
  if (!active() || !prefs.sfx) voices.forEach((el) => el.pause())
}
function unlock() {
  if (!active()) return
  mix()
  if (!prefs.sfx || ready.size === voices.length) return
  // Prime each channel inside the gesture. A rejected play is retried on the next gesture.
  for (const el of voices)
    if (!ready.has(el) && el.paused) {
      el.muted = el !== pool.get('reel_tick')
      start(el)
    }
  lastTap = performance.now()
}
for (const event of ['touchstart', 'touchend', 'pointerdown', 'click', 'keydown'])
  window.addEventListener(event, unlock, true)
function suspend(value: boolean) {
  sleeping = value
  if (value || musicReady) mix()
}
document.addEventListener('visibilitychange', () => suspend(document.hidden))
window.addEventListener('pagehide', () => suspend(true))
window.addEventListener('pageshow', () => suspend(false))
