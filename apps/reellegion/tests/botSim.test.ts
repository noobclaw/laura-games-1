import { it, expect } from 'vitest'
import { progression, simulate, verifyTutorial } from '../scripts/bots'
import {
  units,
  cores,
  relics,
  decrees,
  blueprints,
  metaTree,
  achievements,
  campaign,
  bosses,
  ascensions,
} from '../src/core'
it('loads every M4 content set', () => {
  expect(
    [
      units,
      relics,
      cores,
      decrees,
      blueprints,
      metaTree,
      achievements,
      campaign,
      bosses,
      ascensions,
    ].map((t) => Object.keys(t).length),
  ).toEqual([21, 36, 18, 12, 6, 24, 25, 20, 4, 10])
})
it('guarantees the tutorial combo, absorb and wave one victory for 500 seeds', () => {
  for (let seed = 1; seed <= 500; seed++) expect(verifyTutorial(seed)).toBe(true)
})
it('meets the 500 paired seed campaign gates using only reducer actions', () => {
  const bots = simulate()
  console.info(
    '500 paired seeds, waves 1/5/10/15/20',
    bots.map((bot) => [bot.strategy, ...[1, 5, 10, 15, 20].map((w) => bot.wins[w])]),
  )
  expect(bots.map((bot) => bot.strategy)).toEqual(['tall', 'wide', 'random'])
  for (const bot of bots) {
    expect(bot.wins.every((w) => w >= 0 && w <= 500)).toBe(true)
    expect(bot.wins[1]).toBe(500)
    if (bot.strategy === 'random') expect(bot.wins[20]).toBeLessThan(25)
    else {
      expect(bot.wins[5]).toBeGreaterThanOrEqual(440)
      expect(bot.wins[20]).toBeGreaterThanOrEqual(175)
      expect(bot.wins[20]).toBeLessThanOrEqual(410)
    }
  }
})
it('tracks 30 runs and continues until the last permanent node', () => {
  const rows = progression()
  expect(rows[2].nodes).toBeGreaterThan(0)
  expect(rows[9].nodes).toBeLessThan(24)
  expect(rows[29].nodes).toBeGreaterThan(rows[9].nodes)
  expect(rows.every((r) => r.earned > 0 && r.balance >= 0)).toBe(true)
  expect(rows[rows.length - 1].nodes).toBe(24)
  const hours = (rows.reduce((sum, r) => sum + r.wave, 0) * 40) / 3600
  expect(hours).toBeGreaterThanOrEqual(15)
  expect(hours).toBeLessThanOrEqual(30)
})
