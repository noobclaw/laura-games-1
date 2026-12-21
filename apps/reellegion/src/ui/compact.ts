export function compact(n: number) {
  if (n >= 1e9) return n.toExponential(1).replace('e+', 'e')
  if (n >= 1000000) return Math.round(n / 1000000) + 'M'
  return n >= 10000 ? Math.round(n / 1000) + 'k' : n >= 1000 ? Math.round(n / 100) / 10 + 'k' : n
}
