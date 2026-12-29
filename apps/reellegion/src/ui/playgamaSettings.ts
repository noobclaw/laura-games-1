import { mix, prefs, sound } from '../engine/audio'
import { keys, pg } from '../platform/playgama'

export function bindSettings(dialog: HTMLDialogElement, failed: () => void) {
  function save() {
    mix()
    try {
      void pg!.write(keys.prefs, JSON.stringify(prefs))
    } catch {
      failed()
    }
  }
  function volume(el: HTMLElement, percent: number) {
    const id = el.dataset.setting
    if (id !== 'bgm' && id !== 'sfx') return
    const n = Math.max(0, Math.min(100, Math.round(percent)))
    prefs[id] = n / 100
    el.style.setProperty('--volume', n + '%')
    el.setAttribute('aria-valuenow', String(n))
    mix()
  }
  function drag(e: PointerEvent) {
    const el = e.target as HTMLElement
    if (!el.matches('[role=slider]') || !e.isPrimary || !e.buttons) return
    if (e.type === 'pointerdown') el.setPointerCapture(e.pointerId)
    if (!el.hasPointerCapture(e.pointerId)) return
    const box = el.getBoundingClientRect()
    volume(el, ((e.clientX - box.left) * 100) / box.width)
  }
  dialog.addEventListener('pointerdown', drag)
  dialog.addEventListener('pointermove', drag)
  dialog.addEventListener('lostpointercapture', (e) => {
    if ((e.target as HTMLElement).matches('[role=slider]')) save()
  })
  dialog.addEventListener('keydown', (e) => {
    const el = e.target as HTMLElement
    if (!el.matches('[role=slider]') || !e.key.startsWith('Arrow')) return
    e.preventDefault()
    volume(el, Number(el.getAttribute('aria-valuenow')) + (/Up|Right/.test(e.key) ? 5 : -5))
    save()
  })
  dialog.addEventListener('click', (e) => {
    const el = e.target as HTMLElement
    const id = el.dataset.setting
    if (id !== 'mute' && id !== 'reducedMotion' && id !== 'reducedFlash') return
    prefs[id] = !prefs[id]
    el.setAttribute('aria-checked', String(prefs[id]))
    el.textContent = prefs[id] ? '✓' : '━'
    document.documentElement.classList.toggle('low', prefs.reducedMotion)
    document.documentElement.classList.toggle('dim', prefs.reducedFlash)
    save()
    sound('tap')
  })
}
