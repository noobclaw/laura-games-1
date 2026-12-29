export function localSlot(key, decode) {
  return {
    read() {
      try {
        const raw=wx.getStorageSync(key)
        return decode(typeof raw==='string'?raw:JSON.stringify(raw))
      } catch (_) { return decode('') }
    },
    write(value) {
      try { wx.setStorageSync(key,JSON.stringify(value)); return true }
      catch (_) { return false }
    }
  }
}
