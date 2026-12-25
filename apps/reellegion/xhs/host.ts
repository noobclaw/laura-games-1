import { fitStage, logicalRect, point, rotated } from './stage'
const xhs = (window as any).xhs || {}
const api = xhs.miniTool || {}
let version = 0
export let challenge: any
export const has = (name: string, min = 0) => version >= min && typeof api[name] === 'function'
export async function timed(p: Promise<any>, ms: number) {
  let timer = 0
  try {
    return await Promise.race([
      p,
      new Promise((_, fail) => {
        timer = window.setTimeout(() => fail(Error('timeout')), ms)
      }),
    ])
  } finally {
    clearTimeout(timer)
  }
}
export async function call(name: string, args?: any, ms = 3200) {
  if (!has(name)) throw Error(name)
  const task = api[name](args)
  if (!task || typeof task.then !== 'function') throw Error(name)
  const response = await timed(task, ms)
  if (response?.errCode || /:fail/i.test(response?.errMsg || '')) throw response
  return response
}
let seq = 0
async function layout() {
  const current = ++seq
  const style = document.documentElement.style
  fitStage()
  const root = document.documentElement
  for (const k of ['capsuleX', 'capsuleY', 'left', 'right', 'bot', 'top', 'safe', 'barLeft'])
    style.removeProperty('--' + k)
  root.classList.remove('shortSafeArea')
  if (!has('getWindowInfo')) return
  try {
    const info = await timed(Promise.resolve(api.getWindowInfo({})), 1100)
    if (seq !== current) return
    const safe = info.safeArea || {}
    const r = logicalRect({
      left: safe.left || 0,
      top: safe.top || 0,
      right: safe.right ?? (safe.left || 0) + (safe.width || innerWidth),
      bottom: safe.bottom ?? (safe.top || 0) + (safe.height || innerHeight),
    })
    const m = info.menuButtons || {}
    const cap = m.capsule || info.capsule
    const buttons = (cap?.width > 0 ? [cap] : [m.back, m.me, m.share])
      .filter((b) => b && Number.isFinite(b.left) && Number.isFinite(b.top))
      .map((b) =>
        logicalRect({
          left: b.left,
          top: b.top,
          right: b.right ?? b.left + b.width,
          bottom: b.bottom ?? b.top + b.height,
        }),
      )
      .filter((b) => b.width > 0 && b.height > 0)
    const px = (k: string, n: number) => style.setProperty('--' + k, Math.max(0, n) + 'px')
    if (cap?.width > 0 && cap.height > 0 && Number.isFinite(cap.left) && Number.isFinite(cap.top)) {
      // The dots occupy the physical left half, even when the stage is rotated.
      const dots = point(cap.left + cap.width / 4, cap.top + cap.height / 2)
      px('capsuleX', dots.x)
      px('capsuleY', dots.y)
    }
    const width = Math.max(innerWidth, innerHeight)
    const height = Math.min(innerWidth, innerHeight)
    // A portrait host's top controls become a left gutter, not a tall header.
    if (rotated()) r.left = Math.max(r.left, ...buttons.map((b) => b.right + 5))
    const bottom = rotated() ? 0 : Math.max(0, ...buttons.map((b) => b.bottom))
    const start = rotated() ? r.left : Math.max(r.left, m.back?.right || 0)
    const end = Math.min(r.right, ...buttons.filter((b) => b.left > width / 2).map((b) => b.left))
    const separate =
      !rotated() &&
      (end - start < 344 || buttons.some((b) => b.left < width / 2 && b.right > start))
    const barTop = separate ? Math.max(r.top, bottom) : r.top
    const top = Math.max(barTop + 42, bottom + 5)
    px('left', r.left)
    px('right', width - r.right)
    px('bot', height - r.bottom)
    px('safe', barTop)
    px('top', top)
    px('barLeft', (separate ? r.left : start) + 6)
    root.classList.toggle('shortSafeArea', r.bottom - top < 338)
    window.dispatchEvent(new Event('stagefit'))
  } catch {}
}
export async function initPlatform() {
  let opts = xhs.launchOptions
  if (!Number(opts?.miniToolEnv?.buildVersion) && has('getLaunchOptions')) {
    try {
      opts = await call('getLaunchOptions', undefined, 1500)
    } catch {}
  }
  version = Math.floor(Number(opts?.miniToolEnv?.buildVersion) / 1000) || 0
  window.addEventListener('resize', layout)
  void layout()
  try {
    const raw =
      opts?.miniToolSnapshotInfo ??
      opts?.query?.miniToolSnapshotInfo ??
      opts?.miniToolEnv?.miniToolSnapshotInfo
    if (typeof raw !== 'string' || new TextEncoder().encode(raw).length > 2048) return
    const o = JSON.parse(raw)
    const inRange = (n: number, max: number) => Number.isInteger(n) && n >= 0 && n <= max
    if (
      inRange(o.seed, 4294967295) &&
      inRange(o.bp, 5) &&
      inRange(o.asc, 10) &&
      o.level === 1 &&
      (!o.daily || (typeof o.daily === 'string' && /^\d{4}-\d\d-\d\d$/.test(o.daily)))
    )
      challenge = o
  } catch {}
}
let buzz = -Infinity,
  lit = false
export function haptic() {
  const now = performance.now()
  if (now - buzz >= 70 && has('vibrateShort', 9500)) {
    buzz = now
    void call('vibrateShort', { type: 'light' }).catch(() => {})
  }
}
export function screen(on: boolean) {
  if (lit !== on && has('setKeepScreenOn', 9550)) {
    lit = on
    void call('setKeepScreenOn', { keepScreenOn: on }).catch(() => {})
  }
}
export const canTip = () => has('rewardAuthor', 9533) && xhs.launchOptions?.rewardEnabled !== false
export async function review(prompt: string) {
  try {
    if (typeof xhs.AI?.createModel !== 'function') return ''
    const model = xhs.AI.createModel('DeepSeek-V4.1-Flash-1017')
    const result = await timed(
      model.generateText({ messages: [{ role: 'user', content: prompt }], max_output_tokens: 100 }),
      3500,
    )
    const reply = (result.choices?.[0]?.message?.content || result.text || '').trim()
    if (reply && !/[a-z<>]/i.test(reply)) return reply.slice(0, 42)
  } catch {}
  return ''
}
const key = 'legion.v1',
  collection = 'legion'
let writable = false,
  cloud = false,
  cloudId = '',
  nextSync = 0,
  timer = 0,
  latest = ''
export let warning = ''
export function protect() {
  writable = false
  warning = '存档暂不可用，本次进度仅在内存中保留'
}
const guideKey = 'xhs_follow_guide_seen_v1'
const followKey = 'xhs_follow_gift_claimed_v1'
export let followGiftClaimed = false
let localReceipt = false,
  cloudReceipt = false,
  receiptCloudAvailable = false

// The save includes the receipt and balances in one write. Independent mirrors
// survive an older campaign snapshot overwriting the main slot on another device.
async function readFollowReceipt() {
  const { data } = await call('getStorage', { key: followKey })
  localReceipt = data === '1'
  if (localReceipt) followGiftClaimed = true
}
async function readCloudReceipt() {
  if (!has('queryCloudStorage', 9510)) return
  try {
    const { items } = await call('queryCloudStorage', { collection: followKey, limit: 1 }, 1800)
    cloudReceipt = items.some((row: any) => row.content?.[followKey] === true)
    if (cloudReceipt) followGiftClaimed = true
    receiptCloudAvailable = true
  } catch (error: any) {
    receiptCloudAvailable = false
    // Only explicit lack of permission allows local-only claims.
    if (error?.errCode !== 1006) throw error
  }
}
function mirrorFollowReceipt() {
  if (!localReceipt)
    void call('setStorage', { key: followKey, data: '1' })
      .then((r) => {
        localReceipt = r.errMsg === 'setStorage:ok'
      })
      .catch(() => {})
  if (receiptCloudAvailable && !cloudReceipt)
    void call('addCloudStorage', {
      collection: followKey,
      items: [{ content: { [followKey]: true } }],
    })
      .then((r) => {
        cloudReceipt = r.data[0].status === 'SUCCESS'
      })
      .catch(() => {})
}
export async function checkFollowReceipt() {
  // Recheck at tap time in case a different session claimed since launch.
  await Promise.all([readFollowReceipt(), readCloudReceipt()])
  if (followGiftClaimed) mirrorFollowReceipt()
  return followGiftClaimed
}
let seen = false
async function readGuide() {
  try {
    const { data } = await call('getStorage', { key: guideKey })
    seen = data === '1'
  } catch {}
}
export function firstResult() {
  if (seen) return false
  seen = true
  if (writable) void call('setStorage', { key: guideKey, data: '1' }).catch(() => {})
  return true
}
// V1.0.2 wrote unpadded month/day. A newer campaign must never lower a receipt.
function shareReceipt(record: any) {
  const { day, count } = record?.gifts || {}
  if (typeof day !== 'string' || !/^\d{4}-\d{1,2}-\d{1,2}$/.test(day)) return { day: '', count: 0 }
  return {
    day: day
      .split('-')
      .map((n) => n.padStart(2, '0'))
      .join('-'),
    count: Number.isSafeInteger(count) ? Math.max(0, Math.min(3, count)) : 0,
  }
}
function higherReceipt(a: ReturnType<typeof shareReceipt>, b: ReturnType<typeof shareReceipt>) {
  return b.day > a.day || (b.day === a.day && b.count > a.count) ? b : a
}
export async function latestShares() {
  await queue
  const { data } = await call('getStorage', { key })
  let receipt = shareReceipt(data && JSON.parse(data))
  if (has('queryCloudStorage', 9510)) {
    try {
      const { items } = await call('queryCloudStorage', { collection }, 1800)
      for (const row of items) {
        if (!row.id || !row.content?.meta) throw Error()
        if (!cloudId) cloudId = row.id
        receipt = higherReceipt(receipt, shareReceipt(row.content))
      }
      cloud = true
    } catch (error: any) {
      if (error?.errCode !== 1006) throw error
    }
  }
  return receipt
}
export let importedClaims = false
export async function load() {
  if (!has('getStorage', 9460) || !has('setStorage', 9460)) {
    protect()
    return
  }
  let record
  try {
    const [{ data }] = await Promise.all([
      call('getStorage', { key }),
      readGuide(),
      readFollowReceipt().catch(() => {}),
    ])
    if (data !== null && typeof data !== 'string') throw Error()
    if (data) record = JSON.parse(data)
    if (record?.followGiftClaimed === true || record?.[followKey] === true) followGiftClaimed = true
    writable = true
  } catch {
    protect()
    return
  }
  const localShare = shareReceipt(record)
  let share = localShare
  const localClaimed = record?.[followKey] === true
  const receiptRead = readCloudReceipt().catch(() => {})
  let synced = false
  if (has('queryCloudStorage', 9510))
    try {
      const { items } = await call('queryCloudStorage', { collection }, 1800)
      // Claims are permanent even when the newer snapshot came from a different device.
      const localClaims = record?.gifts?.claims | 0
      let claims = localClaims
      for (const row of items) {
        if (!row.id || !row.content?.meta) throw Error()
        if (!cloudId) cloudId = row.id
        if (row.content.followGiftClaimed === true || row.content[followKey] === true)
          followGiftClaimed = synced = true
        share = higherReceipt(share, shareReceipt(row.content))
        claims |= row.content.gifts?.claims | 0
        if (!record || row.content.updated > record.updated) record = row.content
      }
      if (record && claims) record.gifts = { ...record.gifts, claims: claims & 31 }
      importedClaims = claims !== localClaims
      cloud = true
    } catch {
      cloud = false
    }
  if (record && share.day) {
    if (
      record.gifts?.day !== share.day ||
      record.gifts?.count !== share.count ||
      localShare !== share
    )
      importedClaims = true
    // Never carry yesterday's coupon or trial into a snapshot with a later share date.
    if (shareReceipt(record).day < share.day) {
      record.gifts = { ...record.gifts, pass: false }
      if (Array.isArray(record.trial) && record.trial.length) {
        record.coreIds = record.coreIds.filter((id: string) => !record.trial.includes(id))
        record.trial = []
        record.undo = []
        record.history = []
      }
    }
    record.gifts = { ...record.gifts, ...share }
  }
  await receiptRead
  if (followGiftClaimed) {
    mirrorFollowReceipt()
    if (!localClaimed || (cloud && !synced)) importedClaims = true
  }
  return record
}
let syncing = false
let urgent = false
function scheduleCloud(priority = false) {
  if (!cloud) return
  urgent = urgent || priority
  if (syncing || (timer && !urgent)) return
  clearTimeout(timer)
  timer = window.setTimeout(sync, urgent ? 150 : Math.max(800, nextSync - Date.now()))
}
async function sync() {
  syncing = true
  urgent = false
  const snapshot = latest
  timer = 0
  nextSync = Date.now() + 60000
  try {
    const content = JSON.parse(snapshot)
    content.undo = []
    content.history = []
    if (new TextEncoder().encode(JSON.stringify(content)).length > 65536) return
    const item = cloudId ? { id: cloudId, content } : { content }
    const res = await call(cloudId ? 'updateCloudStorage' : 'addCloudStorage', {
      collection,
      items: [item],
    })
    if (res.data[0].status === 'SUCCESS' && res.data[0].id) cloudId = res.data[0].id
    else cloud = false
  } catch {
    cloud = false
  } finally {
    syncing = false
    if (snapshot !== latest) scheduleCloud()
  }
}
let queue = Promise.resolve(false)
export function write(record: any, reason: 'normal' | 'coupon' | 'follow' | 'share' = 'normal') {
  if (!writable) return Promise.resolve(false)
  const claimed = followGiftClaimed || reason === 'follow'
  const data = JSON.stringify({
    ...record,
    followGiftClaimed: claimed,
    [followKey]: claimed || undefined,
    updated: Date.now(),
  })
  queue = queue.then(async () => {
    try {
      if (new TextEncoder().encode(data).length > 1000000) throw Error()
      const res = await call('setStorage', { key, data })
      if (res?.errMsg !== 'setStorage:ok') throw Error()
      warning = ''
      latest = data
      if (reason === 'follow') {
        followGiftClaimed = true
        mirrorFollowReceipt()
      }
      scheduleCloud(reason !== 'normal')
      return true
    } catch {
      warning = '存档写入失败，请稍后重试'
      return false
    }
  })
  return queue
}
export const canSave = () => writable
const cache = new Map()
let blocked = false,
  cooldown = 0
export const ranks = () => !blocked && has('getRankList', 9510) && has('getMyRank', 9510)
function rankError(e: any) {
  if (e?.errCode === 1005) blocked = true
  if (e?.errCode === 2009) cooldown = Date.now() + 60000
}
export function finish(scores: number[]) {
  if (has('setCloseRetentionEnabled', 9533) && canTip())
    void call('setCloseRetentionEnabled', { enabled: true }).catch(() => {})
  if (!blocked && has('submitScore', 9510) && Date.now() >= cooldown) {
    cache.clear()
    scores.forEach((n, i) => {
      if (Number.isFinite(n))
        void call('submitScore', { board: i + 1, score: Math.min(1000000, Math.max(0, n)) }).catch(
          rankError,
        )
    })
  }
}
export async function ranking(board: number, period: string) {
  const k = board + period
  if (cache.get(k)?.expiry > Date.now()) return cache.get(k).lines
  const args = { board, period }
  for (const delay of [0, 500, 1000, 2000, 4000]) {
    if (delay) await new Promise((r) => setTimeout(r, delay))
    if (!ranks() || Date.now() < cooldown) break
    try {
      const { data } = await call('getRankList', args)
      const mine = await call('getMyRank', args)
      const label = (
        {
          EXACT: '第 ' + mine.rank + ' 名',
          OVER_LIMIT: '500+',
          NO_SCORE: '本期暂无成绩',
          NOT_PARTICIPATING: '未参与',
        } as any
      )[mine.status]
      const lines = [
        '我的排名 · ' + label,
        ...(data.length
          ? data.map((r: any) => r.rank + '　' + (r.nickname || '匿名团长') + '　' + r.score)
          : ['暂无上榜军团']),
      ]
      cache.set(k, { lines, expiry: Date.now() + 45000 })
      return lines
    } catch (e: any) {
      rankError(e)
      if (e?.errCode !== 2002) break
    }
  }
  throw Error()
}
