import type { GameState } from '../core'
const day = 86400000
export type Milestones = { installedAt: number; lastReviewPrompt: number; bestWave: number }
export function shouldReview(
  meta: Milestones,
  before: GameState,
  after: GameState,
  now: number,
  elapsed: number,
) {
  if (
    before.practice ||
    after.practice ||
    after.phase === 'combat' ||
    after.phase === 'defeat' ||
    elapsed < 300000 ||
    now - meta.installedAt < 3 * day ||
    (meta.lastReviewPrompt && now - meta.lastReviewPrompt < 30 * day)
  )
    return false
  const firstBoss = ['ram', 'sovereign'].some(
    (id) => !before.meta.achievements.includes(id) && after.meta.achievements.includes(id),
  )
  return (
    firstBoss ||
    (after.meta.codex.length >= 10 && after.meta.codex.length > before.meta.codex.length)
  )
}
