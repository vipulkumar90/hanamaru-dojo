import { bonusLabel, errorText, sectionLabel, templateName, useLang } from '../i18n'
import { useEffect, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { api, DRAFT_KEY, today, useApp } from '../api'
import { ACHIEVEMENTS, analyze, partnerMap } from '../game/analyze'
import { levelFor } from '../game/levels'
import type { Section, Student, Template, Test } from '../game/types'
import { ScoreMarks } from '../components/ScoreMarks'
import { Stamp } from '../components/Stamp'

type Entry = { absent: boolean; items: Record<string, number[]> }
type Draft = { at: string; date: string; templateId: number; note: string; entries: Record<number, Entry> }

const blank = (tpl: Template): Record<string, number[]> =>
  Object.fromEntries(tpl.sections.map((s) => [s.key, Array<number>(s.items).fill(0)]))

// Spread a stored section total over items when no per-item detail was saved.
const spread = (s: Section, value: number, detail: number[] | null): number[] => {
  if (detail && detail.length === s.items) return detail
  let left = value
  return Array.from({ length: s.items }, () => { const v = Math.min(s.perItem, left); left -= v; return v })
}

function fromTest(t: Test, tpl: Template, students: Student[]): Draft {
  const entries: Record<number, Entry> = {}
  for (const st of students) {
    const rows = t.scores.filter((r) => r.studentId === st.id)
    entries[st.id] = {
      absent: rows.length === 0,
      items: Object.fromEntries(tpl.sections.map((s) => {
        const r = rows.find((x) => x.sectionKey === s.key)
        return [s.key, r ? spread(s, r.value, r.detail) : Array<number>(s.items).fill(0)]
      })),
    }
  }
  return { at: today(), date: t.date, templateId: t.templateId, note: t.note, entries }
}

const sum = (a: number[]) => a.reduce((n, x) => n + x, 0)

// Remount when switching between new and edit so stale edit data never lingers.
export default function Today() {
  const [params] = useSearchParams()
  return <TodayInner key={params.get('edit') ?? 'new'} />
}

function TodayInner() {
  const { t } = useLang()
  const { board, reload } = useApp()
  const [params, setParams] = useSearchParams()
  const editId = Number(params.get('edit')) || null
  const students = board.role === 'sensei' ? board.students : []
  const lastTpl = board.tests.length ? board.tests[board.tests.length - 1].templateId : board.templates[0]?.id

  const initial = (): Draft => {
    const editing = editId ? board.tests.find((t) => t.id === editId) : undefined
    if (editing) {
      const tpl = board.templates.find((t) => t.id === editing.templateId)
      if (tpl) return fromTest(editing, tpl, students)
    }
    try {
      const d = JSON.parse(localStorage.getItem(DRAFT_KEY) ?? 'null') as Draft | null
      if (!editId && d && d.at === today() && board.templates.some((t) => t.id === d.templateId) && students.every((s) => d.entries[s.id])) return { ...d, note: d.note ?? '' }
    } catch { /* ignore a corrupt draft */ }
    const tpl = board.templates.find((t) => t.id === lastTpl) ?? board.templates[0]
    return { at: today(), date: today(), templateId: tpl.id, note: '', entries: Object.fromEntries(students.map((s) => [s.id, { absent: false, items: blank(tpl) }])) }
  }
  const [draft, setDraft] = useState<Draft>(initial)
  const [saved, setSaved] = useState<{ testId: number; before: Board0 } | null>(null)
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)
  const tpl = board.templates.find((t) => t.id === draft.templateId)!

  useEffect(() => { if (!editId && !saved) localStorage.setItem(DRAFT_KEY, JSON.stringify(draft)) }, [draft, editId, saved])

  const total = (e: Entry) => sum(Object.values(e.items).map(sum))
  const max = tpl.sections.reduce((n, s) => n + s.max, 0)
  const setItems = (sid: number, key: string, v: number[]) =>
    setDraft((d) => ({ ...d, entries: { ...d.entries, [sid]: { ...d.entries[sid], items: { ...d.entries[sid].items, [key]: v } } } }))
  const setAbsent = (sid: number, absent: boolean) =>
    setDraft((d) => ({ ...d, entries: { ...d.entries, [sid]: { ...d.entries[sid], absent } } }))

  const changeTpl = (id: number) => {
    const next = board.templates.find((t) => t.id === id)!
    setDraft((d) => ({ ...d, templateId: id, entries: Object.fromEntries(students.map((s) => {
      const previous = d.entries[s.id]
      return [s.id, { ...previous, items: Object.fromEntries(next.sections.map((sec) => {
        const marks = previous.items[sec.key]
        return [sec.key, marks ? Array.from({ length: sec.items }, (_, i) => Math.min(sec.perItem, marks[i] ?? 0)) : Array<number>(sec.items).fill(0)]
      })) }]
    })) }))
  }

  const save = async () => {
    setBusy(true); setErr('')
    const scores = Object.fromEntries(students.filter((s) => !draft.entries[s.id].absent).map((s) => [
      s.id,
      Object.fromEntries(tpl.sections.map((sec) => [sec.key, { value: sum(draft.entries[s.id].items[sec.key]), detail: draft.entries[s.id].items[sec.key] }])),
    ]))
    try {
      const r = await api<{ id: number }>(editId ? `/api/tests/${editId}` : '/api/tests', { date: draft.date, templateId: draft.templateId, note: draft.note, scores }, editId ? 'PUT' : 'POST')
      const before = { tests: board.tests.filter((t) => t.id !== r.id), students }
      localStorage.removeItem(DRAFT_KEY)
      await reload()
      setSaved({ testId: r.id, before })
    } catch (e) { setErr((e as Error).message) }
    setBusy(false)
  }

  const anyPresent = students.some((s) => !draft.entries[s.id].absent)

  if (!students.length) return (
    <section className="empty">
      <h2>{t("Add your students first")}</h2>
      <p className="muted">{t("Each student gets a PIN to open their own board. You only do this once.")}</p>
      <p style={{ marginTop: 16 }}><Link className="btn stamp" to="/students" style={{ display: 'inline-block', textDecoration: 'none' }}>{t("Add students")}</Link></p>
    </section>
  )

  if (saved) return <Result testId={saved.testId} before={saved.before} onAgain={() => { if (editId) setParams({}); setSaved(null); setDraft({ at: today(), date: today(), templateId: draft.templateId, note: '', entries: Object.fromEntries(students.map((s) => [s.id, { absent: false, items: blank(tpl) }])) }) }} />

  return (
    <section className="scoring">
      <div className="head">
        <h1>{editId ? t('Edit test') : t("Today's test")}</h1>
        <div className="field">
          <label htmlFor="date">{t("Date")}</label>
          <input id="date" type="date" className="input" value={draft.date} onChange={(e) => setDraft({ ...draft, date: e.target.value })} />
          {board.templates.length > 1 && (
            <select aria-label={t('Test format')} className="input" value={draft.templateId} onChange={(e) => changeTpl(Number(e.target.value))}>
              {board.templates.map((template) => <option key={template.id} value={template.id}>{templateName(template.name)}</option>)}
            </select>
          )}
        </div>
      </div>
      <div className="entry">
        <header className="scoring-summary">
          {students.map((s) => {
            const e = draft.entries[s.id]
            return (
              <div key={s.id} className="scoring-student tint" style={{ ['--sc' as string]: s.color }}>
                <span className="student-chip" title={s.name}><i aria-hidden="true" /><span>{s.name}</span></span>
                <output className="num" aria-live="polite" aria-label={`${s.name}: ${e.absent ? t('absent') : `${total(e)} / ${max}`}`}>{e.absent ? '–' : total(e)}/{max}</output>
                <label className="absent"><input type="checkbox" aria-label={t('{name}: absent today', { name: s.name })} checked={e.absent} onChange={(ev) => setAbsent(s.id, ev.target.checked)} /> {t('Absent')}</label>
              </div>
            )
          })}
        </header>
        {tpl.sections.map((sec) => (
          <section key={sec.key} className="scoring-section" aria-labelledby={`scoring-${sec.key}`}>
            <h2 id={`scoring-${sec.key}`}>{sectionLabel(sec)}<span className="num muted">/ {sec.max}</span></h2>
            <div className="scoring-rows">
              {students.map((s) => {
                const e = draft.entries[s.id]
                return (
                  <div key={s.id} className="scoring-row tint" role="group" aria-label={s.name} data-absent={e.absent || undefined} style={{ ['--sc' as string]: s.color }}>
                    <span className="student-chip" title={s.name}><i aria-hidden="true" /><span>{s.name}</span></span>
                    <ScoreMarks studentName={s.name} section={sec} value={e.items[sec.key]} disabled={e.absent} onChange={(v) => setItems(s.id, sec.key, v)} />
                    <span className="section-score num">{e.absent ? '–' : sum(e.items[sec.key])}/{sec.max}</span>
                  </div>
                )
              })}
            </div>
          </section>
        ))}
      </div>
      <div className="field class-note">
        <label htmlFor="class-note">{t("Note for the class")}</label>
        <input id="class-note" className="input" type="text" maxLength={200} value={draft.note} onChange={(e) => setDraft({ ...draft, note: e.target.value })} />
      </div>
      <div className="savebar scoring-save">
        <button className="btn stamp" onClick={save} disabled={busy || !anyPresent}>{busy ? t('Saving…') : editId ? t('Save changes') : t('Save and stamp')}</button>
        {editId && <Link className="link" to="/history">{t("Cancel")}</Link>}
        <p className="err" role="alert">{errorText(err)}</p>
      </div>
      <p className="muted" style={{ marginTop: 8 }}>{t("Tap a circle to score it. Speaking circles go 0, 1, 2 points.")}</p>
    </section>
  )
}

type Board0 = { tests: Test[]; students: Student[] }

function Result({ testId, before, onAgain }: { testId: number; before: Board0; onAgain: () => void }) {
  const { t, lang } = useLang()
  const { board } = useApp()
  const names = Object.fromEntries(ACHIEVEMENTS.map((a) => [a.id, a]))
  const rows = useMemo(() => before.students.map((s) => {
    const a = analyze(board.tests, board.templates, s.id, partnerMap(board.tests, s.id))
    const r = a.results.find((x) => x.testId === testId)
    if (!r) return null
    const prev = analyze(before.tests, board.templates, s.id, partnerMap(before.tests, s.id))
    return { s, r, level: a.level, up: a.level.level > levelFor(prev.xp).level, won: a.earned.filter((e) => e.testId === testId).map((e) => names[e.id]) }
  }).filter((x) => x !== null), [board, before, testId]) // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <section>
      <div className="head"><h1>{t("Saved")}</h1></div>
      <div className="result">
        {rows.map(({ s, r, level, up, won }) => (
          <article key={s.id} className="who tint" style={{ ['--sc' as string]: s.color }}>
            <header><h2>{s.name}</h2><div className="total num">{r.total}<small> / {r.max}</small></div></header>
            <div style={{ display: 'flex', gap: 24, alignItems: 'center' }}>
              <div className="big-stamp">{r.stamp ? <Stamp kind={r.stamp} fresh /> : <p className="muted">{t("Keep going")}</p>}</div>
              <div style={{ flex: 1 }}>
                <p className="xpline num">+{r.xp} XP</p>
                {r.bonuses.map((b) => <div className="bonus" key={b.label}><span>{bonusLabel(b.label)}</span><span className="num">+{b.xp}</span></div>)}
              </div>
            </div>
            {up && <p className="xpline">{t('Level up: Lv {level} {title}', { level: level.level, title: lang === 'ja' ? level.title : level.titleEn })}</p>}
            {won.map((a) => <p key={a.id}><strong>{t('New: {name}', { name: t(a.name) })}</strong> <span className="muted">{t(a.desc)}</span></p>)}
          </article>
        ))}
      </div>
      <div className="savebar">
        <button className="btn quiet" onClick={onAgain}>{t("Enter another test")}</button>
        <Link className="link" to="/history">{t("See history")}</Link>
      </div>
    </section>
  )
}
