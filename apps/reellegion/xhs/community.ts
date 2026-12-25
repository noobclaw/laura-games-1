import { button as b } from './button'
import { redeem, committing, claimFollowGift, state } from './session'
import { haptic, followGiftClaimed } from '../host'
import { sound } from '../engine/audio'

const games = [
  ['🌿', '收纳日子·治愈整理', '50关强迫症治愈收纳'],
  ['🚜', '暴走割草机·解压割草', '3D满屏解压割草'],
  ['🎲', '80亿分之10·人生模拟', '开局随机投胎体验'],
  ['🔍', '线索网格·每日推理', '零瞎猜逻辑破案'],
  ['🧪', '炼金魔药轮盘', '暗夜酒馆心理博弈'],
  ['🎰', '拉霸召唤军团', '横屏滚轮微调肉鸽'],
  ['🎨', '超级变色龙躲猫猫', '涂鸦鸦游戏 · 横屏3D单机捉迷藏'],
  ['🕌', '阿拉伯市集·大亨', '横屏手绘异域经营'],
]
const close = b('dismiss', '×', 'exit', false, '关闭')
function library() {
  const cards = games
    .map(([icon, name, detail]) => {
      const current = name === '拉霸召唤军团'
      return `<li class="${current ? 'playing' : ''}"><span>${icon}</span>${current ? '<em>当前在玩</em>' : ''}
      <strong>${name}</strong><small>${detail}</small></li>`
    })
    .join('')
  return `<section class="communityCard">${close}<h2 id="communityTitle">更多游戏</h2>
    <ul class="catalog">${cards}</ul>
    <p>点胶囊 ··· → 点作者头像进主页，8 款免下载直接玩</p>
    <div class="shortcuts">${b('follow', '关注指引', 'gold')}${b('redeem', '兑换码')}</div></section>`
}

const claimedLabel = '见面礼已领取'
function guide() {
  return `<div class="beacon" aria-hidden="true">
    <div class="halo">···</div>
    <svg viewBox="0 0 220 170" preserveAspectRatio="none">
      <defs><linearGradient id="flare" x2="0" y2="1">
        <stop stop-color="#ffe363"/><stop offset=".46" stop-color="#ff9d14"/><stop offset="1" stop-color="#ff5e11"/>
      </linearGradient></defs>
      <path d="M190 0 L219 58 L198 50 Q177 155 3 166 Q145 129 171 44 L145 48 Z"
        fill="url(#flare)" stroke="#fff0a6" stroke-width="3" stroke-linejoin="round"/>
      <path d="M190 9 L205 41 L188 30 L160 41 Z" fill="#fff2a5"/>
    </svg></div>
    <strong class="direction">点胶囊 ··· 就能关注</strong>
    <section class="communityCard">
      <h2 id="communityTitle">关注作者，福利先到</h2>
      <p role="status">${followGiftClaimed ? '见面礼已领，去主页简介还能领 5 组隐藏福利码～' : '关注后切回自动到账 · 每个账号限领一次'}</p>
      <div class="perks">
        <div><span>✨</span>新作首发<small>第一时间玩到</small></div>
        <div><span>🎟️</span>主页放兑换码<small>不定时发福利码</small></div>
        <div><span>🎁</span>关注就送<small>军费+100+微调+2</small></div>
      </div>
      ${b('followGift', followGiftClaimed ? claimedLabel : '我已点胶囊关注 · 领见面礼', 'gold', followGiftClaimed)}
      <div class="guideLinks">${b('redeem', '输入主页兑换码')} · ${b('dismiss', '稍后关注')}</div>
    </section>`
}

function form() {
  return `<section class="communityCard">${close}<h2 id="communityTitle">福利兑换码</h2>
    <p>点胶囊 ··· 进入作者主页，简介和置顶笔记不定时更新福利码</p>
    <input type="text" maxlength="40" autocomplete="off" autocorrect="off" spellcheck="false"
      aria-label="福利兑换码" placeholder="输入作者主页获取的兑换码">
    <div class="receipt" role="status">每个兑换码每个账号限领一次</div>
    ${b('claimCode', '立即兑换', 'gold')}
    </section>`
}

// A separate modal preserves the underlying shop, battle and inspection screens.
const layer = document.querySelector<HTMLDialogElement>('#community')!
let refresh: () => void
type View = 'follow' | 'games' | 'redeem'
export function openCommunity(view: View, render: () => void) {
  awaySince = null
  refresh = render
  layer.dataset.view = view
  layer.innerHTML = view === 'follow' ? guide() : view === 'games' ? library() : form()
  if (!layer.hasAttribute('open')) {
    if (layer.showModal) layer.showModal()
    else layer.setAttribute('open', '')
  }
  layer.querySelector<HTMLButtonElement>('button:enabled')!.focus()
  layer.scrollTop = 0
}
function dismiss() {
  if (committing && layer.dataset.view !== 'follow') return
  awaySince = null
  if (layer.close) layer.close()
  else layer.removeAttribute('open')
  delete layer.dataset.view
  layer.innerHTML = ''
}
async function claim() {
  if (committing) return
  const input = layer.querySelector('input')!
  const receipt = layer.querySelector<HTMLElement>('.receipt')!
  const button = layer.querySelector<HTMLButtonElement>('[data-act=claimCode]')!
  button.disabled = true
  input.blur()
  const result = await redeem(input.value)
  input.value = ''
  button.disabled = false
  receipt.classList.toggle('failed', !!result.error)
  receipt.textContent = result.error || '兑换成功 · ' + result.message
  sound(result.error ? 'reject' : 'coin')
  if (!result.error) refresh()
}
let claiming = false
let awaySince: number | null = null
function watching() {
  return (
    layer.hasAttribute('open') && layer.dataset.view === 'follow' && !followGiftClaimed && !claiming
  )
}
function leave() {
  if (watching() && awaySince === null) awaySince = Date.now()
}
function resume() {
  if (document.hidden || awaySince === null) return
  const elapsed = Date.now() - awaySince
  awaySince = null
  if (elapsed >= 1200 && watching())
    void welcome(layer.querySelector<HTMLButtonElement>('[data-act=followGift]')!)
}
window.addEventListener('blur', leave)
window.addEventListener('focus', resume)
document.addEventListener('visibilitychange', () => (document.hidden ? leave() : resume()))

async function welcome(button: HTMLButtonElement) {
  if (!watching() || committing) return
  claiming = true
  awaySince = null
  button.disabled = true
  try {
    await receive(button)
  } finally {
    claiming = false
    button.disabled = followGiftClaimed
  }
}
async function receive(button: HTMLButtonElement) {
  const status = layer.querySelector('p')!
  status.textContent = '正在核对领取记录…'
  const result = await claimFollowGift()
  if (!button.isConnected) {
    if (!result.error) refresh()
    if (followGiftClaimed && layer.dataset.view === 'follow') openCommunity('follow', refresh)
    return
  }
  if (followGiftClaimed) button.textContent = claimedLabel
  if (result.error) {
    status.textContent = result.error
    sound('reject')
    return
  }
  refresh()
  sound('coin')
  const campaign = state.practice || state
  const balance = result.banked
    ? '普通战役备战时生效'
    : `现有军费 ${campaign.gold} · 微调 ${campaign.nudges} 次`
  layer.querySelector('h2')!.textContent = '🎉 感谢关注！见面礼已到账'
  status.innerHTML = `军费 +100 · 微调 +2　${balance}<br>去主页简介还能领 5 组隐藏福利码～`
  layer.querySelector('section')!.classList.add('giftReceived')
  const toast = document.createElement('output')
  toast.textContent = '见面礼已到账 · 军费 +100 · 微调 +2'
  layer.appendChild(toast)
  window.setTimeout(() => toast.remove(), 2000)
}
layer.addEventListener('click', (e) => {
  e.stopPropagation()
  const target = (e.target as Element).closest('button')
  if (!target || target.disabled || (committing && target.dataset.act !== 'dismiss')) return
  sound('tap')
  haptic()
  const k = target.dataset.act
  if (k === 'dismiss') dismiss()
  if (k === 'follow' || k === 'redeem') openCommunity(k, refresh)
  if (k === 'claimCode') void claim()
  if (k === 'followGift') void welcome(target)
})
layer.addEventListener('keydown', (e) => {
  e.stopPropagation()
  if (e.key === 'Enter' && e.target instanceof HTMLInputElement && !e.repeat && !e.isComposing)
    void claim()
  if (e.key === 'Escape') {
    e.preventDefault()
    dismiss()
  }
})
layer.addEventListener('cancel', (e) => {
  e.preventDefault()
  dismiss()
})
