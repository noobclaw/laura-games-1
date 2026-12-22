type Action = 'purchaseIap' | 'restoreIap' | 'ackIap' | 'ready' | 'openPrivacy' | 'requestReview' | 'shareImage' | 'haptic'
declare global {
  interface Window {
    webkit?: {
      messageHandlers?: {
        reellegion?: { postMessage: (message: { action: Action; value?: string }) => void }
      }
    }
    ReelLegionAndroid?: { requestReview: () => void }
    __TAURI__?: {
      core: { invoke: (command: string, args: Record<string, string>) => Promise<void> }
    }
  }
}
export function ios(action: Action, value?: string) {
  const handler = window.webkit?.messageHandlers?.reellegion
  if (!handler) return false
  handler.postMessage(value === undefined ? { action } : { action, value })
  return true
}
