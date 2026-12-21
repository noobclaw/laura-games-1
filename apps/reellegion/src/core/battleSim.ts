import { traitRates, unpackTraits } from './data/traits'
import { attributes, bases } from './data/units'
import { effects } from './data/effects'
import { bosses } from './data/waves'
import { createRng, seedFromString } from './prng'
import type { ArmySnapshot } from './state'

export type BattleRules = { damageCap?: number; shieldShredCap?: number }
export type BattleEvent = {
  tick: number
  type: string
  source: number
  target: number
  value: number
}
type Frame = { tick: number; units: number[][] }
export type BattleReplay = {
  initial: ArmySnapshot[]
  keyframes: Frame[]
  events: BattleEvent[]
  ticks: number
  winner: 'left' | 'right' | 'draw'
  survivingHp: number[]
  damage: number[]
  gold: number[]
  replayHash: string
}
export const TICKS_PER_SECOND = 30
// Echoes exist in replay space only. Originals retain their indices and faction counts.
function withEchoes(team: ArmySnapshot): ArmySnapshot {
  if (!team.relicIds.includes('ruby') || team.boss !== null) return team
  if (team.units.some((u) => u.echoOf !== undefined)) return team
  const echoes: ArmySnapshot['units'] = []
  team.units.forEach((u, i) => {
    if (u.level >= 3 && u.promotionId)
      echoes.push({ ...u, echoOf: i, col: u.col - 0.42, row: u.row + (u.row === 2 ? -0.32 : 0.32) })
  })
  return { ...team, units: [...team.units, ...echoes] }
}
function deploy(snapshot: ArmySnapshot, side: number, offset: number) {
  const mod = effects(snapshot)
  const { ironwall, zephyr, ember } = snapshot.synergies
  return snapshot.units.map((u, i) => {
    const traits = unpackTraits(snapshot.traits?.[u.echoOf ?? i])
    const stats = attributes(u, snapshot.manuals?.[bases.indexOf(u.unitId)]),
      form = u.promotionId ?? u.unitId
    const buff = u.echoOf === undefined ? 1 : mod.ruby
    const chief = snapshot.boss !== null && (i === 0 || (snapshot.boss === 1 && i === 1))
    const weight =
      snapshot.boss === 1 && snapshot.units.length > 2
        ? chief
          ? 0.32
          : 0.36 / (snapshot.units.length - 2)
        : chief && snapshot.boss !== 1 && snapshot.units.length > 1
          ? 0.46
          : snapshot.boss !== null && snapshot.boss !== 1 && snapshot.units.length > 1
            ? 0.54 / (snapshot.units.length - 1)
            : 1 / snapshot.units.length
    const max = Math.max(
      1,
      Math.round(
        (snapshot.budget ? snapshot.budget[0] * weight : stats.hp) * buff * (1 + (mod.hp || 0)),
      ),
    )
    const atk = Math.max(
      1,
      Math.round(
        (snapshot.budget ? snapshot.budget[1] * weight : stats.atk) * buff * (1 + (mod.atk || 0)),
      ),
    )
    return {
      id: offset + i,
      side,
      form,
      stats,
      ambush: snapshot.waveTrait === 'ambush' && i < 2 ? (i ? -1 : 1) : 0,
      thorns: snapshot.waveTrait === 'thorns' && u.col === 2,
      stunnedUntil: 0,
      immuneUntil: 0,
      chilledUntil: 0,
      venom: [] as { source: number; power: number }[],
      poisonTick: 0,
      poisonedUntil: 0,
      traits,
      attacks: 0,
      mod,
      max,
      hp: max,
      atk,
      chief,
      boss: chief ? bosses[snapshot.boss!] : null,
      x: side ? 10 - u.col : u.col,
      y: u.row,
      range: stats.range + (mod.range || 0),
      step:
        0.065 *
        (1 + zephyr * 0.13 + stats.move + (mod.move || 0)) *
        (snapshot.waveTrait === 'swarm' ? 1.7 : 1),
      stacks: 0,
      speed:
        stats.speed +
        (stats.mythic ? 0.2 : 0) +
        zephyr * 0.12 +
        (traits.swift ?? 0) * traitRates.swift[0] +
        (mod.speed || 0),
      period: stats.cooldown,
      ready: 0,
      shield: Math.round(
        max *
          (stats.shield +
            ironwall * 0.11 +
            (traits.bulwark ?? 0) * traitRates.bulwark[0] +
            (mod.shield || 0)),
      ),
      armor: stats.armor + ironwall * 0.045 + (mod.armor || 0),
      crit:
        0.04 +
        stats.crit +
        (traits.lethal ?? 0) * traitRates.lethal[0] +
        zephyr * 0.06 +
        (mod.crit || 0) +
        (form === 'star_cannon' ? 0.32 : 0),
      ember,
      burn: 0,
      burningUntil: 0,
      burner: -1,
      broken: 0,
      hurt: 0,
      stripped: 0,
      barrel: form === 'boom_sapper',
    }
  })
}
// The HUD needs the same per-enemy share of the wave budget as combat, including twin bosses.
export function enemyStats(snapshot: ArmySnapshot) {
  return deploy(snapshot, 1, 0).map(({ hp, atk }) => ({ hp, atk }))
}
type Unit = ReturnType<typeof deploy>[number]
const distance = (a: Unit, b: Unit) => (a.x - b.x) ** 2 + (a.y - b.y) ** 2
export function simulateBattle(
  seed: number,
  leftArmy: ArmySnapshot,
  rightArmy: ArmySnapshot,
  rules: BattleRules = {},
): BattleReplay {
  const rng = createRng(seed)
  leftArmy = withEchoes(leftArmy)
  rightArmy = withEchoes(rightArmy)
  const left = deploy(leftArmy, 0, 0),
    right = deploy(rightArmy, 1, left.length)
  const all = left.concat(right),
    teams = [left, right]
  const events: BattleEvent[] = [],
    keyframes: Frame[] = [],
    gold = [0, 0],
    bonusGold = [0, 0],
    damage = all.map(() => 0)
  const missiles: { a: Unit; b: Unit; due: number; power: number }[] = []
  let tick = 0
  function emit(type: string, a: Unit, b: Unit, value = 0) {
    events.push({ tick, type, source: a.id, target: b.id, value })
  }
  function frame() {
    keyframes.push({
      tick,
      units: all.map((u) => [Math.round(u.x * 100), Math.round(u.y * 100), u.hp, u.shield]),
    })
  }
  function empower(b: Unit) {
    if (!b.mod.bell || b.stacks >= 5) return
    b.stacks++
    b.speed += b.mod.bell
    emit('haste', b, b, b.stacks)
  }
  function nearest(origin: Unit, radius = Infinity) {
    let best: Unit | undefined
    for (const c of teams[origin.side]) {
      if (!c.hp || c === origin) continue
      const d = distance(origin, c)
      if (d <= radius && (!best || d < radius)) {
        best = c
        radius = d
      }
    }
    return best
  }
  function heal(a: Unit, b: Unit, value: number, type = 'heal') {
    if (!b.hp || tick >= 1200) return
    const amount = Math.min(
      b.max - b.hp,
      Math.round(value * (1 + (a.mod.heal || 0)) * (1 + a.stats.potency)),
    )
    if (amount > 0) {
      b.hp += amount
      emit(type, a, b, amount)
      empower(b)
    }
  }
  function shield(a: Unit, b: Unit, amount: number) {
    if (!b.hp || tick >= 1200) return
    const gain = Math.min(Math.ceil(b.max * 0.65) - b.shield, Math.round(amount))
    if (gain > 0) {
      b.shield += gain
      emit('shield', a, b, gain)
      empower(b)
    }
  }
  function explode(a: Unit) {
    const barrel = a.barrel
    a.barrel = false
    emit(barrel ? 'barrel' : 'fire_ring', a, a)
    for (const b of teams[1 - a.side])
      if (distance(a, b) <= 9) hit(a, b, a.atk * (barrel ? 2.8 : a.ember * 0.55), 'blast')
  }
  function hit(a: Unit, b: Unit, power: number, type = 'hit') {
    if (!b.hp) return
    const defense =
      b.armor -
      Math.max(0, b.armor) * (a.traits.pierce ?? 0) * traitRates.pierce[0] -
      (b.broken > tick ? 0.25 : 0) -
      (a.mod.pierce || 0)
    const raw = Math.max(
      1,
      Math.round(
        power *
          (1 - Math.min(0.8, defense)) *
          (1 + (b.chief ? a.mod.boss || 0 : 0)) *
          (1 + (b.hp < b.max * 0.3 ? a.mod.execute || 0 : 0)),
      ),
    )
    const shatter = 1 + (a.mod.shatter || 0)
    const blocked = Math.max(
      0,
      Math.min(
        b.shield,
        Math.ceil(raw * shatter),
        Math.ceil(b.max * (rules.shieldShredCap ?? 0.4)) - b.stripped,
      ),
    )
    b.shield -= blocked
    b.stripped += blocked
    if (blocked) emit('block', a, b, blocked)
    const dealt = Math.max(
      0,
      Math.min(
        b.hp,
        raw - Math.floor(blocked / shatter),
        Math.ceil(b.max * (rules.damageCap ?? 0.52)) - b.hurt,
      ),
    )
    // Apply damage before a nested retaliation can trigger another death or block.
    b.hp -= dealt
    b.hurt += dealt
    damage[a.id] += dealt
    if (dealt) emit(type, a, b, dealt)
    const killed = dealt > 0 && !b.hp
    if (blocked && !b.shield && b.mod.thorn) {
      emit('nova', b, b)
      for (const c of teams[1 - b.side]) if (c.hp && distance(b, c) <= 9) hit(b, c, b.atk, 'spike')
    }
    if (!dealt) return 0
    if (killed) {
      emit('death', a, b)
      if (a.stats.bounty && rng.next() < a.stats.bounty) {
        bonusGold[a.side]++
        emit('gold', a, a, 1)
      }
      if (a.mod.fang) {
        heal(a, a, a.max * a.mod.fang)
        const ally = nearest(a)
        if (ally) heal(a, ally, ally.max * a.mod.fang)
      }
      if (a.form === 'twin_reaper') {
        a.ready = tick + 1
        a.speed += 0.25
        emit('reset', a, a)
      }
      if (b.barrel || b.ember) explode(b)
    }
    if (type === 'hit' || type === 'crit') {
      const reflect = (b.mod.reflect || 0) + (b.form === 'bastion_golem' ? 0.23 : 0)
      if (reflect) hit(b, a, dealt * reflect, 'reflect')
      if (b.thorns && a.stats.range < 3) hit(b, a, dealt * 0.18, 'thorns')
      const drain = (a.mod.drain || 0) + a.stats.lifesteal
      if (drain) heal(a, a, dealt * drain, 'lifesteal')
    }
    return dealt
  }
  function burn(a: Unit, b: Unit, rate: number) {
    if (rate > 0 && b.hp) {
      b.burner = a.id
      b.burningUntil = tick + 90
      b.burn = Math.min(b.max * 0.25, b.burn + a.atk * rate * (1 + a.stats.potency))
    }
  }
  function chill(a: Unit, b: Unit) {
    if (!b.hp) return
    b.chilledUntil = tick + 60
    emit('chill', a, b, 60)
  }
  function onHit(a: Unit, b: Unit) {
    if (!b.hp) return
    const { stun, poison, mythic, potency } = a.stats
    if (stun && tick >= b.immuneUntil && rng.next() < stun) {
      const duration = b.chief ? 9 : 18
      b.stunnedUntil = tick + duration
      b.immuneUntil = b.stunnedUntil + (b.chief ? 45 : 0)
      emit('stun', a, b, duration)
    }
    if (a.stats.chill || potency) chill(a, b)
    if (potency && a.form !== 'nova_archmage')
      for (const c of teams[b.side]) if (c !== b && distance(b, c) <= 5) chill(a, c)
    if (poison) {
      if (!b.venom.length) b.poisonTick = tick + 15
      b.poisonedUntil = tick + 90
      for (let i = 0; i < Math.min(12, poison + Number(mythic)); i++) {
        if (b.venom.length === 12) b.venom.shift()
        b.venom.push({ source: a.id, power: a.atk * 0.055 })
      }
      emit('venom', a, b, b.venom.length)
    }
  }
  function strike(a: Unit, b: Unit, power: number) {
    if (!b.hp) return
    if (a.form === 'wild_jester') {
      const bounce = nearest(b, 9)
      if (bounce) {
        emit('ricochet', b, bounce)
        hit(a, bounce, power * 0.45, 'splash')
      }
    }
    const card = a.form === 'chaos_harlequin' ? rng.int(3) : -1
    if (card === 0) {
      burn(a, b, 0.25)
      emit('meteor', a, b)
    }
    if (card === 1) {
      const next = nearest(b, 9)
      emit('chain', next ? b : a, next ?? b)
      hit(a, next ?? b, power * 0.6, 'spark')
    }
    const crit = card === 2 || rng.next() < a.crit
    if (a.form === 'star_cannon') b.broken = tick + 100
    const dealt = hit(
      a,
      b,
      power *
        (crit ? 1.7 + (a.mod.critDamage || 0) + (a.traits.lethal ?? 0) * traitRates.lethal[1] : 1),
      crit ? 'crit' : 'hit',
    )
    onHit(a, b)
    if (crit && a.mod.comet) {
      burn(a, b, 0.12)
      const next = nearest(b, 9)
      if (next && dealt) {
        emit('chain', b, next)
        hit(a, next, dealt * a.mod.comet, 'spark')
      }
    }
    burn(a, b, a.ember * 0.045 + (a.mod.burn || 0) + (a.traits.scorch ?? 0) * traitRates.scorch[0])
    if (a.traits.pierce) {
      // Closest living enemy farther into the opposing formation, mirrored for the right team.
      let behind: Unit | undefined
      for (const c of teams[b.side]) {
        if (!c.hp || (c.x - b.x) * (a.side ? -1 : 1) <= 0) continue
        if (!behind || distance(b, c) < distance(b, behind)) behind = c
      }
      if (behind) hit(a, behind, power * traitRates.pierce[1] * a.traits.pierce, 'pierce')
    }
    if (a.form === 'nova_archmage' || a.form === 'volt_lancer') {
      const nova = a.form === 'nova_archmage'
      emit(nova ? 'meteor' : 'chain', a, b)
      let links = 0,
        previous = b
      for (const c of teams[1 - a.side])
        if (c.hp && distance(b, c) <= 5) {
          if (nova) burn(a, c, 0.18)
          if (c !== b && (nova || links++ < 2)) {
            if (!nova) emit('chain', previous, c)
            previous = c
            hit(a, c, power * 0.55, 'splash')
            if (!nova || a.stats.potency) chill(a, c)
          }
        }
    }
  }
  // Roll once per attack, even for volleys. Bonus strikes cannot recursively proc.
  function attackTraits(a: Unit, b: Unit, power: number) {
    const { midas, chaos, swift } = a.traits
    if (midas && rng.next() < midas * traitRates.midas[0]) {
      bonusGold[a.side]++
      emit('gold', a, a, 1)
    }
    if (chaos && ++a.attacks % 3 === 0) {
      const burst = rng.int(3)
      if (burst === 0) {
        emit('chain', a, b)
        hit(a, b, a.atk * traitRates.chaos[0] * chaos, 'spark')
      } else if (burst === 1) {
        let ally: Unit | undefined
        for (const c of teams[a.side]) {
          if (!c.hp || c === a || c.hp === c.max) continue
          if (!ally || c.hp / c.max < ally.hp / ally.max) ally = c
        }
        const recipient = ally ?? a
        heal(a, recipient, recipient.max * traitRates.chaos[1] * chaos)
      } else shield(a, a, a.max * traitRates.chaos[2] * chaos)
    }
    if (swift && a.hp && b.hp && rng.next() < swift * traitRates.swift[1]) {
      emit('double', a, b)
      strike(a, b, power)
    }
  }
  function target(a: Unit, back = false) {
    let best: Unit | undefined,
      score = Infinity
    for (const b of teams[1 - a.side])
      if (b.hp) {
        const value = back ? (a.side ? b.x : -b.x) : distance(a, b)
        if (value < score) {
          best = b
          score = value
        }
      }
    return best
  }
  function skill(a: Unit, b: Unit) {
    const kind = a.boss!.skill
    emit('boss_skill', a, b, a.boss!.period)
    if (kind === 'ram') {
      b.x += a.side ? -1 : 1
      hit(a, b, a.atk * 1.65, 'ram')
    } else
      for (const c of teams[1 - a.side])
        if (c.hp) {
          if (kind === 'eruption') burn(a, c, 0.15)
          if (kind === 'snare') c.ready = Math.max(tick, c.ready) + 18
          hit(a, c, a.atk * (kind === 'eclipse' ? 0.55 : 0.35), kind)
        }
    if (kind === 'eclipse') shield(a, a, a.max * 0.06)
  }
  frame()
  for (const a of all) if (a.shield) empower(a)
  for (const team of teams) {
    const source = team[0]
    if (!source?.mod.flame) continue
    for (const b of teams[1 - source.side]) {
      emit('flame_wave', source, b)
      burn(source, b, 0.15)
      hit(source, b, source.atk * 0.5, 'scorch')
    }
  }
  for (const a of all) {
    if (!a.hp) continue
    const b = target(a, !!a.ambush || a.form === 'shade_blink')
    if (!b) continue
    if (a.ambush || a.form === 'shade_blink') {
      const flank = a.ambush * (b.y === 1 ? 0.56 : 0.33)
      a.x = b.x + (a.side ? -0.6 : 0.6)
      a.y = b.y + flank
      emit(a.ambush ? 'ambush' : 'blink', a, b)
    }
    if (a.form === 'vanguard_charger') {
      a.x = b.x + (a.side ? 1 : -1)
      a.y = b.y
      b.x += a.side ? -1 : 1
      emit('charge', a, b)
      hit(a, b, a.atk * 1.4)
    }
    if (a.form === 'bastion_golem') for (const c of teams[a.side]) shield(a, c, a.max * 0.15)
  }
  const alive = (u: Unit) => u.hp > 0
  while (tick < 1800 && left.some(alive) && right.some(alive)) {
    ++tick
    if (tick % 30 === 1)
      for (const a of all) {
        a.hurt = 0
        a.stripped = 0
      }
    for (let i = missiles.length - 1; i >= 0; i--) {
      const m = missiles[i]
      if (m.due <= tick) {
        missiles.splice(i, 1)
        strike(m.a, m.b, m.power)
      }
    }
    // Alternate initiative deterministically to avoid a persistent first-side advantage.
    const start = rng.int(all.length)
    for (let i = 0; i < all.length; i++) {
      const a = all[(i + start) % all.length]
      if (!a.hp) continue
      if (a.venom.length && tick === a.poisonTick) {
        a.poisonTick += 15
        // Preserve kill credit for each contributor. Damage shares the normal per-second cap.
        const amounts = new Map<number, number>()
        for (const { source, power } of a.venom)
          amounts.set(source, (amounts.get(source) ?? 0) + power)
        for (const [source, power] of amounts) hit(all[source], a, power, 'poison')
        if (tick >= a.poisonedUntil) a.venom.length = 0
        if (!a.hp) continue
      }
      if (tick % 30 === 0) {
        if (tick > 1200) {
          const loss = Math.min(a.hp, Math.ceil((a.max * (tick - 1200)) / 3000))
          a.hp -= loss
          emit('overtime', a, a, loss)
          if (!a.hp) {
            emit('death', a, a)
            continue
          }
        }
        if (a.burn && tick <= a.burningUntil) hit(all[a.burner], a, a.burn, 'burn')
        else a.burn = 0
        if (a.mod.regen) heal(a, a, a.max * a.mod.regen)
      }
      if (!a.hp) continue
      if (tick < a.stunnedUntil) continue
      if (tick >= 135 && a.barrel) explode(a)
      const chilled = tick < a.chilledUntil
      if (chilled && a.ready > tick) a.ready += 0.3
      const b = target(a)
      if (!b) continue
      if (a.boss) {
        if ((tick + 24) % a.boss.period === 0) emit('warning', a, b)
        if (tick % a.boss.period === 0) skill(a, b)
      }
      if (!a.hp || !b.hp) continue
      const dist = Math.sqrt(distance(a, b))
      if (dist > a.range) {
        const step = Math.min(dist, a.step * (chilled ? 0.7 : 1)) / dist
        a.x += (b.x - a.x) * step
        a.y += (b.y - a.y) * step
        continue
      }
      if (a.ready > tick) continue
      const frenzy = a.form === 'cinder_zealot' && a.hp < a.max * 0.45
      const speed =
        a.speed + (frenzy ? 0.85 : 0) + (a.chief && a.hp < a.max * 0.5 ? a.mod.rage || 0 : 0)
      a.ready = tick + Math.max(4, Math.round(a.period / speed))
      emit('attack', a, b)
      if (a.form === 'sun_cleric')
        for (const c of teams[a.side]) {
          heal(a, c, a.atk * 0.42)
          shield(a, c, a.atk * 0.15)
        }
      if (a.form === 'chaos_harlequin') {
        const friends = teams[a.side].filter((u) => u.hp && u !== a)
        const ally = friends[rng.int(friends.length || 1)] ?? a
        shield(a, ally, a.atk * 0.6)
      }
      if (a.form === 'fortune_king' && gold[a.side] < 12) {
        gold[a.side] += 2
        emit('gold', a, a, 2)
      }
      if (a.form === 'gilded_forger' && gold[a.side] < 6) {
        gold[a.side]++
        emit('gold', a, a, 1)
      }
      const power = a.atk * (frenzy ? 1.4 : 1)
      attackTraits(a, b, power)
      if (!a.hp || !b.hp) continue
      if (a.range < 3) {
        strike(a, b, power)
        continue
      }
      const volley = a.form === 'gale_volley',
        triple = volley || a.form === 'chaos_harlequin'
      for (let shot = 0; shot < (triple ? 3 : 1); shot++) {
        for (const c of teams[1 - a.side])
          if (
            c.hp &&
            (c === b || (volley && Math.abs(c.y - b.y) < 0.7 && (c.x - b.x) * (b.x - a.x) >= 0))
          ) {
            const delay = Math.ceil(Math.sqrt(distance(a, c)) * 3) + shot * 3
            emit('projectile', a, c, delay)
            missiles.push({ a, b: c, due: tick + delay, power: power * (triple ? 0.53 : 1) })
          }
      }
    }
    if (tick % 15 === 0) frame()
  }
  if (tick % 15) frame()
  const survivingHp = teams.map((t) => t.reduce((sum, u) => sum + u.hp, 0))
  const winner = survivingHp[0] === survivingHp[1] ? 'draw' : survivingHp[0] ? 'left' : 'right'
  const result: Omit<BattleReplay, 'replayHash'> = {
    initial: [leftArmy, rightArmy],
    keyframes,
    events,
    ticks: tick,
    winner,
    damage,
    gold: gold.map((n, side) => n + bonusGold[side]),
    survivingHp,
  }
  return { ...result, replayHash: seedFromString(JSON.stringify(result)).toString(16) }
}
