import type { TestResult } from './analyze'
import type { Template, Test } from './types'

export type Point = { k: number; x: string; y: number }
export type Direction = 'up' | 'flat' | 'down'

/** Date, then test ID keeps separate tests on the same day in a stable order. */
export function testUnion(series: { points: Point[] }[]): Point[] {
  const points = new Map<number, Point>()
  for (const s of series) for (const p of s.points) points.set(p.k, p)
  return [...points.values()].sort((a, b) => a.x.localeCompare(b.x) || a.k - b.k)
}

/** Missing attendance/sections stay missing; every denominator belongs to that test. */
export function scoreSeries(results: TestResult[], tests: Test[], templates: Template[], key = 'total', percent = true): Point[] {
  return results.flatMap((r) => {
    const test = tests.find((t) => t.id === r.testId)
    const tpl = templates.find((t) => t.id === test?.templateId)
    const max = key === 'total' ? tpl?.sections.reduce((n, s) => n + s.max, 0) : tpl?.sections.find((s) => s.key === key)?.max
    const value = key === 'total' ? r.total : r.sections[key]
    if (value === undefined || !max) return []
    return [{ k: r.testId, x: r.date, y: percent ? value / max * 100 : value }]
  }).sort((a, b) => a.x.localeCompare(b.x) || a.k - b.k)
}

export function trendDirection(points: Point[]): { direction: Direction; change: number } | null {
  if (points.length < 3) return null
  const last = points.slice(-3)
  const change = last[2].y - last[0].y
  return { direction: change >= 3 - 1e-9 ? 'up' : change <= -3 + 1e-9 ? 'down' : 'flat', change }
}

export function gapSeries(a: Point[], b: Point[]): Point[] {
  const other = new Map(b.map((p) => [p.k, p.y]))
  return a.filter((p) => other.has(p.k)).map((p) => ({ ...p, y: p.y - other.get(p.k)! }))
}

export function gapCaption(points: Point[]): 'getting closer' | 'gap widening' | 'level' | null {
  if (points.length < 2) return null
  const change = Math.abs(points.at(-1)!.y) - Math.abs(points[0].y)
  return Math.abs(change) < 0.01 ? 'level' : change < 0 ? 'getting closer' : 'gap widening'
}

export function pairedRows(tests: Test[], a: Point[], b: Point[], progressA = a, progressB = b) {
  const values = [a, b].map((points) => new Map(points.map((p) => [p.k, p.y])))
  const progress = [progressA, progressB].map((points) => new Map(points.map((p, i) => [p.k, i ? p.y - points[i - 1].y : null])))
  return [...tests].sort((x, y) => y.date.localeCompare(x.date) || y.id - x.id).map((t) => {
    const first = values[0].get(t.id) ?? null
    const second = values[1].get(t.id) ?? null
    const changes = progress.map((p) => p.get(t.id) ?? null)
    const improvedMore = changes[0] === null || changes[1] === null ? null
      : Math.abs(changes[0] - changes[1]) < 0.01 ? 'equal'
      : changes[0] > changes[1] ? 'a' : 'b'
    return { test: t, a: first, b: second, gap: first === null || second === null ? null : first - second, improvedMore }
  })
}

export const average = (points: Point[]) => points.length ? points.reduce((sum, p) => sum + p.y, 0) / points.length : null
export const formatScore = (n: number) => Number(n.toFixed(1)).toString()
