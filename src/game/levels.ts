export const TITLES = [
  ['見習い', 'Apprentice'],
  ['入門', 'Novice'],
  ['初級', 'Beginner'],
  ['修行', 'In Training'],
  ['初段', 'First Dan'],
  ['二段', 'Second Dan'],
  ['三段', 'Third Dan'],
  ['達人', 'Adept'],
  ['名人', 'Expert'],
  ['師範代', 'Assistant Master'],
  ['師範', 'Master'],
  ['達磨', 'Grandmaster'],
] as const

/** Total XP needed to reach `level` (level 1 = 0). */
export const xpForLevel = (level: number): number => Math.round(40 * Math.pow(level - 1, 1.5))

export type LevelInfo = {
  level: number
  title: string
  titleEn: string
  xp: number
  into: number
  span: number
  pct: number
}

export function levelFor(xp: number): LevelInfo {
  let level = 1
  while (level < TITLES.length && xp >= xpForLevel(level + 1)) level++
  const base = xpForLevel(level)
  const next = level < TITLES.length ? xpForLevel(level + 1) : base
  const span = next - base
  const into = xp - base
  return {
    level, title: TITLES[level - 1][0], titleEn: TITLES[level - 1][1], xp, into, span,
    pct: span ? Math.min(1, into / span) : 1,
  }
}
