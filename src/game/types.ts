export type Section = { key: string; label: string; max: number; items: number; perItem: number }
export type Template = { id: number; name: string; sections: Section[] }
export type Student = { id: number; name: string; color: string }
export type ScoreRow = { studentId: number; sectionKey: string; value: number; detail: number[] | null }
export type Test = { id: number; date: string; templateId: number; note: string; scores: ScoreRow[] }
export type Peer = Student & { totals: { testId: number; date: string; total: number }[]; xp: number; level: number }
export type Board =
  | { role: 'sensei'; students: Student[]; templates: Template[]; tests: Test[] }
  | { role: 'student'; me: Student; templates: Template[]; tests: Test[]; peers: Peer[] }
export type SaveBody = {
  date: string
  templateId: number
  note?: string
  scores: Record<string, Record<string, { value: number; detail?: number[] }>>
}
