import { compact } from './compact'
import {
  achievements,
  applyAction,
  traitIds,
  traitLimit,
  type GameEvent,
  traitRates,
  recipientIndex,
  shrineAt,
  shrineOptions,
  armySnapshot,
  type Run,
  attributes,
  bases, manualPrice, xpForLevel,
  blueprints,
  branches,
  computeNudgePreviews,
  cores,
  corePrice,
  decrees,
  metaTree,
  paylines,
  relicPrice,
  relics,
  spinCost,
  units,
  windowAt,
  waveArmy,
  enemyStats,
  forgeCost,
  type Base,
  type Placement,
} from '../core'
import { effects } from '../core/data/effects'
import { rerollCost } from '../core'
import { grid, bossKey } from '../engine/battleCanvas'
import { sprite as art } from '../engine/sprites'
import { prefs } from '../engine/audio'
import { t, lang, names } from '../i18n'
import { treasury } from './treasury'
import { benefits, guide, placement } from './benefits'
import { is233, runtime233 } from '../platform/bridge'
const h5=is233 || import.meta.env.VITE_CHANNEL==='taptap_h5'
const escapeText=(text:string)=>text.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;')
const social=()=>b('rank','🏆 排行榜')+b('share','📤 分享战绩')
function identity(){
  const host=runtime233(),profile=host?.profile()
  const portrait=profile?.avatar?'<img referrerpolicy="no-referrer" alt="" src="'+escapeText(profile.avatar)+'">':art('shield')
  return b('identity',portrait+'<span>'+escapeText(profile?.name||'军团长')+'</span>','identity')
}
function community(){
  const host=runtime233()
  return '<div class="community">'+social()+
    (host?.canOpenCreatorInfo()?b('creator','创作者'):'')+
    (host?.hasActivity()?b('activity','🎁 发行人活动'):'')+'</div>'
}
export const info233={title:'',text:''}
function preferences233(){
  return Object.entries(prefs).map(([id,value])=>typeof value==='boolean'?
    b('pref:'+id,t(id)+' · '+(value?'开':'关'),'wide '+(value?'on':'')):
    '<label>'+t(id)+'<select data-volume="'+id+'">'+
    Array.from(new Set([0,.2,.4,.6,.8,1,value])).sort((a,b)=>a-b).map(n=>
    '<option value="'+n+'" '+(value===n?'selected':'')+'>'+Math.round(n*100)+'%</option>').join('')+'</select></label>').join('')
}

import { state as s, summary } from './session'
export const ui = {
  home: true,
  hideSeed: false,
  panel: '',
  inspect: '',
  bench: -1,
  fastFuse: false,
  move: -1,
  collapsed: false,
  nudge: false,
  speed: 1,
  bonusPause: false,
  bonusLines: null as number[] | null,
  firstRoll: null as ReturnType<typeof windowAt> | null,
  lines: [] as number[],
  spinning: false,
  revealed: Infinity,
  miss: false,
  callout: '',
  anticipate: false,
  showCores: false,
  col: 0,
  tile: 0,
  target: 'wild_gear' as Base | 'wild_gear',
  bp: 0,
  asc: 0,
  tab: 0,
  react: '',
  pendingDaily: false,
}
import { button } from './button'
export {button}
const b = button,
  price = (n: number) => t('currency', { n }),
  seq = (n: number, fn: (i: number) => string) =>
    Array.from({ length: n }, (_, i) => fn(i)).join('')
const active = () => s.meta.runs > 0 && !['cleared', 'defeat'].includes(s.phase)
const canClaim = () =>
  !s.meta.receipts['daily/' + Math.floor(Date.now() / 86400000)] &&
  Date.now() > s.meta.lastTimestamp
export const unlocked = (i: number) =>
  !i || !!s.meta.allBlueprints ||
  metaTree.some(([id, , p]) => 'blueprint' in p && p.blueprint === i && s.meta.nodes.includes(id))
export const promotion = () => s.army.findIndex((u) => u.level >= 3 && !u.promotionId)
const owl = (mood = '') =>
  `<aside class="owl ${mood}">${mood ? '<small>' + t(mood) + '</small>' : ''}${art('owl')}</aside>`
const tile = (id: string) =>
  `<i class="tile ${id.startsWith('gold_') ? 'gild' : ''}">${art(id)}</i>`
const mini = () =>
  `<div class="mini">${[...bases.slice(0, 3), 'coin', 'coin', 'coin', ...bases.slice(3, 6)].map(tile).join('')}</div>`
const entry=()=>h5?b('benefits','🎁 '+t('gift.open'),'feature'):b('treasury','♛ '+t('iap.title'),'feature')
export function home() {
  return `<div class="home"><div class="corners">${is233?identity():''}${b('help', '?', 'round', false, t('help'))}${entry()}${b('settings', art('gear'), 'round', false, t('settings'))}</div>
 <div class="emblem"><h1>${t('title')}</h1><strong>✦　${t('sub')}　✦</strong></div>
 <div class="hero">${h5 ? '<img src="./assets/taptap-icon-512.png" alt="">' : '<img src="./assets/icon-1024.png" alt="">' + mini()}${owl()}</div>
 <div class="start">${b('play', '▶　' + t('play'), 'gold play')}${active() ? b('continue', t('continue') + ' · ' + t('wave', { n: s.wave }), 'continue') : ''}</div>
 ${is233?community():''}<nav>${['tree', 'codex', 'modes'].map((id, i) => b(id, art(['hammer', 'book', 'clock'][i]) + t(id), i === 0 && canClaim() ? 'dot' : '')).join('')}</nav></div>`
}
export const items: Record<string, Record<string, number>> = { ...relics, ...cores, ...decrees }
function picture(id: string) {
  if (id in units || id === 'crown') return art(id)
  if (id in decrees) return art('book')
  if (id in cores) return art('wild_gear')
  const stat = Object.keys(items[id])[0]
  const group = Object.entries({
    shard: ['ruby', 'comet', 'wild', 'critDamage', 'crit', 'star', 'diagonal'],
    coin: ['interest', 'interestCap', 'discount', 'coin', 'jackpot', 'bounty'],
    shield: ['thorn', 'armor', 'reflect', 'shield'],
    heart: ['fang', 'magnet', 'bell', 'heal', 'drain', 'regen', 'hp', 'absorb'],

    hammer: ['shatter', 'forgeDiscount', 'reroll'],
    clock: ['move', 'speed', 'maxNudge'],
  }).find(([, values]) => values.includes(stat))
  return art(group?.[0] ?? 'sword')
}
function description(id: string) {
  // Triggered effects have a full localized rule keyed by their item ID.
  return id in items[id] ? t('stat.' + id) : stat(items[id])
}
function stat(values: Record<string, number>) {
  return Object.entries(values)
    .map(([k, v]) =>
      k === 'blueprint'
        ? t('bp' + v)
        : k === 'secondFree'
          ? t('free')
          : t('stat.' + k) +
            ' ' +
            (v >= 0 ? '+' : '') +
            ((!Number.isInteger(v) && k !== 'range') ||
            ['diagonal', 'vertical', 'horizontal'].includes(k)
              ? Math.round(v * 1000) / 10 + '%'
              : v),
    )
    .join(' · ')
}
export function deployedStats(u: Placement, run: Run) {
  const base = attributes(u, run.manuals[u.unitId])
  const mods = effects(armySnapshot(run))
  return {
    hp: Math.max(1, Math.round(base.hp * (1 + (mods.hp || 0)))),
    atk: Math.max(1, Math.round(base.atk * (1 + (mods.atk || 0)))),
    range: base.range + (mods.range || 0),
  }
}
export function unitStats(u: Placement) {
  const a = deployedStats(u, s)
  return `${t('hp')} ${compact(a.hp)} · ${t('atk')} ${compact(a.atk)} · ${t('range')} ${a.range}`
}
export const factions = ['ironwall', 'ember', 'zephyr', 'mythril'] as const
export const counts = () =>
  factions.map((f) => s.army.filter((u) => attributes(u).factions.includes(f)).length)
const synIcons = ['shield', 'heart', 'sword', 'shard']
function hud() {
  const extras = h5 && s.phase==='prepare' && !s.practice ? placement('gold')+placement('refill') : ''
  return `<header class="${is233 && extras?'withVideo':''}"><strong>${art('heart')}${s.hearts}</strong><div class="progress">${t('wave', { n: s.wave })}${s.wave <= 20 ? ' / 20' : ' ∞'}<div>${seq(20, (i) => `<i class="${s.wave > i ? 'lit' : ''}">${(i + 1) % 5 === 0 ? art('crown') : ''}</i>`)}</div></div><strong class="wallet">${art('coin')}${price(s.gold)}</strong>${h5 && s.phase==='prepare' && !s.practice ? extras+b('benefits','🎁','',false,t('gift.hub')):''}${b('speed', ui.speed + '×', '', false, t('speed'))}${b('pause', 'Ⅱ', '', false, t('pause'))}</header>`
}
function power({ atk, hp }: { atk: number; hp: number }) {
  return `<span>⚔${compact(atk)} ♥${compact(hp)}</span>`
}
function badge(i: number) {
  const u = s.army[i]
  if (!u || i >= ui.revealed) return ''
  const { hp, atk } = deployedStats(u, s)
  const total = u.level >= 3 ? 2 : 3
  const pips = u.level >= 3 ? Math.floor(2 * (u.xp - xpForLevel(u.level)) / (xpForLevel(u.level+1) - xpForLevel(u.level))) : u.xp
  const tier = u.level >= 10 ? 'legend' : u.level >= 6 ? 'heroic' : ''
  const count = Object.keys(u.traits ?? {}).length
  const mark = (u.level >= 10 ? '♛' : u.level >= 6 ? '◆' : '') + (u.locked ? '🔒' : '') + (count ? '✦' + count : '')
  return `<span class="badge ${tier}" title="${unitStats(u)}">${mark ? `<strong>${mark}</strong>` : ''}<b>${t('badgeLevel', { n: u.level })} ${'★'.repeat(u.starTier)} <i>${'●'.repeat(pips) + '○'.repeat(total - pips)}</i></b>${power({atk,hp})}</span>`
}
export function canFastFuse() {
  return !ui.spinning && (
    s.bench.length > 0 || (s.army.length >= 2 && s.army.some((u, i) => i < ui.revealed && !u.locked))
  )
}
const pickingDonor = () => ui.fastFuse && s.bench.length === 0 && ui.move < 0
export const showDropTargets = () => ui.bench >= 0 || (!ui.fastFuse && ui.move >= 0)
export function canFuse(target: number) {
  return target >= 0 && target < ui.revealed && (
    ui.bench >= 0 || (ui.move >= 0 && target !== ui.move && !s.army[ui.move]?.locked)
  )
}
function targets(enemy: ReturnType<typeof waveArmy>) {
  const stats = enemyStats(enemy)
  return [false, true]
    .map((right) =>
      seq(9, (j) => {
        const col = j % 3,
          row = Math.floor(j / 3),
          p = grid(col, row, right),
          i = (right ? enemy.units : s.army).findIndex((u) => u.col === col && u.row === row)
        const position = `left:${p.x * 100}%;top:${p.y * 100}%`
        if (right && i < 0) return `<span class="cell vacant" style="${position}" aria-hidden="true"></span>`
        const u = (right ? enemy.units : s.army)[i]
        const picked = !right && i >= 0 && ui.move === i
        const fuse = !right && canFuse(i)
        const donor = !right && pickingDonor() && i >= 0 && i < ui.revealed && !s.army[i].locked
        const drop = !right && i < 0 && showDropTargets()
        const cls = picked ? 'picked' : fuse ? 'fuseTarget' : donor ? 'donorTarget' : drop ? 'dropTarget' : ''
        const name = u ? t('unit.' + (u.promotionId ?? u.unitId)) : t('cell')
        const label = fuse ? t('fuse') + ' · ' + name : name
        const statsLabel = right
          ? `<span class="enemyStats">${t('badgeLevel', { n: u.level })}${power(stats[i])}</span>`
          : badge(i)
        return `<button style="${position}" class="cell ${cls}" data-act="${right ? 'enemy:' + i : 'cell:' + j}" aria-label="${label}">${statsLabel}${fuse ? '<span class="fuseBadge">↑ ' + t('fuse') + '</span>' : ''}</button>`
      }),
    )
    .join('')
}
function bench() {
  const list = seq(Math.max(5, s.bench.length), (i) => {
    const u = s.bench[i]
    return u
      ? b(
          'bench:' + i,
          art(u.promotionId ?? u.unitId) +
            (u.starTier ? '<small>' + '★'.repeat(u.starTier) + '</small>' : ''),
          'slot ' +
            (ui.bench === i
              ? 'picked'
              : i === 0 && s.tutorial === 'absorb' && ui.bench < 0
                ? 'guide'
                : ''),
          false,
          t('unit.' + u.unitId),
        )
      : '<i class="slot">+</i>'
  })
  const battle = ui.collapsed && s.phase === 'prepare'
    ? b('battle', t('battle') + ' ▶', 'mint quickBattle', ui.spinning)
    : ''
  const fast = s.phase === 'prepare'
    ? `<button class="fastFuse" data-act="fastFuse" aria-pressed="${ui.fastFuse}" aria-label="${t('fastFuse')}" ${canFastFuse() ? '' : 'disabled'}>⚡ ${t('fuse')}</button>`
    : ''
  return `<section class="roster"><div class="synergy">${counts()
    .map((n, i) =>
      b(
        'syn:' + i,
        art(synIcons[i]) + n + '/' + Math.min(6, 2 + Math.floor(n / 2) * 2),
        n >= 2 ? 'on' : '',
        false,
        t(factions[i]),
      ),
    )
    .join(
      '',
    )}${b('gear', art('book'), 'inventory', false, t('gear'))}</div><div class="reserves">${fast}<div class="bench${s.bench.length > 5 ? ' scrollable' : ''}">${list}</div></div>${battle}</section>`
}
function beams() {
  if (ui.miss && !ui.spinning)
    return `<strong class="banner consolation">✦ ${t('spark')}</strong>${seq(10, (i) => `<i class="burst" style="--a:${36 * i}deg"></i>`)}`
  if (!ui.lines.length || (ui.spinning && !ui.bonusPause)) return ''
  return `<svg class="beams ${ui.lines.length >= 3 ? 'overdrive' : ''}" viewBox="0 0 300 300" preserveAspectRatio="none">${ui.lines.map((id) => `<polyline pathLength="100" points="${paylines[id].map((i) => [50 + 100 * (i % 3), 50 + 100 * Math.floor(i / 3)].join(',')).join(' ')}"/>`).join('')}</svg><i class="winFrame"></i><strong class="banner">${t(ui.lines.length >= 3 ? 'big' : 'line', { n: ui.lines.length })}${ui.callout ? '<small>' + ui.callout + '</small>' : ''}</strong>${seq(20, (i) => `<i class="burst" style="--a:${i * 18}deg"></i>`)}`
}
function machine() {
  const cost = spinCost(s.spins, s),
    tutorial = s.tutorial,
    can = s.phase === 'prepare' && !ui.spinning
  const nudge = ui.nudge,
    previews = computeNudgePreviews(s)
  function arrows(direction: number) {
    return `<div class="arrows ${nudge && !ui.spinning ? 'show' : ''}">${previews
      .filter((p) => p.direction === direction)
      .map((p) => {
        const guide = tutorial === 'nudge' && p.col === 1 && direction === -1
        return b(
          'nudge:' + p.col + ':' + direction,
          (direction < 0 ? '↑' : '↓') + ' ' + p.lines.length + '×',
          (guide ? 'guide ' : '') + (p.lines.length ? 'on' : ''),
          !can || !s.spins || !s.nudges,
        )
      })
      .join('')}</div>`
  }
  const cells = ui.firstRoll ?? windowAt(s)
  const rolling = ui.spinning && !ui.bonusPause && !prefs.reducedMotion
  const columns = seq(3, (i) => {
    const visible = seq(3, (j) => tile(cells[i + j * 3].tile))
    if (h5) return `<div data-col="${i}" class="column${rolling ? ' invoking' : ''}">${visible}</div>`
    const strip = s.strips[i]
    const stop = cells[i].index % 10
    const drum = visible + seq(12, (j) => tile(strip[(stop + j + 3) % strip.length]))
    return `<div data-col="${i}" class="column ${rolling ? 'rolling' : ''}">${rolling ? '<div class="drum">' + drum + '</div>' : visible}</div>`
  })
  const charge = s.pity
    ? `<small class="charge" title="${t('item.consolation')}">⚡${s.pity} · ×2</small>`
    : ''
  const mood = ui.react || (s.wave % 5 === 0 ? 'boss' : '')
  const leverIcon = ui.spinning && !ui.bonusPause ? '<i class="lever pull"></i>' : '<i class="lever"></i>'
  const drawer = ui.collapsed ? '' : b('drawer', '◀', 'drawer', !can, t('board'))
  const dock = ui.collapsed
    ? b('drawer', `${h5 ? art('wild_gear') : '<span>🎰</span>'}${t('reels')}<small>${price(s.gold)}</small>`, 'dock', !can)
    : ''
  return `<section class="machine ${s.meta.activeTheme}${h5 ? ' rune-board' : ''}">${dock}<div class="rim">${drawer}${charge}${owl(mood)}${b('toggle', '↕ ' + t('nudge') + ' · ' + s.nudges, nudge ? 'on' : '', !can || !s.spins || !s.nudges)}</div>
 <div class="cabinet">${h5 ? '' : b('lever', leverIcon, 'handle', !can || s.gold < cost, t('spin'))}${arrows(-1)}<div class="reels">${columns}${beams()}</div>${arrows(1)}</div>
 <div class="actions">${b('shop', art('hammer'), '', !can, t('shop'))}${b('spin', t('spin') + ' <span>' + price(cost) + '</span>', 'gold ' + (tutorial === 'spin' ? 'guide' : ''), !can || s.gold < cost)}${b('battle', t('battle'), 'mint ' + (tutorial === 'battle' ? 'guide' : ''), !can)}${b('undo', '↶', '', !can || !s.undo.length, t('undo'))}</div><footer>${t('keys')}</footer></section>`
}
export function game() {
  const tip = ui.spinning ? null : s.tutorial === 'absorb' && ui.bench >= 0 ? 'place' : s.tutorial
  const enemy = waveArmy(s.wave, s.ascension)
  return `<div class="game ${s.phase} ${ui.collapsed ? 'collapsed' : ''}"><div class="right">${hud()}<div class="arena">${s.phase === 'prepare' ? targets(enemy) : ''}
 ${tip ? '<strong class="hint">' + t('tip' + tip) + '</strong>' : s.phase === 'prepare' && enemy.waveTrait ? '<strong class="hint counter">⚠ ' + t('wave.' + enemy.waveTrait) + '</strong>' : enemy.boss !== null ? '<strong class="hint">' + t('boss' + enemy.boss) + '</strong>' : ''}
 ${pickingDonor() ? '<div class="gain">' + t('pickDonor') + '</div>' : '<div class="gain" hidden></div>'}</div>${bench()}</div>${machine()}</div>`
}
export function shop() {
  const costs = forgeCost(s, ui.target === 'wild_gear', 'sunforge'),
    roll = rerollCost(s, 'sunforge')
  const strip = s.strips[ui.col],
    target = ui.target === 'wild_gear' ? ui.target : 'gold_' + ui.target
  const source = strip[ui.tile]
  const relicOffers = s.offers.filter((id) => id in relics)
  const coreOffers = s.offers.filter((id) => id in cores || bases.includes(id as Base))
  const corePage = !relicOffers.length || (ui.showCores && coreOffers.length > 0)
  const cards = (corePage ? coreOffers : relicOffers)
    .map((id) => {
      const base = bases.find(key => key === id)
      if (base) {
        const title = t('manual.' + base) + ' ×' + ((s.manuals[base] ?? 0) + 1)
        const body = art(base) + '<strong>' + title + '</strong><em>♥ ⚔ +18%<br>' + t('unit.' + base) + '</em>'
        return `<article class="manual">${b('manual:' + base, body, 'detail')}${b('buy:' + base, price(manualPrice), 'gold', s.gold < manualPrice)}</article>`
      }
      const cost = id in cores ? corePrice : relicPrice
      return `<article>${b('inspect:' + id, picture(id) + '<strong>' + t('item.' + id) + '</strong><em>' + description(id) + '</em>', 'detail')}${b('buy:' + id, price(cost), 'gold', s.gold < cost)}</article>`
    })
    .join('')
  return `<div class="shopTop"><b>${price(s.gold)}</b>${h5?placement('gold'):''}<h2>${t('shop')}</h2><div>${b('undo','↶','',!s.undo.length,t('undo'))}${close()}</div></div>
 <div class="cards">${cards || t('sold')}</div>${relicOffers.length && coreOffers.length ? b('more', t('manuals') + ' · ' + t('cores') + ' ⇄ ' + t('relics'), 'more' + (corePage ? ' on' : '')) : ''}<div class="smith"><h3>✦ ${t('strip')} ✦</h3>
 <div class="row">${seq(3, (i) => b('col:' + i, t('column', { n: i + 1 }), i === ui.col ? 'on' : ''))}</div>
 <div class="row strip">${strip.map((id, i) => b('tile:' + i, tile(id), i === ui.tile ? 'picked' : '', false, String(i + 1))).join('')}</div>
 <div class="transform">${tile(source)}<b>➜</b>${art('hammer')}<b>➜</b>${tile(target)}</div>
 <select aria-label="${t('forge')}" id="target">${['wild_gear', ...bases].map((id) => `<option value="${id}" ${id === ui.target ? 'selected' : ''}>${id === 'wild_gear' ? t('wild') : t('gild') + ' · ' + t('unit.' + id)}</option>`).join('')}</select>
 ${b('forge', s.forged ? '✓ ' + t('done') : t('forge') + ' · ' + price(costs), 'gold wide', s.forged || source === target || s.gold < costs)}</div>
 <div class="row shopActions">${b('reroll', t('reroll') + ' · ' + price(roll), '', s.gold < roll)}${b('next', t('next') + ' ›', 'mint')}</div>`
}
const close = () => b('close', '×', 'x', false, t('close'))
function shell(key: string, body: string, required = false) {
  return `<div class="bar"><h2>${t(key)}</h2>${required ? '' : close()}</div>${body}`
}
function traitName(trait: string, stacks: number) {
  return t('trait.' + trait) + ' ' + ['', 'I', 'II', 'III', 'IV', 'V'][stacks]
}
export function imprintNames(events: GameEvent[]) {
  const latest = new Map<string, number>()
  for (const e of events)
    if (e.type === 'imprint') latest.set(String(e.trait), Number(e.stacks))
  return Array.from(latest, ([trait, stacks]) => traitName(trait, stacks)).join(' · ')
}
export function statChange(
  old: ReturnType<typeof deployedStats>,
  next: ReturnType<typeof deployedStats>,
) {
  const signed = (n: number) => (n >= 0 ? '+' : '−') + compact(Math.abs(n))
  return (
    signed(next.hp - old.hp) + ' ' + t('hp') + ' · ' + signed(next.atk - old.atk) + ' ' + t('atk')
  )
}
export function fusionPreview(index: number, target: number, ally = false) {
  const action = { type: ally ? 'FUSE_ALLY' : 'ABSORB_UNIT', index, target } as const
  const { nextState, events } = applyAction(s, action)
  if (nextState === s) return ''
  const unit = s.army[target]
  const next = nextState.army[recipientIndex(action)]
  const old = deployedStats(unit, s),
    stats = deployedStats(next, nextState)
  const names = imprintNames(events)
  const donor = (ally ? s.army : s.bench)[index]
  const ratio = 0.5 + (effects(s).absorb || 0)
  const mode = donor.unitId === unit.unitId ? t('sameClass') : t('crossImprint') +
    (unit.bonusHp <= 720 && unit.bonusAtk <= 60 ? ' · ' + Math.round(100 * ratio) + '%' : '')
  return (
    `✦ ${mode} · ` +
    `${statChange(old, stats)} · +${next.xp - unit.xp} ${t('xp')}` +
    (next.level > unit.level ? ' ↑ ' + t('badgeLevel', { n: next.level }) : '') +
    (names ? ' · ✦ ' + names : '')
  )
}

function traitList(u: Placement) {
  const ids = traitIds.filter((id) => u.traits?.[id])
  if (!ids.length) return ''
  return (
    `<section class="traits"><h3>✦ ${t('imprints')} · ${ids.length}/${traitLimit}</h3>` +
    ids
      .map((id) => {
        const n = u.traits![id]!
        const [a, b, c] = traitRates[id].map((v) => Math.round(100 * v * n))
        return `<div><strong>${traitName(id, n)}</strong><span>${t('bonus.' + id, { a, b, c })}</span></div>`
      })
      .join('') +
    '</section>'
  )
}
function unitActions(index: number) {
  const u = s.army[index]
  const lock = u.locked ? '🔓 ' + t('unlockCarry') : '🔒 ' + t('lockCarry')
  const all = s.bench.length && s.phase === 'prepare'
    ? b('feedAll:' + index, t('feedAll', { n: s.bench.length }), 'wide mint feedAll')
    : ''
  const controls = `${all}<div class="row unitActions">${b('lock:' + index, lock, 'gold')}${b('move:' + index, t('moveUnit'), 'mint')}</div>`
  if (u.locked || s.army.length < 2) return controls
  const carry = s.army.findIndex((v) => v.locked)
  function feed(target: number) {
    const v = s.army[target]
    const label =
      (v.locked ? '🔒 ' + t('feedCarry') + ' · ' : '') + t('unit.' + (v.promotionId ?? v.unitId))
    return b(
      'feed:' + index + ':' + target,
      `${label} · ${t('badgeLevel', { n: v.level })} 〔${v.col + 1},${v.row + 1}〕<small>${fusionPreview(index, target, true)}</small>`,
      'wide feed',
    )
  }
  const others = s.army.map((_, i) => (i === index || i === carry ? '' : feed(i))).join('')
  return (
    controls +
    (carry >= 0 ? feed(carry) : '') +
    (others
      ? `<details class="feedTargets"><summary>${t('feedAlly')}</summary>${others}</details>`
      : '')
  )
}
export function inspect(id: string) {
  const [kind, num] = id.split(':'),
    i = +num
  if (kind === 'manual') {
    const rank = s.manuals[num as Base] ?? 0
    const count = s.phase === 'shop' ? rank + ' → ' + (rank+1) : '×' + rank
    return shell('manual.' + num, art(num) + '<h3>' + t('unit.' + num) + ' · ' + count +
      '</h3><p>' + t('manualRule') + '</p><p>' + t('perk.' + num) + '</p>')
  }
  if (kind === 'syn')
    return shell(
      factions[i],
      `${art(synIcons[i])}<h3>${counts()[i]} · ${t('syn' + factions[i])}</h3>${t('syn')}`,
    )
  if (kind === 'enemy' || kind === 'unit' || kind === 'recruit') {
    const enemy = waveArmy(s.wave, s.ascension),
      right = kind === 'enemy',
      u = right ? enemy.units[i] : kind === 'unit' ? s.army[i] : s.bench[i]
    const form = u.promotionId ?? u.unitId,
      boss = right && bossKey(enemy.boss, i)
    const rank = right ? 0 : s.manuals[u.unitId] ?? 0
    const stats = attributes(u,rank)
    const statuses = (['stun','chill','poison','lifesteal'] as const)
      .filter(key => stats[key] || (key === 'chill' && stats.potency))
      .map(key => {
        if (key === 'chill') return t('status.' + key)
        const value = key === 'poison' ? '+' + (stats.poison + Number(stats.mythic))
          : Math.round(Math.min(1, stats[key]) * 100) + '%'
        return t('status.' + key) + ' ' + value
      })
    const mastery = u.level >= 10 ? '♛ ' + t('mythic') + ' +35%' : u.level >= 6 ? '◆ ' + t('apex') + ' +15%' : ''
    const breakthrough: Record<string, number> = stats.role === 'carry' ? {speed:0.15,crit:0.06}
      : stats.role === 'support' ? {speed:0.15} : {shield:0.1}
    if (stats.mythic) breakthrough.speed = (breakthrough.speed ?? 0) + 0.2
    const details = [mastery, u.level >= 6 ? stat(breakthrough) : '', rank ? t('manual.' + u.unitId) + ' ×' + rank : '', ...statuses].filter(Boolean).join(' · ')
    return shell(
      boss || 'unit.' + form,
      '<div class="unitInfo">' + art(boss || form, right) +
        `<h3>${t('level', { n: u.level })} ${'★'.repeat(u.starTier)} ${'xp' in u ? t('xp') + ' ' + u.xp + '/' + xpForLevel(u.level + 1) : ''}</h3>${right ? t('armyTotal') + ' · ' + t('hp') + ' ' + compact(enemy.budget![0]) + ' · ' + t('atk') + ' ' + compact(enemy.budget![1]) : unitStats(u)}
 <p>${
   boss
     ? ''
     : t('skill.' + form) +
       ' · ' +
       attributes(u)
         .factions.map((f) => t(f))
         .join(' / ')
 }</p><strong class="mastery">${details}</strong></div><div class="unitTools">${traitList(u)}${kind === 'unit' ? unitActions(i) : ''}</div>`,
    )
  }
  if (id in units)
    return shell(
      'unit.' + id,
      art(id) +
        '<h3>' +
        t('skill.' + id) +
        '</h3>' +
        stat(
          Object.fromEntries(
            Object.entries(units[id as keyof typeof units]).filter(([k]) =>
              ['hp', 'atk', 'range'].includes(k),
            ),
          ) as Record<string, number>,
        ),
    )
  return shell(
    'item.' + id,
    picture(id) +
      '<h3>' +
      t(id in cores ? 'cores' : id in relics ? 'relics' : 'decrees') +
      '</h3>' +
      description(id),
  )
}
function tree() {
  const day = s.meta.checkins % 7,
    available = canClaim()
  return shell(
    'tree',
    `<h3>◆ ${s.meta.shards} ${t('shards')} ${entry()}</h3>${t('supply')}
 <div class="row days">${seq(7, (i) => `<span class="${(available ? day : (day + 6) % 7) === i ? 'on' : ''}">${i + 1}<br>${i < (day || (!available ? 7 : 0)) ? '✓' : '◆'}</span>`)}</div>
 ${b('claim', available ? t('claim', { n: day + 1 }) : '✓ ' + t('claimed'), 'gold wide', !available)}
 <div class="list">${metaTree.map(([id, cost, p]) => b('node:' + id, t('node.' + id) + '<em>' + stat(p) + '</em>' + ((s.meta.nodes.includes(id)||s.meta.allBlueprints && 'blueprint' in p) ? '✓' : '◆ ' + cost), '', s.meta.nodes.includes(id) || !!s.meta.allBlueprints && 'blueprint' in p || cost > s.meta.shards)).join('')}</div>`,
  )
}
function codex() {
  const tabs = ['units', 'relics', 'cores', 'decrees', 'achievements'],
    ids = [
      Object.keys(units),
      Object.keys(relics),
      Object.keys(cores),
      Object.keys(decrees),
      achievements,
    ][ui.tab]
  return shell(
    'codex',
    `${is233?'':b('card', t('share'), 'gold wide')}<div class="tabs">${tabs.map((tab, i) => b('tab:' + i, t(tab), i === ui.tab ? 'on' : '')).join('')}</div><h3>${ids.filter((id) => (ui.tab === 4 ? s.meta.achievements : s.meta.codex).includes(id)).length} / ${ids.length}</h3><div class="list">${ids.map((id) => (ui.tab === 4 ? '<p>' + (s.meta.achievements.includes(id) ? '✓ ' : '◇ ') + t('feat.' + id) + '</p>' : b('inspect:' + id, picture(id) + t((ui.tab ? 'item.' : 'unit.') + id) + (s.meta.codex.includes(id) ? ' ✓' : '')))).join('')}</div>`,
  )
}
export function modal() {
  if(h5){
    if(ui.panel==='benefits') return shell('gift.hub',benefits())
    if(!is233 && ui.panel==='guide') return shell('gift.shortcut',guide())
  }else if(ui.panel==='treasury') return shell('iap.title',treasury())

  if(is233 && ui.panel==='identity'){
    const host=runtime233(), profile=host?.profile()
    return '<div class="bar"><h2>'+escapeText(profile?.name||'军团长')+'</h2>'+close()+'</div><p>'+escapeText(profile?.authHint||'')+'</p>'+
      (host?.canLogin() && !profile?.authenticated ? b('sync','同步头像和昵称','gold wide'):'')
  }
  if(is233 && ui.panel==='info233')return '<div class="bar"><h2>'+escapeText(info233.title)+'</h2>'+close()+'</div><p class="summary233">'+escapeText(info233.text)+'</p>'
  switch (ui.panel) {
    case 'settings':
    case 'pause':
      return shell(
        ui.panel,
        (h5 ? '' : `<label>${t('lang')}<select id="language">${Object.entries(names)
          .map(
            ([id, name]) =>
              `<option lang="${id}" value="${id}" ${lang === id ? 'selected' : ''}>${name}</option>`,
          )
          .join('')}</select></label>`) +
          (is233?preferences233():b('privacy', t('privacy') + ' ↗', 'wide') +
          Object.entries(prefs)
            .map(
              ([id, value]) =>
                `<label>${t(id)}<input data-pref="${id}" ${typeof value === 'boolean' ? 'type="checkbox" ' + (value ? 'checked' : '') : 'type="range" min="0" max="1" step=".01" value="' + value + '"'}></label>`,
            )
            .join('') +
          '<div class="row">' +
          b('rate', t('rate') + ' ↗') +
          b('feedback', t('feedback') + ' ↗') +
          '</div>') +
          (ui.home
            ? ''
            : b('resume', t('resume'), 'mint wide') +
              b('home', t(s.practice ? 'leave' : 'home'), 'wide')),
      )
    case 'help':
      return shell(
        'help',
        [h5 ? art('wild_gear') : mini(), '<strong>↑ 2×</strong>', art('aegis_pawn')]
          .map((a, i) => `<article class="rule">${a}<p>${t('rule' + (i + 1))}</p></article>`)
          .join('') + b('practice', t('practice'), 'gold wide'),
      )
    case 'tree':
      return tree()
    case 'modes':
      return shell(
        'modes',
        b('daily', t('daily') + ' · ' + new Date().toISOString().slice(0, 10), 'mint wide') +
          '<h3>' +
          t('blueprint') +
          '</h3><div class="list">' +
          blueprints
            .map((g, i) =>
              b(
                'bp:' + i,
                art(g.starter) +
                  t('bp' + i) +
                  '<em>' +
                  (unlocked(i) ? stat(g.passive) : t('lock')) +
                  '</em>',
                ui.bp === i ? 'on' : '',
                !unlocked(i),
              ),
            )
            .join('') +
          '</div><label>' +
          t('ascend') +
          '<select id="asc">' +
          seq(11, (i) => `<option ${ui.asc === i ? 'selected' : ''}>${i}</option>`) +
          '</select></label>' +
          b('play', t('play'), 'gold wide'),
      )
    case 'card':
      if(is233)return ''
      return shell(
        'share',
        '<canvas id="poster"></canvas>' + privacyToggle() + b('share', t('share'), 'gold wide'),
      )
    case 'codex':
      return codex()
    case 'replace':
      return shell('replace', b('confirm', t('confirm'), 'gold wide'))
    case 'practiceWin':
      return shell('practiceWin', art('owl') + b('home', t('home'), 'mint wide'), true)
    case 'gear':
      return shell(
        'gear',
        bases.filter(id => s.manuals[id])
          .map(id => b('manual:' + id, art(id) + t('manual.' + id) + ' ×' + s.manuals[id], 'wide'))
          .join('') + [...s.relicIds, ...s.coreIds, ...s.decreeIds]
          .map((id) => b('inspect:' + id, picture(id) + t('item.' + id), 'wide'))
          .join('') || t('empty'),
      )
  }
  if (ui.home) return ''
  if (s.phase === 'shrine') {
    const id = 'shrine.' + shrineAt(s)
    return shell(
      id,
      `<section class="shrine">${art('wild_gear')}<p>♥ ${s.hearts}　◆ ${price(s.gold)}　↕ ${s.nudges}</p>${shrineOptions(
        s,
      )
        .map((ok, i) => b('shrine:' + i, t(id + '.' + i), i === 0 ? 'gold wide' : 'wide', !ok))
        .join('')}</section>`,
      true,
    )
  }
  if (s.phase === 'shop') return shop()
  if (s.phase === 'decree')
    return shell(
      'decree',
      s.choices
        .map((id) =>
          b(
            'decree:' + id,
            picture(id) + t('item.' + id) + '<em>' + description(id) + '</em>',
            'wide choice',
          ),
        )
        .join(''),
      true,
    )
  if (promotion() >= 0) {
    const u = s.army[promotion()]
    return shell(
      'promote',
      branches[u.unitId]
        .map((id) =>
          b(
            'promote:' + id,
            art(id) +
              '<strong>' + t('unit.' + id) + '</strong><em>' +
              t('skill.' + id) +
              '</em>' +
              '<span>' + unitStats({ ...u, promotionId: id }) + '</span>',
            'wide choice champion',
          ),
        )
        .join(''),
      true,
    )
  }
  return ''
}
const privacyToggle = () =>
  `<label class="privacy-toggle">${t('hide')}<input type="checkbox" id="hideSeed" ${ui.hideSeed ? 'checked' : ''}></label>`
export function result() {
  return `<div class="result">${b('home', '⌂', 'round', false, t('home'))}<canvas id="poster"></canvas>
 <section class="rewards"><h2>${t(s.phase === 'cleared' ? 'victory' : 'defeat')}</h2>
 <strong>◆ +${summary.shards} ${t('shards')}</strong>
 ${is233?'':privacyToggle()}
 ${h5?placement('revive')+placement('bonus'):''}
 <div class="row">${is233?social():b('share', t('share'))}${s.phase === 'cleared' ? b('endless', t('endless'), 'mint') : ''}</div>${b('again', t('again'), 'gold wide')}</section></div>`
}
