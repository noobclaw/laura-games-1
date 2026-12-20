export type RngState = [number, number, number, number]
export function seedFromString(s: string) {
  let h = 2166136261
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619)
  return h >>> 0
}
export function dailySeedForDate(day: string) {
  const [y, m, d] = day.split('-').map(Number)
  const leap = y % 4 === 0 && (y % 100 !== 0 || y % 400 === 0)
  if (
    !/^\d{4}-\d\d-\d\d$/.test(day) ||
    !y ||
    m < 1 ||
    m > 12 ||
    d < 1 ||
    d > [31, leap ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][m - 1]
  )
    throw new RangeError('Invalid day')
  return seedFromString('warforge/' + day)
}
const rot = (x: number, k: number) => (x << k) | (x >>> (32 - k))
export function createRng(seed: number | RngState) {
  let n = typeof seed === 'number' ? seed : 0
  function mix() {
    let x = (n = (n + 0x9e3779b9) >>> 0)
    x = Math.imul(x ^ (x >>> 16), 0x21f0aaad)
    x = Math.imul(x ^ (x >>> 15), 0x735a2d97)
    return (x ^ (x >>> 15)) >>> 0
  }
  let [a, b, c, d] = typeof seed === 'number' ? [mix(), mix(), mix(), mix()] : seed
  if (!(a | b | c | d)) d = 1
  function uint32() {
    const result = Math.imul(rot(Math.imul(b, 5), 7), 9)
    const t = b << 9
    c ^= a
    d ^= b
    b ^= c
    a ^= d
    c ^= t
    d = rot(d, 11)
    return result >>> 0
  }
  const next = () => uint32() / 4294967296
  const int = (limit: number) => Math.floor(next() * limit)
  function sample<T>(pool: readonly T[], count: number) {
    const copy = pool.slice(),
      out: T[] = []
    while (copy.length && out.length < count) out.push(copy.splice(int(copy.length), 1)[0])
    return out
  }
  return { uint32, next, int, sample, state: (): RngState => [a >>> 0, b >>> 0, c >>> 0, d >>> 0] }
}
