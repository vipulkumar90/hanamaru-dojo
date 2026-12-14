import type { Template, Test } from './types'
import { levelFor, type LevelInfo } from './levels'

export type Stamp = 'hanamaru' | 'nijumaru' | 'maru' | null
export type TestResult = {
  testId: number
  date: string
  sections: Record<string, number>
  total: number
  max: number
  xp: number
  bonuses: { label: string; xp: number }[]
  stamp: Stamp
  partnerTotal?: number
}
export type Earned = { id: string; testId: number; date: string }
export type Analysis = { results: TestResult[]; xp: number; level: LevelInfo; earned: Earned[] }

export const ACHIEVEMENTS = [
  { id: 'first', jp: '初回', name: 'First Steps', desc: 'Complete your first test' },
  { id: 'sweep', jp: '満点', name: 'Section Sweep', desc: 'Full marks in any section' },
  { id: 'flawless', jp: '完璧', name: 'Flawless', desc: 'Perfect score on a whole test' },
  { id: 'allround', jp: '万能', name: 'All-Rounder', desc: 'Score 70%+ in every section' },
  { id: 'pb', jp: '最高', name: 'Personal Best', desc: 'Beat your own highest total' },
  { id: 'climb3', jp: '上昇', name: 'On the Rise', desc: 'Improve three tests in a row' },
  { id: 'comeback', jp: '逆転', name: 'Comeback', desc: 'Gain 3+ points right after a drop' },
  { id: 'win', jp: '勝利', name: 'Friendly Win', desc: 'Outscore your partner in a test' },
  { id: 'tie', jp: '分け', name: 'Dead Heat', desc: 'Tie with your partner' },
  { id: 'streak3', jp: '皆勤', name: 'Regular', desc: 'Attend three tests in a row' },
  { id: 'tests5', jp: '五回', name: 'Five Tests', desc: 'Complete 5 tests' },
  { id: 'tests10', jp: '十回', name: 'Ten Tests', desc: 'Complete 10 tests' },
] as const

export const stampFor = (total: number, max: number): Stamp =>
  !max ? null : total / max >= 0.9 ? 'hanamaru' : total / max >= 0.7 ? 'nijumaru' : total / max >= 0.5 ? 'maru' : null

/** Best score a partner got in a given test, for beat-partner bonuses. */
export type PartnerTotals = Map<number, number>

export function analyze(
  tests: Test[],
  templates: Template[],
  studentId: number,
  partners: PartnerTotals = new Map(),
): Analysis {
  const ordered = [...tests].sort((a, b) => a.date.localeCompare(b.date) || a.id - b.id)
  const results: TestResult[] = []
  const earned: Earned[] = []
  const have = new Set<string>()
  const award = (id: string, r: { testId: number; date: string }) => {
    if (!have.has(id)) {
      have.add(id)
      earned.push({ id, testId: r.testId, date: r.date })
    }
  }
  let xp = 0
  let best = -1
  let climbs = 0
  let dropped = false
  let attendedRun = 0
  for (const t of ordered) {
    const mine = t.scores.filter((s) => s.studentId === studentId)
    if (!mine.length) {
      attendedRun = 0
      continue
    }
    const tpl = templates.find((x) => x.id === t.templateId)
    const sections: Record<string, number> = {}
    for (const s of mine) sections[s.sectionKey] = s.value
    const total = mine.reduce((n, s) => n + s.value, 0)
    const max = tpl ? tpl.sections.reduce((n, s) => n + s.max, 0) : total
    const prev = results[results.length - 1]
    const partnerTotal = partners.get(t.id)
    const bonuses: { label: string; xp: number }[] = []
    const add = (label: string, v: number) => bonuses.push({ label, xp: v })

    const perfect = tpl ? tpl.sections.filter((s) => sections[s.key] === s.max).length : 0
    if (perfect) add(`${perfect} perfect section${perfect > 1 ? 's' : ''}`, perfect * 5)
    if (best >= 0 && total > best) add('Personal best', 10)
    if (prev && total > prev.total) add('Beat last time', Math.min(10, 2 * (total - prev.total)))
    if (partnerTotal !== undefined && total > partnerTotal) add('Beat partner', 3)
    attendedRun++
    if (attendedRun > 1) add(`${attendedRun}-test streak`, Math.min(3, attendedRun - 1) * 2)

    const gained = total + bonuses.reduce((n, b) => n + b.xp, 0)
    xp += gained
    const r: TestResult = { testId: t.id, date: t.date, sections, total, max, xp: gained, bonuses, stamp: stampFor(total, max), partnerTotal }

    award('first', r)
    if (perfect) award('sweep', r)
    if (max && total === max) award('flawless', r)
    if (tpl && tpl.sections.every((s) => (sections[s.key] ?? 0) / s.max >= 0.7)) award('allround', r)
    if (best >= 0 && total > best) award('pb', r)
    if (prev && total > prev.total) {
      climbs++
      if (climbs >= 3) award('climb3', r)
      if (dropped && total - prev.total >= 3) award('comeback', r)
      dropped = false
    } else if (prev) {
      climbs = 0
      dropped = total < prev.total
    }
    if (partnerTotal !== undefined) award(total > partnerTotal ? 'win' : total === partnerTotal ? 'tie' : '', r)
    if (attendedRun >= 3) award('streak3', r)
    results.push(r)
    if (results.length >= 5) award('tests5', r)
    if (results.length >= 10) award('tests10', r)
    best = Math.max(best, total)
  }
  have.delete('')
  return { results, xp, level: levelFor(xp), earned: earned.filter((e) => e.id !== '') }
}

/** Per-test totals for one student, e.g. a partner's, from full (sensei) data. */
export const totalsOf = (tests: Test[], studentId: number): PartnerTotals =>
  new Map(
    tests.flatMap((t) => {
      const m = t.scores.filter((s) => s.studentId === studentId)
      return m.length ? [[t.id, m.reduce((n, s) => n + s.value, 0)] as [number, number]] : []
    }),
  )

/** For each test, the best total among all students other than `studentId`. */
export const partnerMap = (tests: Test[], studentId: number): PartnerTotals => {
  const out: PartnerTotals = new Map()
  for (const t of tests) {
    const by = new Map<number, number>()
    for (const s of t.scores) if (s.studentId !== studentId) by.set(s.studentId, (by.get(s.studentId) ?? 0) + s.value)
    if (by.size) out.set(t.id, Math.max(...by.values()))
  }
  return out
}
