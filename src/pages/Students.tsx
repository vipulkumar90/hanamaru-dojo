import { errorText, useLang } from '../i18n'
import { useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { api, useApp } from '../api'
import { analyze } from '../game/analyze'
import { formatScore, scoreSeries, testUnion, type Point } from '../game/compare'

function Sparkline({ points, tests }: { points: Point[]; tests: Point[] }) {
  const domain = testUnion([{ points: tests }])
  const x = (k: number) => domain.length < 2 ? 48 : 4 + domain.findIndex((p) => p.k === k) / (domain.length - 1) * 88
  const y = (n: number) => 32 - n / 100 * 28
  return <svg className="student-sparkline" viewBox="0 0 96 36" aria-hidden="true">
    <path d="M4 32H92" stroke="var(--rule)" />
    {points.length > 1 && <polyline points={points.map((p) => `${x(p.k)},${y(p.y)}`).join(' ')} stroke="currentColor" strokeWidth="2" fill="none" />}
    {points.map((p) => <circle key={p.k} cx={x(p.k)} cy={y(p.y)} r="2.5" fill="currentColor" />)}
  </svg>
}

export default function Students() {
  const { t } = useLang()
  const { board, reload, signOut } = useApp()
  const [name, setName] = useState('')
  const [shown, setShown] = useState<{ name: string; pin: string } | null>(null)
  const [err, setErr] = useState('')
  const [cur, setCur] = useState('')
  const [next, setNext] = useState('')
  const [msg, setMsg] = useState('')
  if (board.role !== 'sensei') return null

  const add = async (e: FormEvent) => {
    e.preventDefault(); setErr('')
    try {
      const r = await api<{ pin: string }>('/api/students', { name })
      setShown({ name, pin: r.pin }); setName(''); await reload()
    } catch (x) { setErr((x as Error).message) }
  }
  const reset = async (id: number, n: string) => {
    setErr('')
    try {
    const r = await api<{ pin: string }>(`/api/students/${id}/pin`, {})
    setShown({ name: n, pin: r.pin })
    } catch (e) { setErr((e as Error).message) }
  }
  const changePin = async (e: FormEvent) => {
    e.preventDefault(); setMsg('')
    try { await api('/api/pin', { current: cur, next }); setMsg('PIN changed.'); setCur(''); setNext('') }
    catch (x) { setMsg((x as Error).message) }
  }
  const digits = (v: string) => v.replace(/\D/g, '').slice(0, 12)
  const share = async (n: string, pin: string) => {
    const text = `${t('Your Hanamaru Dojo PIN, {name}: {pin}', { name: n, pin })}\n${location.origin}`
    try {
      if (navigator.share) await navigator.share({ text })
      else await navigator.clipboard.writeText(text)
    } catch (e) { if ((e as Error).name !== 'AbortError') setErr((e as Error).message) }
  }

  return (
    <section>
      <div className="head"><h1>{t("Students")}</h1><Link className="link" to="/log">{t('Change log')}</Link></div>
      {shown && (
        <div className="section" role="status">
          <p>{t('PIN for {name}. It is shown only now, so share it before leaving this screen.', { name: shown.name })}</p>
          <p style={{ margin: '12px 0' }}><span className="pinbox num">{shown.pin}</span></p>
          <div className="acts"><button className="btn" onClick={() => share(shown.name, shown.pin)}>{t("Share PIN")}</button><button className="link" onClick={() => setShown(null)}>{t("Done")}</button></div>
        </div>
      )}
      {board.students.length === 0 && <div className="empty"><h2>{t('Add your students first')}</h2><p className="muted">{t('Each student gets a PIN to open their own board. You only do this once.')}</p></div>}
      {board.students.length === 1 && <div className="empty"><h2>{t('One student is ready')}</h2><p className="muted">{t('Add the second student to see their progress side by side.')}</p></div>}
      <div className="list">
        {board.students.map((s) => {
          const points = scoreSeries(analyze(board.tests, board.templates, s.id).results, board.tests, board.templates)
          return (
            <div className="item tint" key={s.id} style={{ ['--sc' as string]: s.color }}>
              <h3 style={{ color: 'var(--c)' }}>{s.name}</h3>
              <div className="acts">
                <Link className="student-compare link" to="/compare" aria-label={points.length ? t('Compare {name}, latest {score}%', { name: s.name, score: formatScore(points.at(-1)!.y) }) : t('Compare {name}, no scores yet', { name: s.name })}>
                  <Sparkline points={points} tests={board.tests.map((t) => ({ k: t.id, x: t.date, y: 0 }))} />
                  <span>{t("Compare")}</span>
                </Link>
                <Link className="link" to={`/student/${s.id}`}>{t("Open board")}</Link>
                <button className="link" onClick={() => reset(s.id, s.name)}>{t("New PIN")}</button>
              </div>
            </div>
          )
        })}
      </div>
      <div className="forms">
        <form onSubmit={add}>
          <div className="field"><label htmlFor="nm">{t("Add a student")}</label><input id="nm" className="input" value={name} onChange={(e) => setName(e.target.value)} maxLength={40} /></div>
          <button className="btn" disabled={!name.trim()}>{t("Add and make PIN")}</button>
          <p className="err" role="alert">{errorText(err)}</p>
        </form>
        <form onSubmit={changePin}>
          <div className="field"><label htmlFor="cur">{t("Your current PIN")}</label><input id="cur" className="input" type="password" inputMode="numeric" value={cur} onChange={(e) => setCur(digits(e.target.value))} /></div>
          <div className="field"><label htmlFor="nx">{t('New PIN entry')}</label><input id="nx" className="input" type="password" inputMode="numeric" value={next} onChange={(e) => setNext(digits(e.target.value))} /></div>
          <button className="btn quiet" disabled={next.length < 6 || cur.length < 6}>{t("Change my PIN")}</button>
          <p role="status" className="muted">{msg === 'PIN changed.' ? t('PIN changed.') : errorText(msg)}</p>
        </form>
        <div><button className="btn quiet" onClick={signOut}>{t("Sign out")}</button></div>
      </div>
    </section>
  )
}
