// Client coordinates are physical CSS pixels. DOM hit tests already handle transforms.
export const rotated = () => innerWidth < innerHeight
export function point(clientX: number, clientY: number) {
  return rotated() ? { x: clientY, y: innerWidth - clientX } : { x: clientX, y: clientY }
}
type Bounds = { left: number; top: number; right: number; bottom: number }
export function logicalRect(rect: Bounds) {
  const { x, y } = point(rotated() ? rect.right : rect.left, rect.top)
  const end = point(rotated() ? rect.left : rect.right, rect.bottom)
  return { x, y, left: x, top: y, right: end.x, bottom: end.y, width: end.x - x, height: end.y - y }
}
export function bounds(el: Element) {
  return logicalRect(el.getBoundingClientRect())
}
export function fitStage() {
  const root = document.documentElement
  root.classList.toggle('xhs-rot90', rotated())
  root.style.setProperty('--width', Math.max(innerWidth, innerHeight) + 'px')
  root.style.setProperty('--height', Math.min(innerWidth, innerHeight) + 'px')
}
fitStage()
