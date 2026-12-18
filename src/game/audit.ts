import type { ScoreRow, Student, Template, Test } from './types'

export type TestSnapshot = {
  date: string
  template: Template
  note: string
  students: { id: number; name: string; scores: Omit<ScoreRow, 'studentId'>[] }[]
}
export type OmittedSnapshot = { omitted: true; reason: 'size_limit'; bytes: number }
export type AuditSnapshot = TestSnapshot | { name: string; color: string } | OmittedSnapshot
export type AuditAction = 'test.create' | 'test.edit' | 'test.delete' | 'student.add' | 'student.pin_reset' | 'sensei.pin_change'
export type AuditEntry = {
  id: number; at: string; actor: string; action: AuditAction; entity: string
  entity_id: number | null; label: string; before: AuditSnapshot | null; after: AuditSnapshot | null
}

// Explicit allowlists keep credentials and future private fields out of snapshots.
export function studentSnapshot(student: Pick<Student, 'name' | 'color'>) {
  return { name: student.name, color: student.color }
}

export function testSnapshot(test: Test, template: Template, students: Pick<Student, 'id' | 'name'>[]): TestSnapshot {
  const ids = [...new Set([...students.map((s) => s.id), ...test.scores.map((s) => s.studentId)])].sort((a, b) => a - b)
  return {
    date: test.date,
    template: { id: template.id, name: template.name, sections: template.sections.map(({ key, label, max, items, perItem }) => ({ key, label, max, items, perItem })) },
    note: test.note,
    students: ids.map((id) => ({
      id, name: students.find((s) => s.id === id)?.name ?? `#${id}`,
      scores: test.scores.filter((s) => s.studentId === id).sort((a, b) => a.sectionKey.localeCompare(b.sectionKey)).map(({ sectionKey, value, detail }) => ({ sectionKey, value, detail: detail ? [...detail] : null })),
    })),
  }
}

export const snapshotsEqual = (a: TestSnapshot, b: TestSnapshot) => JSON.stringify(a) === JSON.stringify(b)
export const MAX_SNAPSHOT_BYTES = 256 * 1024
export function snapshotJson(snapshot: AuditSnapshot | null): string | null {
  if (snapshot === null) return null
  const json = JSON.stringify(snapshot)
  const bytes = new TextEncoder().encode(json).length
  // Never truncate JSON or silently save a partial reconstruction.
  return bytes <= MAX_SNAPSHOT_BYTES ? json : JSON.stringify({ omitted: true, reason: 'size_limit', bytes } satisfies OmittedSnapshot)
}

export type TestDiff = { field: 'Date' | 'Test format' | 'Note for the class' | 'Score' | 'Answer details'; student?: string; section?: { key: string; label: string }; before: string | null; after: string | null }
export function testDiff(before: TestSnapshot | null, after: TestSnapshot | null): TestDiff[] {
  const changes: TestDiff[] = []
  for (const [field, a, b] of [
    ['Date', before?.date, after?.date], ['Test format', before?.template.name, after?.template.name], ['Note for the class', before?.note, after?.note],
  ] as const) if (a !== b) changes.push({ field, before: a ?? null, after: b ?? null })
  const ids = [...new Set([...(before?.students ?? []).map((s) => s.id), ...(after?.students ?? []).map((s) => s.id)])]
  for (const id of ids) {
    const a = before?.students.find((s) => s.id === id)
    const b = after?.students.find((s) => s.id === id)
    const keys = [...new Set([...(a?.scores ?? []).map((s) => s.sectionKey), ...(b?.scores ?? []).map((s) => s.sectionKey)])]
    for (const key of keys) {
      const old = a?.scores.find((s) => s.sectionKey === key)
      const next = b?.scores.find((s) => s.sectionKey === key)
      const section = after?.template.sections.find((s) => s.key === key) ?? before?.template.sections.find((s) => s.key === key) ?? { key, label: key }
      const base = { student: b?.name ?? a?.name, section }
      if (old?.value !== next?.value) changes.push({ ...base, field: 'Score', before: old ? String(old.value) : null, after: next ? String(next.value) : null })
      if (JSON.stringify(old?.detail ?? null) !== JSON.stringify(next?.detail ?? null)) changes.push({ ...base, field: 'Answer details', before: old?.detail?.join(', ') ?? null, after: next?.detail?.join(', ') ?? null })
    }
  }
  return changes
}
