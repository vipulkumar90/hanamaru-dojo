import { describe, expect, it } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import { createElement } from 'react'
import { TrendChart } from '../components/TrendChart'
import { analyze } from './analyze'
import { average, gapCaption, gapSeries, pairedRows, scoreSeries, testUnion, trendDirection, type Point } from './compare'
import type { Template, Test } from './types'

const templates: Template[] = [5, 10].map((max, i) => ({ id: i + 1, name: 'Test', sections: [{ key: 'kanji', label: 'Kanji', max, items: 5, perItem: max / 5 }] }))
const test = (id: number, scores: Record<number, number>, templateId = 1): Test => ({
  id, date: `2026-12-${String(id).padStart(2, '0')}`, templateId, note: '',
  scores: Object.entries(scores).map(([studentId, value]) => ({ studentId: +studentId, sectionKey: 'kanji', value, detail: null })),
})
const point = (k: number, y: number): Point => ({ k, x: `2026-12-${String(k).padStart(2, '0')}`, y })

describe('testUnion', () => {
  it('includes disjoint tests even when the series have equal length', () => {
    const union = testUnion([{ points: [point(1, 10), point(3, 30)] }, { points: [point(2, 20), point(4, 40)] }])
    expect(union.map((p) => p.k)).toEqual([1, 2, 3, 4])
  })
  it('deduplicates IDs and orders same-day tests by ID rather than series length', () => {
    expect(testUnion([{ points: [{ ...point(3, 0), x: '2026-12-01' }, point(1, 0)] }, { points: [point(1, 0)] }]).map((p) => p.k)).toEqual([1, 3])
  })
  it('handles no points and empty series', () => {
    expect(testUnion([])).toEqual([])
    expect(testUnion([{ points: [] }])).toEqual([])
  })
  it('renders all disjoint chart markers within the plot', () => {
    const html = renderToStaticMarkup(createElement(TrendChart, {
      series: [
        { name: 'A', color: '#111', points: [point(1, 30), point(3, 60)] },
        { name: 'B', color: '#222', dashed: true, marker: 'square', points: [point(2, 20), point(4, 50)] },
      ], max: 100, label: 'Tests', bestMarkers: false,
    }))
    expect(html).not.toMatch(/NaN|Infinity/)
    expect(html).toContain('stroke-dasharray="3 6"')
    expect(html).toContain('<rect')
    const positions = [...html.matchAll(/(?:cx|<rect x)="([\d.-]+)"/g)].map((m) => +m[1])
    expect(positions).toHaveLength(4)
    expect(positions.every((x) => x >= 36 && x <= 321)).toBe(true)
  })
})

describe('scoreSeries', () => {
  const tests = [test(1, { 1: 4, 2: 0 }), test(2, { 2: 5 }), test(3, { 1: 4 }, 2)]
  const results = analyze(tests, templates, 1).results
  it('uses each test template maximum for totals and sections', () => {
    expect(scoreSeries(results, tests, templates).map((p) => p.y)).toEqual([80, 40])
    expect(scoreSeries(results, tests, templates, 'kanji').map((p) => p.y)).toEqual([80, 40])
  })
  it('preserves zero attendance scores and skips absence', () => {
    expect(scoreSeries(analyze(tests, templates, 2).results, tests, templates).map((p) => [p.k, p.y])).toEqual([[1, 0], [2, 100]])
    expect(scoreSeries(results, tests, templates).map((p) => p.k)).toEqual([1, 3])
  })
  it('supports raw points without changing historic totals', () => {
    expect(scoreSeries(results, tests, templates, 'total', false).map((p) => p.y)).toEqual([4, 4])
  })
  it('skips unknown or zero maximum sections instead of inventing zero scores', () => {
    expect(scoreSeries(results, tests, templates, 'speaking')).toEqual([])
    expect(scoreSeries(results, tests, [])).toEqual([])
    expect(scoreSeries(results, tests, [{ ...templates[0], sections: [{ ...templates[0].sections[0], max: 0 }] }])).toEqual([])
  })
  it('averages percentages over attended tests only', () => {
    expect(average(scoreSeries(results, tests, templates))).toBe(60)
    expect(average([])).toBeNull()
  })
})

describe('trendDirection', () => {
  it('requires 3 attended tests', () => {
    expect(trendDirection([])).toBeNull()
    expect(trendDirection([point(1, 10), point(3, 20)])).toBeNull()
  })
  it('uses only the latest 3 and inclusive +/-3 percentage point thresholds', () => {
    expect(trendDirection([point(1, 100), point(2, 40), point(3, 42), point(4, 43)])).toEqual({ direction: 'up', change: 3 })
    expect(trendDirection([point(1, 43), point(3, 42), point(4, 40)])).toEqual({ direction: 'down', change: -3 })
    expect(trendDirection([point(1, 40), point(3, 42), point(4, 42.9)])?.direction).toBe('flat')
  })
})

describe('gap series and progress', () => {
  it('pairs by test ID, excludes absence, and retains zero and negative gaps', () => {
    expect(gapSeries([point(1, 0), point(2, 40), point(3, 50)], [point(1, 0), point(3, 80), point(4, 70)])).toEqual([point(1, 0), point(3, -30)])
  })
  it('describes absolute gap changes, including a lead reversal', () => {
    expect(gapCaption([point(1, -30), point(2, -10)])).toBe('getting closer')
    expect(gapCaption([point(1, 10), point(2, -20)])).toBe('gap widening')
    expect(gapCaption([point(1, 10), point(2, -10)])).toBe('level')
    expect(gapCaption([point(1, 0)])).toBeNull()
  })
  it('lists all tests newest first, representing absence as null instead of zero', () => {
    const rows = pairedRows([test(1, {}), test(2, {}), test(3, {})], [point(1, 0), point(3, 30)], [point(2, 20), point(3, 40)])
    expect(rows.map((r) => [r.test.id, r.a, r.b, r.gap])).toEqual([[3, 30, 40, -10], [2, null, 20, null], [1, 0, null, null]])
    expect(rows[0].improvedMore).toBe('a')
    expect(rows[1].improvedMore).toBeNull()
  })
  it('compares progress against each own previous attendance, with equal changes tied', () => {
    const a = [point(1, 30), point(3, 50)]
    const b = [point(2, 20), point(3, 40)]
    expect(pairedRows([test(3, {})], a, b)[0].improvedMore).toBe('equal')
  })
  it('uses normalized progress even when raw points are displayed', () => {
    const rows = pairedRows([test(3, {})], [point(1, 4), point(3, 4)], [point(1, 2), point(3, 5)], [point(1, 80), point(3, 40)], [point(1, 40), point(3, 50)])
    expect(rows[0].improvedMore).toBe('b')
    expect(rows[0].gap).toBe(-1)
  })
})
