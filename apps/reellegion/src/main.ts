import './ui/style.css'
import {
  cores, bases,
  recipientIndex,
  lockedReplay,
  paylines,
  windowAt,
  type Action,
  type Base,
  type Promotion,
} from './core'
import { sprite, texture, preloadSprites } from './engine/sprites'
import { Arena } from './engine/battleCanvas'
import { pg } from './platform/playgama'
import { bindSettings } from './ui/playgamaSettings'
import { setPlatformMute, loadAudioPrefs, mix, prefs, sound } from './engine/audio'
import { t, lang, language, loadPlatformLanguage } from './i18n'
import {
  state as s,
  dispatch,
  storageError,
  startPractice,
  restore,

} from './ui/session'
import {
  ui,
  game,
  home,
  inspect,
  modal,
  result,
  promotion,
  canFastFuse,
  canFuse,
  showDropTargets,
  unitStats,
  imprintNames,
  fusionPreview,
  statChange,
  deployedStats,
} from './ui/views'
import { initPlatform, platformBridge } from './platform/bridge'
import { claim } from './ui/benefits'
import { listenForPurchases, requestPurchase } from './ui/treasury'
import type { Theme } from './core'
import { poster } from './ui/poster'
const arena = new Arena(),
  root = document.querySelector('main')!,
  dialog = document.querySelector('dialog')!,
  toast = document.querySelector('output')!
// iOS 15.0–15.3 WebKit predates native dialog support.
if (typeof dialog.showModal !== 'function') {
  Object.defineProperty(dialog, 'open', { get: () => dialog.hasAttribute('open') })
  dialog.showModal = () => {
    dialog.setAttribute('open', '')
    root.style.pointerEvents = 'none'
  }
  dialog.close = () => {
    dialog.removeAttribute('open')
    root.style.pointerEvents = ''
  }
  document.documentElement.classList.add('legacy-dialog')
}
let tipTimer = 0,
  spinTime = 0,
  payoutTime = 0,
  reactTime = 0,
  stops = 0
const isResult = () => !ui.home && ['cleared', 'defeat'].includes(s.phase)
function flash(text: string) {
  const out = dialog.open ? dialog.querySelector('output')! : toast
  out.textContent = text
  out.hidden = false
  clearTimeout(tipTimer)
  tipTimer = window.setTimeout(() => {
    out.hidden = true
    toast.hidden = true
  }, 1750)
}
function resetSelection(fastFuse = false) {
  ui.fastFuse = fastFuse && s.phase === 'prepare' && canFastFuse()
  ui.bench = ui.fastFuse && s.bench.length ? 0 : -1
  ui.move = -1
  ui.nudge = false
  ui.inspect = ''
}
function react(mood: string) {
  ui.react = mood
  reactTime = 1900
}
function draw() {
  if (!isResult())
    arena.draw(
      ui.spinning ? { ...s, army: s.army.slice(0, ui.revealed) } : s,
      ui.home,
      showDropTargets(),
    )
}
function render() {
  const panel = ui.inspect || ui.panel || s.phase
  const scroll = dialog.open && dialog.dataset.panel === panel ? dialog.scrollTop : 0
  dialog.dataset.panel = panel
  document.documentElement.classList.toggle('low', prefs.reducedMotion)
  document.documentElement.classList.toggle('dim', prefs.reducedFlash)
  document.documentElement.lang = lang
  document.title = t('title') + ' · ' + t('sub')
  root.innerHTML = ui.home ? home() : isResult() ? result() : game()
  if (!isResult()) {
    root.querySelector(ui.home ? '.home' : '.arena')!.prepend(arena.canvas)
    draw()
    if (ui.bench >= 0 || ui.move >= 0) preview(s.army.findIndex((_, i) => canFuse(i)))
  }
  const content = ui.inspect ? inspect(ui.inspect) : modal()
  dialog.className = ui.inspect
    ? 'inspect'
    : !ui.home && s.phase === 'shop' && !ui.panel
      ? 'shop'
      : ''
  if (content) {
    dialog.innerHTML = content + '<output hidden></output>'
    if (!dialog.open) dialog.showModal()
    dialog.scrollTop = scroll
  } else if (dialog.open) dialog.close()
  const canvas = document.querySelector<HTMLCanvasElement>('main #poster, dialog[open] #poster')
  if (__PLAYGAMA__) {
    if (canvas) void poster(canvas, true)
  } else if (canvas) {
    const share = document.querySelector<HTMLButtonElement>(
      'main [data-act="share"],dialog[open] [data-act="share"]',
    )!
    share.disabled = true
    void poster(canvas, ui.hideSeed).then(() => {
      share.disabled = false
    })
  }
  if (pg) {
    pg.gameplay(!ui.home && !isResult() && !['pause','settings'].includes(ui.panel))
    adsVisible = pg.canReward()
  }
  if (storageError) flash(t('save'))
}
function reject() {
  sound('reject')
  flash(t(storageError ? 'save' : 'invalid'))
}
function tease() {
  const icons = (ui.firstRoll ?? windowAt(s)).map((v) => v.tile.replace(/^gold_/, ''))
  return paylines
    .filter((_, i) => i < 3 || i > 5)
    .some((line) => {
      const [a, b] = line
        .slice()
        .sort((a, b) => (a % 3) - (b % 3))
        .map((i) => icons[i])
      return a === b || a === 'wild_gear' || b === 'wild_gear'
    })
}
type Summon = { index: number; line: number }
let batches: { summons: Summon[]; goldGained: number }[] = []
function rollDrums(time: number) {
  if (prefs.reducedMotion) return
  root.querySelectorAll<HTMLElement>('.drum').forEach((drum, i) => {
    const hot = ui.anticipate && i === 2
    const stop = [420, 635, hot ? 1110 : 850][i]
    const t = Math.min(1, time / stop)
    // Twelve symbols of travel. Reserve the final two for the golden slowdown.
    const remaining = hot
      ? time < 635
        ? 12 - (10 * time) / 635
        : 2 * (((1 - t) * 1110) / 475) ** 1.65
      : 12 * (1 - t)
    const age = Math.max(0, time - stop)
    const rebound = 0.24 * Math.sin(age / 34) * Math.exp(-age / 72)
    drum.style.transform = 'translateY(' + ((rebound - remaining) * 100) / 15 + '%)'
    drum.style.filter = 'blur(' + Math.min(hot && time >= 635 ? 0.75 : 3, remaining * 1.6) + 'px)'
    drum.parentElement!.classList.toggle('hot', hot && time >= 635 && time < stop + 140)
  })
}
function run(a: Action) {
  const before = s
  const events = dispatch(a)
  if (!events) {
    reject()
    return
  }
  const keepFusing = ui.fastFuse &&
    (a.type === 'ABSORB_UNIT' || a.type === 'FUSE_ALLY' || a.type === 'CHOOSE_PROMOTION')
  resetSelection(keepFusing)
  ui.lines = []
  ui.miss = false
  ui.callout = ''
  batches = []
  for (const e of events) {
    if (e.type === 'payout') batches.push({ summons: [], goldGained: Number(e.goldGained) })
    if (e.type === 'summon')
      batches[batches.length - 1].summons.push({ index: Number(e.index), line: Number(e.line) })
  }
  ui.panel = ''
  if (a.type === 'TOGGLE_LOCK_UNIT') ui.inspect = 'unit:' + a.index
  if (a.type === 'SPIN') {
    const rolls = events.filter((e) => e.type === 'payout')
    if (rolls.length > 1) {
      ui.firstRoll = rolls[0].cells as ReturnType<typeof windowAt>
      ui.bonusLines = (rolls[1].lines as { id: number }[]).map((l) => l.id)
    }
    ui.anticipate = tease()
    ui.revealed = before.army.length
    sound('lever')
    ui.spinning = true
    spinTime = 0
    stops = 0
  }
  const win = events.find((e) => e.type === 'payout')
  if (win) {
    ui.lines = (win.lines as { id: number }[]).map((l) => l.id)
    if (!ui.spinning) payout()
  }
  if (pg && !s.practice) {
    if (a.type === 'RESOLVE_BATTLE') {
      const win = arena.replay?.winner === 'left'
      pg.level(win ? 'completed' : 'failed', before.wave)
      if (s.phase === 'cleared') pg.achievement()
      if (win && !isResult()) void pg.interstitial('wave_clear')
    }
    if (a.type === 'START_RUN' || s.wave > before.wave) pg.level('started', s.wave)
  }
  if (a.type === 'START_RUN' || s.phase === 'combat') ui.collapsed = false
  if (s.phase === 'combat') {
    ui.react = ''
    arena.load(lockedReplay(s))
    if (s.wave % 5 === 0) sound('horn')
  } else if (a.type === 'RESOLVE_BATTLE') {
    const won = arena.replay?.winner === 'left'
    arena.load()
    react(won ? 'bravo' : 'ow')
    sound(won ? 'win' : 'lose')
    if (s.practice) ui.panel = 'practiceWin'
  }
  if (a.type === 'CHOOSE_PROMOTION' || a.type === 'CHOOSE_DECREE') {
    react('bravo')
    sound(a.type === 'CHOOSE_PROMOTION' ? 'evolve' : 'win')
  }
  const fusion = a.type === 'ABSORB_ALL_BENCH' || a.type === 'ABSORB_UNIT' || a.type === 'FUSE_ALLY'
  if (a.type === 'FORGE_REEL_TILE' || a.type === 'CHOOSE_PROMOTION' || fusion) sound('forge')
  if (a.type === 'BUY_MANUAL' || a.type === 'BUY_RELIC' || a.type === 'BUY_CORE' || a.type === 'CLAIM_DAILY_CHECKIN')
    sound('coin')
  if (['BUY_META_NODE', 'CLAIM_DAILY_CHECKIN'].includes(a.type)) ui.panel = 'tree'
  render()
  if (fusion) {
    const recipient = recipientIndex(a)
    const names = imprintNames(events)
    const burst = names ? t('imprintToast', { traits: names }) : ''
    const old = deployedStats(before.army[a.target], before)
    const next = deployedStats(s.army[recipient], s)
    const label = statChange(old, next) + '!'
    if (dialog.open) {
      const gain = document.createElement('strong')
      gain.className = 'levelGain'
      gain.textContent = label
      if (burst) {
        const line = document.createElement('span')
        line.textContent = burst
        gain.append(line)
      }
      dialog.querySelector('.bar')?.after(gain)
    } else {
      const u = s.army[recipient]
      const cell = root.querySelector<HTMLElement>(`[data-act="cell:${u.row * 3 + u.col}"]`)!
      const el = document.createElement('div')
      el.className = 'gain burstStats'
      el.textContent = label
      cell.parentElement!.append(el)
      if (burst) {
        const line = document.createElement('strong')
        line.textContent = burst
        el.prepend(line)
      }
      const arenaWidth = cell.parentElement!.clientWidth
      const half = el.offsetWidth / 2 + 5
      el.style.left = Math.min(arenaWidth - half, Math.max(half, cell.offsetLeft)) + 'px'
      const clearance = cell.offsetHeight * (u.promotionId ? 1.1 : 0.75)
      el.style.top = Math.max(2, cell.offsetTop - clearance - el.offsetHeight) + 'px'
      if (ui.fastFuse) el.style.top = '80%'
      const hint = root.querySelector<HTMLElement>('.hint')
      if (hint && hint.offsetTop + hint.offsetHeight > el.offsetTop) hint.hidden = true
      setTimeout(() => {
        el.remove()
        if (hint) hint.hidden = false
      }, 1600)
    }
  }
  if (a.type === 'VISIT_SHRINE') {
    const event = events[0]
    const gold = Number(event.gold)
    sound('coin')
    if (gold || event.item)
      flash(
        (event.item ? t('item.' + event.item) + ' · ' : '') +
          (gold > 0 ? '+' : '') +
          t('currency', { n: gold }),
      )
  }
}
function payout(spin = false) {
  const batch = batches.shift()
  if (!batch) return
  const { summons, goldGained } = batch
  // Render replaces the wallet and tiles. Only animate this roll on its own board.
  const lines = ui.lines, board = s
  requestAnimationFrame(() => {
    if (ui.home || s !== board || (ui.lines !== lines && ui.lines.length)) return
    if (goldGained > 0) flyCoins(goldGained, lines)
    if (summons.length && !prefs.reducedMotion) flySummons(summons)
  })
  ui.revealed = ui.bonusPause ? ui.revealed + summons.length : Infinity
  ui.miss = spin && !ui.lines.length
  if (ui.miss) {
    payoutTime = 1500
    sound('coin')
    return
  }
  if (!ui.lines.length) return
  const first = summons[0]
  ui.callout = first
    ? t('deployed', { unit: t('unit.' + s.army[first.index].unitId) }) +
      (summons.length > 1 ? ' +' + (summons.length - 1) : '')
    : ''

  payoutTime = 1550
  react(ui.lines.length >= 3 ? 'hot' : 'bravo')
  sound(ui.lines.length >= 3 ? 'jackpot' : 'line')
}
function flySummons(summons: Summon[]) {
  const tiles = root.querySelectorAll('.column .tile')
  if (tiles.length !== 9) return
  summons.forEach(({ index, line }, i) => {
    const u = s.army[index]
    if (!u) return
    const to = root
      .querySelector('[data-act="cell:' + (u.row * 3 + u.col) + '"]')
      ?.getBoundingClientRect()
    if (!to) return
    const cell = paylines[line][1]
    const from = tiles[(cell % 3) * 3 + Math.floor(cell / 3)].getBoundingClientRect()
    const image = texture(u.unitId).cloneNode() as HTMLImageElement
    image.className = 'summon'
    root.append(image)
    const animation = image.animate(
      Array.from({ length: 21 }, (_, j) => {
        const p = j / 20,
          arch = 4 * p * (1 - p)
        const x =
          (from.x + from.width / 2) * (1 - p) +
          (to.x + to.width / 2) * p +
          arch * (i % 2 ? 38 : -38)
        const y = (from.y + from.height / 2) * (1 - p) + (to.y + to.height / 2) * p - arch * Math.min(88, from.top - 8, to.top - 8)
        return {
          transform: `translate(${x}px,${y}px) scale(${0.8 + 0.5 * arch})`,
          opacity: Math.min(1, (1 - p) * 8),
        }
      }),
      { duration: 530, delay: i * 50, fill: 'both', easing: 'ease-out' },
    )
    animation.onfinish = () => image.remove()
  })
}
function flyCoins(goldGained: number, lines: number[]) {
  const wallet = root.querySelector('.wallet')
  if (!wallet) return
  const target = wallet.getBoundingClientRect()
  const pop = document.createElement('strong')
  pop.className = 'goldPop'
  pop.textContent = '+' + t('currency', { n: goldGained })
  pop.style.left = target.left + target.width / 2 + 'px'
  pop.style.top = target.bottom + 'px'
  root.append(pop)
  setTimeout(() => pop.remove(), 1350)
  if (prefs.reducedMotion || prefs.reducedFlash) return
  const tiles = root.querySelectorAll('.column .tile')
  if (tiles.length !== 9) return
  const cells = lines.length ? [...new Set(lines.flatMap((id) => paylines[id]))] : [4]
  const x = target.left + target.width / 2,
    y = target.top + target.height / 2
  root.querySelectorAll('.flyingCoin').forEach((el) => el.remove())
  for (let i = 0; i < Math.min(goldGained, 18); i++) {
    const cell = cells[i % cells.length]
    const from = tiles[(cell % 3) * 3 + Math.floor(cell / 3)].getBoundingClientRect()
    const img = texture('coin').cloneNode() as HTMLImageElement
    img.className = 'flyingCoin'
    root.append(img)
    const startX = from.left + from.width / 2,
      startY = from.top + from.height / 2
    const frames = Array.from({ length: 25 }, (_, j) => {
      const p = j / 24,
        arch = 4 * p * (1 - p)
      const left = startX + (x - startX) * p + arch * ((i % 5) - 2) * 18
      const top = startY + (y - startY) * p - arch * Math.min(85, y * 0.9 + (startY - y) * 0.34)
      return {
        transform: `translate(${left}px,${top}px) rotateY(${p * 720}deg) scale(${1 - 0.47 * p})`,
        opacity: Math.min(1, 8 * (1 - p)),
      }
    })
    const flight = img.animate(frames, {
      duration: 680,
      delay: i * 24,
      easing: 'ease-in-out',
      fill: 'both',
    })
    flight.onfinish = () => img.remove()
  }
}
function launch(daily = false, confirmed = false) {
  if (!confirmed && s.meta.runs && !['cleared', 'defeat'].includes(s.phase)) {
    ui.panel = 'replace'
    ui.pendingDaily = daily
    render()
    return
  }
  ui.home = false
  ui.tile = ui.col = 0
  ui.react = ''
  run({
    type: 'START_RUN',
    seed: crypto.getRandomValues(new Uint32Array(1))[0],
    blueprint: ui.bp,
    ascension: ui.asc,
    daily: daily ? new Date().toISOString().slice(0, 10) : undefined,
  })
}
function close() {
  if (ui.inspect) {
    ui.inspect = ''
    render()
    return
  }
  if (ui.panel === 'practiceWin') {
    action('home')
    return
  }
  if (ui.panel) {
    ui.panel = ''
    render()
    return
  }
  if (s.phase === 'shop') run({ type: 'CLOSE_SHOP' })
}
function allyAt(i: number) {
  return s.army.findIndex((u) => u.col === i % 3 && u.row === Math.floor(i / 3))
}
function place(i: number) {
  const col = i % 3,
    row = Math.floor(i / 3),
    target = allyAt(i)
  if (ui.bench >= 0)
    return run(
      target >= 0
        ? { type: 'ABSORB_UNIT', index: ui.bench, target }
        : { type: 'PLACE_UNIT', index: ui.bench, col, row },
    )
  if (ui.fastFuse) {
    if (target < 0 || target >= ui.revealed) return reject()
    if (ui.move < 0 && s.army[target].locked) {
      if (!prefs.reducedMotion)
        root.querySelector(`[data-act="cell:${i}"]`)?.animate(
          { transform: ['none', 'translateX(-4px)', 'translateX(4px)', 'none'] }, 180,
        )
      return reject()
    }
    if (ui.move < 0 || target === ui.move) {
      ui.move = target === ui.move ? -1 : target
      return render()
    }
  }
  if (ui.move >= 0 && target !== ui.move) {
    if (target < 0) return run({ type: 'MOVE_UNIT', index: ui.move, col, row })
    if (canFuse(target)) return run({ type: 'FUSE_ALLY', index: ui.move, target })
    resetSelection()
    render()
    return reject()
  }
  resetSelection()
  if (target >= 0) ui.inspect = 'unit:' + target
  render()
}
let waiting=false, adsVisible=false
const blocked = () => __PLAYGAMA__ && (background || waiting || pg!.busy)
function action(cmd: string) {
  const [k, id, dir] = cmd.split(':'),
    i = +id
  if (ui.spinning || waiting || blocked()) return
  if (pg && isResult() && (k === 'again' || k === 'home')) {
    waiting = true
    void pg.interstitial('run_end').finally(() => {
      waiting = false
      if (k === 'again') launch()
      else { ui.home = true; resetSelection(); render() }
    })
    return
  }
  if (__PLAYGAMA__ || import.meta.env.VITE_CHANNEL === 'taptap_h5') {
    if(k==='benefits'){
      ui.panel=k
      return render()
    }
    if(['supply','gold','refill','bonus','revive'].includes(k) ||
        (!__PLAYGAMA__ && ['shortcut','confirmGuide','friends'].includes(k))){
      waiting=true
      const balance=s.meta.shards
      void claim(k,!ui.home).then(result=>{
        if(!__PLAYGAMA__ && result==='guide') ui.panel='guide'
        if(!__PLAYGAMA__ && k==='confirmGuide') ui.panel='benefits'
        if(k==='revive' && result) {pg?.level('started',s.wave);resetSelection();arena.load();ui.lines=[]}
        render()
        if(!result) flash(t(storageError?'save':'gift.failed'))
        else if(s.meta.shards>balance) flash('◆ +'+(s.meta.shards-balance))
      }).catch(reject).finally(()=>{waiting=false})
      return
    }
  }else{
    if(k==='treasury'){
      ui.panel=k
      return render()
    }
    if(k==='purchase'||k==='restore') return requestPurchase(k,id,flash)
  }
  if(k==='theme'){
    if(!dispatch({type:'SET_THEME',theme:id as Theme})) return reject()
    return render()
  }
  if (!__PLAYGAMA__) switch (k) {
    case 'privacy':
      return platformBridge.openExternalUrl('https://256btc.com/privacy/?lang=' + lang)
    case 'feedback':
      return platformBridge.openExternalUrl('https://256btc.com/support/')
    case 'rate':
      return platformBridge.rate()
    case 'share':
      void platformBridge
        .shareCard(
          document
            .querySelector<HTMLCanvasElement>('main #poster, dialog[open] #poster')!
            .toDataURL('image/png'),
        )
        .catch(reject)
      return
  }
  switch (k) {
    case 'close':
    case 'resume':
      return close()
    case 'play':
      return launch()
    case 'daily':
      return launch(true)
    case 'again':
      return launch()
    case 'confirm':
      return launch(ui.pendingDaily, true)
    case 'continue':
      ui.home = false
      ui.panel = ''
      if (s.phase !== 'decree') pg?.level('started',s.wave)
      ui.nudge = s.tutorial === 'nudge'
      if (s.phase === 'combat') {
        ui.react = ''
        arena.load(lockedReplay(s))
      }
      break
    case 'home':
      if (s.practice) dispatch({ type: 'EXIT_PRACTICE' })
      ui.home = true
      ui.lines = []
      ui.miss = false
      ui.panel = ''
      ui.react = ''
      resetSelection()
      arena.load()
      break
    case 'practice': {
      // A locked main battle cannot accept any command but resolve, so practice
      // always starts in a detached state and points back to the untouched save.
      ui.home = false
      ui.panel = ''
      resetSelection()
      startPractice()
      break
    }
    case 'pause':
      if (pg) pg.flush()
      ui.panel = k
      break
    case 'tree':
    case 'card':
    case 'codex':
    case 'help':
    case 'settings':
    case 'modes':
    case 'gear':
      ui.panel = k
      break
    case 'bp':
      ui.bp = i
      break
    case 'claim':
      return run({ type: 'CLAIM_DAILY_CHECKIN', timestamp: Date.now() })
    case 'node':
      return run({ type: 'BUY_META_NODE', id })
    case 'tab':
      ui.tab = i
      break
    case 'syn':
    case 'manual':
    case 'enemy':
      ui.inspect = cmd
      break
    case 'inspect':
      ui.inspect = id
      break
    case 'speed':
      ui.speed = (ui.speed % 3) + 1
      break
    case 'toggle':
      ui.nudge = !ui.nudge
      break
    case 'shrine':
      return run({ type: 'VISIT_SHRINE', choice: i })
    case 'lock':
      return run({ type: 'TOGGLE_LOCK_UNIT', index: i })
    case 'feed':
      return run({ type: 'FUSE_ALLY', index: i, target: Number(dir) })
    case 'drawer':
      ui.collapsed = !ui.collapsed
      break
    case 'lever':
    case 'spin':
      return run({ type: 'SPIN' })
    case 'battle':
      return run({ type: 'START_BATTLE' })
    case 'nudge':
      return run({ type: 'NUDGE', col: i, direction: +dir === 1 ? 1 : -1 })
    case 'fastFuse':
      resetSelection(!ui.fastFuse)
      break
    case 'feedAll':
      return run({ type: 'ABSORB_ALL_BENCH', target: i })
    case 'bench':
      ui.fastFuse = false
      if (s.phase === 'combat') {
        ui.inspect = 'recruit:' + i
        break
      }
      if (ui.bench === i) {
        ui.inspect = 'recruit:' + i
        ui.bench = -1
      } else {
        ui.bench = i
        ui.move = -1
      }
      break
    case 'move':
      ui.bench = -1
      ui.move = i
      ui.inspect = ''
      break
    case 'cell':
      return place(i)
    case 'undo':
      return run({ type: 'UNDO' })
    case 'shop':
      ui.showCores = false
      ui.col = ui.tile = 0
      return run({ type: 'OPEN_SHOP' })
    case 'next':
      return run({ type: 'CLOSE_SHOP' })
    case 'col':
      ui.col = i
      ui.tile = 0
      break
    case 'tile':
      ui.tile = i
      break
    case 'forge':
      return run({
        type: 'FORGE_REEL_TILE',
        pricing: 'sunforge',
        col: ui.col,
        index: ui.tile,
        symbol: ui.target,
      })
    case 'buy':
      if (bases.includes(id as Base)) return run({type:'BUY_MANUAL',id:id as Base})
      return run({ type: s.offers.includes(id) && id in cores ? 'BUY_CORE' : 'BUY_RELIC', id })
    case 'more':
      ui.showCores = !ui.showCores
      break
    case 'reroll':
      return run({ type: 'REROLL_SHOP', pricing: 'sunforge' })
    case 'promote':
      return run({ type: 'CHOOSE_PROMOTION', index: promotion(), promotionId: id as Promotion })
    case 'decree':
      return run({ type: 'CHOOSE_DECREE', id })
    case 'endless':
      return run({ type: 'ENTER_ENDLESS' })
  }
  render()
}

function preview(target: number) {
  const el = root.querySelector<HTMLElement>('.gain:not(.burstStats)')
  if (!el || el.dataset.target === String(target)) return
  el.dataset.target = String(target)
  const ally = ui.move >= 0
  const index = ally ? ui.move : ui.bench
  const food = ally ? s.army[index] : s.bench[index]
  if (!food) return
  el.textContent = canFuse(target)
    ? fusionPreview(index, target, ally)
    : t('unit.' + food.unitId) + ' · ' + unitStats(food)
  el.hidden = false
}

const ghost = document.createElement('div')
ghost.id = 'drag'
ghost.hidden = true
document.body.append(ghost)
type Gesture = {
  x: number
  y: number
  pointer: number
  kind: 'column' | 'bench' | 'ally'
  index: number
  dragging: boolean
}
let gesture: Gesture | undefined
let ignore = 0
const actIndex = (el: HTMLElement) => Number(el.dataset.act!.split(':')[1])

document.addEventListener('pointerdown', (e) => {
  if (blocked() || !e.isPrimary || e.button !== 0) return
  ignore = 0
  const el = e.target as Element
  if (el.closest('button:disabled')) sound('reject')
  if (dialog.open || ui.home || s.phase !== 'prepare' || ui.spinning) return
  const col = el.closest<HTMLElement>('[data-col]')
  const bench = el.closest<HTMLElement>('[data-act^="bench:"]')
  const cell = el.closest<HTMLElement>('.cell[data-act^="cell:"]')
  const index = col ? Number(col.dataset.col) : bench ? actIndex(bench) : cell ? allyAt(actIndex(cell)) : -1
  if (index < 0 || (cell && index >= ui.revealed)) return
  gesture = {
    x: e.clientX, y: e.clientY, pointer: e.pointerId,
    kind: col ? 'column' : bench ? 'bench' : 'ally', index, dragging: false,
  }
})
function cellAt(e: PointerEvent) {
  return document
    .elementFromPoint(e.clientX, e.clientY)
    ?.closest<HTMLElement>('.cell[data-act^="cell:"]')
}
function hover(cell?: HTMLElement | null) {
  const previous = root.querySelector('.cell.hover')
  if (previous !== cell) previous?.classList.remove('hover')
  const target = cell ? allyAt(actIndex(cell)) : -1
  if (ui.fastFuse && ui.move >= 0 && !canFuse(target)) return
  if (target < 0 || canFuse(target)) cell?.classList.add('hover')
  preview(target)
}
document.addEventListener('pointermove', (e) => {
  if (blocked()) return
  const g = gesture
  if (!g) {
    if (e.pointerType === 'mouse' && !e.buttons && !dialog.open && (ui.bench >= 0 || ui.move >= 0))
      hover(cellAt(e))
    return
  }
  if (g.pointer !== e.pointerId || g.kind === 'column' || dialog.open) return
  if (!g.dragging) {
    if (Math.hypot(e.clientX - g.x, e.clientY - g.y) <= 9) return
    // Capture on the persistent root before replacing the original touch target.
    root.setPointerCapture(e.pointerId)
    ui.fastFuse = false
    g.dragging = true
    ui.bench = g.kind === 'bench' ? g.index : -1
    ui.move = g.kind === 'ally' ? g.index : -1
    const unit = g.kind === 'bench' ? s.bench[g.index] : s.army[g.index]
    ghost.innerHTML = sprite(unit.promotionId ?? unit.unitId)
    ghost.hidden = false
    render()
  }
  ghost.style.transform = `translate(${e.clientX - 30}px,${e.clientY - 70}px)`
  hover(cellAt(e))
})
function cancelGesture() {
  if (gesture?.dragging) {
    resetSelection()
    ghost.hidden = true
    render()
  }
  gesture = undefined
}
document.addEventListener('pointercancel', (e) => {
  if (gesture?.pointer === e.pointerId) cancelGesture()
})
window.addEventListener('blur', cancelGesture)
document.addEventListener('pointerup', (e) => {
  if (blocked()) return
  const g = gesture
  if (!g || g.pointer !== e.pointerId) return
  if (dialog.open) return cancelGesture()
  gesture = undefined
  const dy = e.clientY - g.y
  if (g.kind === 'column' && Math.abs(dy) > 27) {
    ignore = performance.now() + 240
    action(dy > 0 && !ui.nudge ? 'spin' : 'nudge:' + g.index + ':' + (dy > 0 ? 1 : -1))
  } else if (g.dragging) {
    ghost.hidden = true
    ignore = performance.now() + 180
    const cell = cellAt(e)
    if (cell && !cell.classList.contains('picked')) place(actIndex(cell))
    else {
      resetSelection()
      render()
    }
  }
})
document.addEventListener('click', (e) => {
  const el = (e.target as Element).closest<HTMLButtonElement>('button')
  if (blocked() || !el || el.disabled || performance.now() < ignore) return
  if (__PLAYGAMA__ && !el.dataset.act) return
  sound('tap')
  if (!__PLAYGAMA__) platformBridge.haptic()
  action(el.dataset.act!)
})
dialog.addEventListener('cancel', (e) => {
  e.preventDefault()
  if (!blocked()) close()
})
if (!__PLAYGAMA__) dialog.addEventListener('input', (e) => {
  const el = e.target as HTMLInputElement,
    k = el.dataset.pref
  if (k) {
    Object.assign(prefs, { [k]: el.type === 'checkbox' ? el.checked : Number(el.value) })
    mix()
    try {
      localStorage.setItem('rl.preferences', JSON.stringify(prefs))
    } catch {
      flash(t('save'))
    }
    if (el.type === 'checkbox') {
      sound('tap')
      render()
    }
  }
})
dialog.addEventListener('change', (e) => {
  const el = e.target as HTMLSelectElement
  if (el.id === 'language') {
    language(el.value)
    toast.hidden = true
    render()
  }
  if (el.id === 'asc') ui.asc = +el.value
  if (el.id === 'target') {
    ui.target = el.value as Base | 'wild_gear'
    render()
  }
})
document.addEventListener('keydown', (e) => {
  if (__PLAYGAMA__) {
    if (e.key.startsWith('Arrow') && !(e.target instanceof HTMLSelectElement)) e.preventDefault()
    if (blocked()) return
  }
  if (dialog.open || e.repeat) return
  if (e.code === 'KeyF') {
    if (document.fullscreenElement) void document.exitFullscreen()
    else void document.documentElement.requestFullscreen?.()
    return
  }
  if (ui.home || isResult()) return
  const k = (
    { Space: 'spin', Enter: 'battle', KeyZ: 'undo', KeyS: 'shop', Escape: 'pause' } as Record<
      string,
      string
    >
  )[e.code]
  if (k) {
    e.preventDefault()
    root.querySelector<HTMLButtonElement>('[data-act="' + k + '"]')?.click()
  }
})
if (!__PLAYGAMA__) document.addEventListener('change', (e) => {
  const el = e.target as HTMLInputElement
  if (el.id === 'hideSeed') {
    ui.hideSeed = el.checked
    render()
  }
})
let background = false
window.addEventListener('reellegion-phase', (e) => {
  background = (e as CustomEvent).detail !== 'active'
})
function update(dt: number) {
  if (background) return
  if (pg && !blocked() && !ui.spinning && adsVisible !== pg.canReward()) render()
  if (document.hidden || ui.panel === 'pause') return
  if (!ui.home && s.phase === 'combat' && dialog.open) return
  if (arena.step(dt, ui.speed)) {
    run({ type: 'RESOLVE_BATTLE' })
    return
  }
  if (ui.home || isResult()) return
  if (ui.spinning) {
    spinTime += prefs.reducedMotion ? dt * 6 : dt
    if (ui.bonusPause && ui.bonusLines) {
      if (spinTime < 620) return
      ui.lines = ui.bonusLines
      ui.firstRoll = null
      ui.bonusLines = null
      ui.bonusPause = false
      stops = 0
      spinTime = 0
      ui.anticipate = tease()
      sound('lever')
      render()
      return
    }
    rollDrums(spinTime)
    if (
      stops < 3 &&
      !prefs.reducedMotion &&
      Math.floor(spinTime / 86) !== Math.floor((spinTime - dt) / 86)
    )
      sound('tick')
    if (stops < 3 && spinTime >= [420, 635, ui.anticipate ? 1110 : 850][stops]) {
      stops++
      sound('stop', stops - 1)
      if (stops === 2 && ui.anticipate) sound('rise')
    }
    if (stops === 3 && spinTime > (ui.anticipate ? 1360 : 1100)) {
      ui.bonusPause = !!ui.bonusLines
      ui.spinning = ui.bonusPause
      ui.nudge = s.tutorial === 'nudge'
      ui.anticipate = false
      spinTime = 0
      payout(true)
      render()
    }
  } else if (payoutTime > 0 && (payoutTime -= dt) <= 0) {
    ui.lines = []
    ui.miss = false
    root.querySelectorAll('.beams,.banner,.burst,.winFrame').forEach((el) => el.remove())
  }
  if (reactTime > 0 && (reactTime -= dt) <= 0) {
    ui.react = ''
    root.querySelector('.owl small')?.remove()
  }
}
let last = performance.now()
function loop(now: number) {
  requestAnimationFrame(loop)
  const dt = Math.max(0, Math.min(85, now - last))
  last = now
  try {
    update(dt)
    if (!background && !document.hidden && !isResult() && ui.panel !== 'pause') draw()
  } catch (error) {
    if (__PLAYGAMA__) throw error
    console.error(error)
  }
}
if (!__PLAYGAMA__) Object.assign(window, {
  render_game_to_text: () =>
    JSON.stringify({
      mode: ui.home ? 'home' : s.phase,
      dialog: ui.inspect || ui.panel,
      wave: s.wave,
      hearts: s.hearts,
      gold: s.gold,
      shards:s.meta.shards, theme:s.meta.activeTheme,
      tutorial: s.tutorial,
      army: s.army,
      bench: s.bench,
      fastFuse: ui.fastFuse,
      grid: ui.firstRoll ?? windowAt(s),
      pity: s.pity,
      castProgress: s.castProgress,
      magnetStacks: s.magnetStacks,
      manuals: s.manuals,
      nudges: s.nudges,
      spinning: ui.spinning,
      tick: arena.tick,
      hp: arena.hp,
      particles: arena.particles.length,
      coordinates: 'column,row from upper left, x right, y down',
    }),
  advanceTime: (ms: number) => {
    for (let n = 0; n < ms; n += 1000 / 60) update(Math.min(1000 / 60, ms - n))
    draw()
    last = performance.now()
  },
})
async function boot() {
  if (__PLAYGAMA__) {
    document.documentElement.classList.add('pg')
    const animations = new Set<Animation>()
    pg!.onMute = setPlatformMute
    pg!.onPause = paused => {
      window.dispatchEvent(new CustomEvent('reellegion-phase', {detail: paused ? 'paused' : 'active'}))
      if (paused) {
        cancelGesture()
        for (const animation of [root, dialog].flatMap(el => el.getAnimations({ subtree: true }))) {
          if (animation.playState === 'running') { animations.add(animation); animation.pause() }
        }
      } else {
        for (const animation of animations) if (animation.playState === 'paused') animation.play()
        animations.clear()
        last = performance.now()
      }
      root.inert = dialog.inert = paused
      document.documentElement.classList.toggle('frozen', paused)
    }
    pg!.onWriteError = () => flash(t('save'))
    bindSettings(dialog, pg!.onWriteError)
    await pg!.init()
    loadPlatformLanguage()
    loadAudioPrefs()
    mix()
  } else await initPlatform()
  restore()
  if(!__PLAYGAMA__ && import.meta.env.VITE_CHANNEL!=='taptap_h5')
    listenForPurchases(()=>{if(ui.home || !ui.spinning && s.phase!=='combat') render()},flash)
  // Keep the home screen usable on slow storage, but never signal ready with vector art.
  const preview = __PLAYGAMA__ ? undefined : setTimeout(render, 250)
  try {
    await preloadSprites()
  } finally {
    clearTimeout(preview)
  }
  render()
  requestAnimationFrame(loop)
  if (__PLAYGAMA__) requestAnimationFrame(() => requestAnimationFrame(() => pg!.ready()))
  else requestAnimationFrame(() => platformBridge.notifyReady())
}
void boot().catch((error) => {
  if (__PLAYGAMA__) throw error
  console.error(error)
  render()
  requestAnimationFrame(loop)
})
