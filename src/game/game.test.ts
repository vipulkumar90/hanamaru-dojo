import { describe, expect, it } from 'vitest'
import { analyze, stampFor, totalsOf } from './analyze'
import { levelFor, xpForLevel } from './levels'
import type { Template, Test } from './types'

const tpl: Template = {
  id: 1,
  name: 'T',
  sections: [
    { key: 'a', label: 'A', max: 5, items: 5, perItem: 1 },
    { key: 'b', label: 'B', max: 10, items: 5, perItem: 2 },
  ],
}
const mk = (id: number, date: string, scores: Record<number, [number, number]>): Test => ({
  id, date, templateId: 1, note: '',
  scores: Object.entries(scores).flatMap(([sid, [a, b]]) => [
    { studentId: +sid, sectionKey: 'a', value: a, detail: null },
    { studentId: +sid, sectionKey: 'b', value: b, detail: null },
  ]),
})

describe('levels', () => {
  it('curve is monotonic, level 1 at 0 xp', () => {
    expect(xpForLevel(1)).toBe(0)
    for (let n = 2; n < 12; n++) expect(xpForLevel(n + 1)).toBeGreaterThan(xpForLevel(n))
    expect(levelFor(0).level).toBe(1)
    expect(levelFor(xpForLevel(5)).level).toBe(5)
    expect(levelFor(xpForLevel(5) - 1).level).toBe(4)
    expect(levelFor(1e9).level).toBe(12)
    expect(levelFor(1e9).pct).toBe(1)
  })
})

describe('stamps', () => {
  it('thresholds', () => {
    expect(stampFor(18, 20)).toBe('hanamaru')
    expect(stampFor(14, 20)).toBe('nijumaru')
    expect(stampFor(10, 20)).toBe('maru')
    expect(stampFor(9, 20)).toBeNull()
  })
})

describe('analyze', () => {
  const tests = [mk(1, '2026-12-01', { 1: [3, 4], 2: [4, 8] }), mk(2, '2026-12-08', { 1: [5, 10], 2: [2, 6] })]
  it('awards xp and bonuses', () => {
    const v = analyze(tests, [tpl], 1, totalsOf(tests, 2))
    expect(v.results.map((r) => r.total)).toEqual([7, 15])
    // test 2: 15 + 2 perfect sections(10) + PB(10) + improvement(min(10,16)=10) + beat partner(3) + 2-streak(2)
    expect(v.results[1].xp).toBe(15 + 10 + 10 + 10 + 3 + 2)
    expect(v.earned.map((e) => e.id)).toEqual(expect.arrayContaining(['first', 'sweep', 'flawless', 'pb', 'win']))
  })
  it('first test has no PB or improvement bonus; partner loss gives no win', () => {
    const v = analyze(tests, [tpl], 2, totalsOf(tests, 1))
    expect(v.results[0].bonuses.map((b) => b.label)).toEqual(['Beat partner'])
    expect(v.earned.some((e) => e.id === 'win')).toBe(true) // won test 1 (12 > 7)
    expect(v.results[1].bonuses.some((b) => b.label === 'Beat partner')).toBe(false)
  })
  it('skips absent tests and resets streak', () => {
    const t = [mk(1, '2026-12-01', { 1: [1, 1] }), mk(2, '2026-12-08', { 2: [1, 1] }), mk(3, '2026-12-15', { 1: [1, 1] })]
    const v = analyze(t, [tpl], 1)
    expect(v.results).toHaveLength(2)
    expect(v.results[1].bonuses.some((b) => b.label.includes('streak'))).toBe(false)
  })
})
