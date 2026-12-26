export function isGrandfatheredVersion(rawVersion) {
  if (['1.0','1.0.0','1.1','1.1.0'].includes(rawVersion)) return true
  if (typeof rawVersion !== 'number' &&
      (typeof rawVersion !== 'string' || /[^0-9]/.test(rawVersion))) return false
  const build = Number(rawVersion)
  return Number.isInteger(build) && build > 0 && build < 900
}

export function isLocked(freeTrial, entitled) {
  return Boolean(freeTrial && !entitled)
}

export function canPlayMode(freeTrial, entitled, mode) {
  return !isLocked(freeTrial, entitled) || mode === 'story'
}

export function canAdvanceAct(freeTrial, entitled, completedAct) {
  return completedAct < (isLocked(freeTrial, entitled) ? 1 : 4)
}

export function normalizeStoreState(prev, patch) {
  const state = {entitled:false, grandfathered:false, price:'', busy:false, event:''}
  for (const source of [prev, patch]) {
    if (!source || typeof source !== 'object') continue
    for (const field of Object.keys(state)) {
      if (typeof source[field] === typeof state[field]) state[field] = source[field]
    }
  }
  return state
}
