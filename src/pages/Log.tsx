import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { api, useApp } from '../api'
import { errorText, sectionLabel, templateName, useLang } from '../i18n'
import { testDiff, type AuditEntry, type AuditSnapshot, type TestSnapshot } from '../game/audit'

const asTest = (s: AuditSnapshot | null): TestSnapshot | null => s && 'template' in s ? s : null
type LogPage = { entries: AuditEntry[]; nextBefore: number | null }

function Details({ entry }: { entry: AuditEntry }) {
  const { t } = useLang()
  const before = asTest(entry.before)
  const after = asTest(entry.after)
  if ([entry.before, entry.after].some((s) => s && 'omitted' in s)) return <p>{t('This snapshot exceeded the size limit. Details are unavailable.')}</p>
  if (before || after) return <>
    <ul className="audit-diff">{testDiff(before, after).map((d, index) => <li key={index}>
      <strong>{d.student ? `${d.student} · ${sectionLabel(d.section!)}` : t(d.field)}</strong>
      {d.student && d.field === 'Answer details' && <> · {t('Answer details')}</>}
      <span className="audit-values"><span>{d.before ?? t('No value')}</span><span aria-hidden="true"> → </span><span className="sr">{t('changed to')} </span><span>{d.after ?? t('No value')}</span></span>
    </li>)}</ul>
    {entry.action !== 'test.edit' && (entry.action === 'test.delete' ? before : after)?.students.filter((s) => !s.scores.length).map((s) => <p key={s.id}>{s.name} · {t('absent')}</p>)}
  </>
  if (entry.after && 'name' in entry.after) return <dl className="audit-facts"><dt>{t('Name')}</dt><dd>{entry.after.name}</dd><dt>{t('Color')}</dt><dd>{entry.after.color}</dd></dl>
  return <p>{entry.action === 'student.pin_reset' ? t('Student PIN reset. No PIN values are recorded.') : t('Sensei PIN changed. No PIN values are recorded.')}</p>
}

function SenseiLog() {
  const { t, lang } = useLang()
  const [page, setPage] = useState<LogPage>({ entries: [], nextBefore: null })
  const [filter, setFilter] = useState<'All' | 'Edits' | 'Deletes'>('All')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  useEffect(() => {
    let active = true
    void api<LogPage>('/api/log?limit=200').then((result) => { if (active) setPage(result) }).catch((e: Error) => { if (active) setError(e.message) }).finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [])
  const load = async () => {
    setLoading(true); setError('')
    try {
      const result = await api<LogPage>(`/api/log?limit=200${page.nextBefore ? `&before=${page.nextBefore}` : ''}`)
      setPage((old) => ({ entries: [...old.entries, ...result.entries.filter((e) => !old.entries.some((o) => o.id === e.id))], nextBefore: result.nextBefore }))
    } catch (e) { setError((e as Error).message) }
    finally { setLoading(false) }
  }
  const entries = page.entries.filter((entry) => filter === 'All' || (filter === 'Deletes' ? entry.action === 'test.delete' : ['test.edit', 'student.pin_reset', 'sensei.pin_change'].includes(entry.action)))
  const time = new Intl.DateTimeFormat(lang, { dateStyle: 'medium', timeStyle: 'short' })
  return <section className="audit-log" aria-busy={loading}>
    <div className="head"><h1>{t('Change log')}</h1><Link className="link" to="/students">{t('Back to students')}</Link></div>
    <div className="seg" role="group" aria-label={t('Filter changes')}>{(['All', 'Edits', 'Deletes'] as const).map((f) => <button key={f} aria-pressed={filter === f} onClick={() => setFilter(f)}>{t(f)}</button>)}</div>
    {error && <p className="err" role="alert">{errorText(error)}</p>}
    {loading && <p role="status">{t('Loading…')}</p>}
    {!loading && !error && !entries.length && <p className="empty">{t(page.entries.length || page.nextBefore ? 'No matching changes loaded. Try another filter or load older entries.' : 'No changes recorded yet.')}</p>}
    <ol className="audit-list">{entries.map((entry) => {
      const action = entry.action.endsWith('.delete') ? 'Deleted' : entry.action.endsWith('.create') || entry.action === 'student.add' ? 'Created' : 'Edited'
      const snapshot = asTest(entry.after) ?? asTest(entry.before)
      const savedLabel = /^Test (\S+) \((.*)\)$/.exec(entry.label)
      const label = entry.entity === 'test' ? t('Test {date} ({name})', { date: snapshot?.date ?? savedLabel?.[1] ?? '', name: templateName(snapshot?.template.name ?? savedLabel?.[2] ?? '') }) : entry.entity === 'student' ? t('Student {name}', { name: entry.label.replace(/^Student /, '') }) : t('Sensei')
      const at = entry.at.replace(' ', 'T') + 'Z'
      return <li key={entry.id} className="audit-entry">
        <div className="audit-meta"><time dateTime={at}>{time.format(new Date(at))}</time><span className={`audit-action audit-${action.toLowerCase()}`}>{t(action)}</span></div>
        <h2>{label}</h2>
        <details><summary>{t('View details')}</summary><Details entry={entry} /></details>
      </li>
    })}</ol>
    {page.nextBefore && <button className="btn quiet" disabled={loading} onClick={() => void load()}>{t('Load older')}</button>}
    {error && !page.nextBefore && <button className="btn quiet" disabled={loading} onClick={() => void load()}>{t('Try again')}</button>}
  </section>
}

export default function Log() {
  const { board } = useApp()
  return board.role === 'sensei' ? <SenseiLog /> : null
}
