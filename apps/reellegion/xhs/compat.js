if (!Array.prototype.flatMap)
  Object.defineProperty(Array.prototype, 'flatMap', {
    value(fn) {
      return [].concat(...this.map(fn))
    },
  })
if (!Object.fromEntries)
  Object.fromEntries = (pairs) =>
    pairs.reduce((result, [key, value]) => {
      result[key] = value
      return result
    }, {})
