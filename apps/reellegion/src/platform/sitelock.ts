declare const __CG_ALLOW_LOCALHOST__: boolean
const local = typeof __CG_ALLOW_LOCALHOST__ !== 'undefined' && __CG_ALLOW_LOCALHOST__

export function isAllowedCrazyGamesHost(hostname: string, allowLocalhost = local): boolean {
  const host = hostname.toLowerCase()
  return (
    host === 'crazygames.com' ||
    (host.endsWith('.crazygames.com') &&
      host.split('.').every((label) => /^[a-z0-9-]+$/.test(label))) ||
    (allowLocalhost && (host === 'localhost' || host === '127.0.0.1'))
  )
}

export function enforceCrazyGamesSitelock(): boolean {
  if (isAllowedCrazyGamesHost(window.location.hostname)) return true
  document.body.textContent = 'Available only on CrazyGames'
  document.body.style.cssText =
    'margin:0;height:100vh;display:grid;place-items:center;background:#11152c;color:white;font:600 18px system-ui'
  return false
}
