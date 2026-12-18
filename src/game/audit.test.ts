import { describe, expect, it } from 'vitest'
import { MAX_SNAPSHOT_BYTES, snapshotJson, snapshotsEqual, studentSnapshot, testDiff, testSnapshot } from './audit'
import type { Template, Test } from './types'

const template: Template = { id: 1, name: 'Vocabulary Test', sections: [{ key: 'kanji', label: 'Kanji', max: 5, items: 5, perItem: 1 }] }
const students = [{ id: 1, name: 'Yahui' }, { id: 2, name: 'Ren' }]
const test: Test = { id: 9, date: '2026-12-14', templateId: 1, note: 'Practice', scores: [{ studentId: 1, sectionKey: 'kanji', value: 3, detail: [1, 1, 1, 0, 0] }] }
const snapshot = () => testSnapshot(test, template, students)

describe('audit snapshots and readable diffs', () => {
  it('reports only one changed score', () => {
    const before = snapshot()
    const after = testSnapshot({ ...test, scores: [{ ...test.scores[0], value: 4 }] }, template, students)
    expect(snapshotsEqual(before, after)).toBe(false)
    expect(testDiff(before, after)).toEqual([{ field: 'Score', student: 'Yahui', section: template.sections[0], before: '3', after: '4' }])
  })
  it('skips unchanged snapshots even if student/score input order differs', () => {
    const before = snapshot()
    const after = testSnapshot({ ...test, scores: [...test.scores].reverse() }, template, [...students].reverse())
    expect(snapshotsEqual(before, after)).toBe(true)
    expect(testDiff(before, after)).toEqual([])
  })
  it('retains complete delete information, names, section metadata and answer details', () => {
    const before = snapshot()
    expect(before).toEqual({ date: test.date, template, note: test.note, students: [{ id: 1, name: 'Yahui', scores: [{ sectionKey: 'kanji', value: 3, detail: [1, 1, 1, 0, 0] }] }, { id: 2, name: 'Ren', scores: [] }] })
    expect(testDiff(before, null)).toContainEqual(expect.objectContaining({ student: 'Yahui', before: '3', after: null }))
    expect(testDiff(before, null)).toContainEqual(expect.objectContaining({ field: 'Answer details', before: '1, 1, 1, 0, 0', after: null }))
  })
  it('never includes a PIN or hash in a student-add snapshot', () => {
    const student = { name: 'Yahui', color: '#123456', pin: '123456', pin_hmac: 'secret', hash: 'secret' }
    expect(studentSnapshot(student)).toEqual({ name: 'Yahui', color: '#123456' })
  })
  it('retains absent students and handles missing student records without losing scores', () => {
    expect(snapshot().students[1]).toEqual({ id: 2, name: 'Ren', scores: [] })
    expect(testSnapshot(test, template, []).students[0]).toMatchObject({ id: 1, name: '#1', scores: [{ sectionKey: 'kanji', value: 3 }] })
    const absent = testSnapshot({ ...test, scores: [] }, template, students)
    expect(testDiff(snapshot(), absent)).toContainEqual(expect.objectContaining({ student: 'Yahui', before: '3', after: null }))
  })
  it('detects answer-level edits even when totals are unchanged', () => {
    const after = testSnapshot({ ...test, scores: [{ ...test.scores[0], detail: [0, 1, 1, 1, 0] }] }, template, students)
    expect(snapshotsEqual(snapshot(), after)).toBe(false)
    expect(testDiff(snapshot(), after)).toEqual([expect.objectContaining({ field: 'Answer details' })])
  })
  it('limits UTF-8 JSON bytes and emits an explicit valid omission marker', () => {
    expect(snapshotJson(snapshot())).toBe(JSON.stringify(snapshot()))
    const large = { ...snapshot(), note: '漢'.repeat(MAX_SNAPSHOT_BYTES) }
    const encoded = snapshotJson(large)!
    expect(new TextEncoder().encode(encoded).length).toBeLessThan(MAX_SNAPSHOT_BYTES)
    expect(JSON.parse(encoded)).toEqual({ omitted: true, reason: 'size_limit', bytes: new TextEncoder().encode(JSON.stringify(large)).length })
    expect(snapshotJson(null)).toBe(null)
  })
})
