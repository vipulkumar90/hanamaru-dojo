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
    const r = await api<{ pin: string }>(`/api/students/${id}/pin`, {})
    setShown({ name: n, pin: r.pin })
  }
  const changePin = async (e: FormEvent) => {
    e.preventDefault(); setMsg('')
    try { await api('/api/pin', { current: cur, next }); setMsg('PIN changed.'); setCur(''); setNext('') }
    catch (x) { setMsg((x as Error).message) }
  }
  const digits = (v: string) => v.replace(/\D/g, '').slice(0, 12)
  const share = async (n: string, pin: string) => {
    const text = `Your Hanamaru Dojo PIN, ${n}: ${pin}\n${location.origin}`
    if (navigator.share) await navigator.share({ text }).catch(() => undefined)
    else await navigator.clipboard.writeText(text)
  }

  return (
    <section>
      <div className="head"><h1>Students</h1></div>
      {shown && (
        <div className="section" role="status">
          <p>PIN for <strong>{shown.name}</strong>. It is shown only now, so share it before leaving this screen.</p>
          <p style={{ margin: '12px 0' }}><span className="pinbox num">{shown.pin}</span></p>
          <div className="acts"><button className="btn" onClick={() => share(shown.name, shown.pin)}>Share PIN</button><button className="link" onClick={() => setShown(null)}>Done</button></div>
        </div>
      )}
      <div className="list">
        {board.students.map((s) => {
          const points = scoreSeries(analyze(board.tests, board.templates, s.id).results, board.tests, board.templates)
          return (
            <div className="item tint" key={s.id} style={{ ['--sc' as string]: s.color }}>
              <h3 style={{ color: 'var(--c)' }}>{s.name}</h3>
              <div className="acts">
                <Link className="student-compare link" to="/compare" aria-label={`Compare ${s.name}'s progress${points.length ? `, latest ${formatScore(points.at(-1)!.y)} percent` : ', no scores yet'}`}>
                  <Sparkline points={points} tests={board.tests.map((t) => ({ k: t.id, x: t.date, y: 0 }))} />
                  <span>Compare</span>
                </Link>
                <Link className="link" to={`/student/${s.id}`}>Open board</Link>
                <button className="link" onClick={() => reset(s.id, s.name)}>New PIN</button>
              </div>
            </div>
          )
        })}
      </div>
      <div className="forms">
        <form onSubmit={add}>
          <div className="field"><label htmlFor="nm">Add a student</label><input id="nm" className="input" value={name} onChange={(e) => setName(e.target.value)} maxLength={40} /></div>
          <button className="btn" disabled={!name.trim()}>Add and make PIN</button>
          <p className="err" role="alert">{err}</p>
        </form>
        <form onSubmit={changePin}>
          <div className="field"><label htmlFor="cur">Your current PIN</label><input id="cur" className="input" type="password" inputMode="numeric" value={cur} onChange={(e) => setCur(digits(e.target.value))} /></div>
          <div className="field"><label htmlFor="nx">New PIN</label><input id="nx" className="input" type="password" inputMode="numeric" value={next} onChange={(e) => setNext(digits(e.target.value))} /></div>
          <button className="btn quiet" disabled={next.length < 6 || cur.length < 6}>Change my PIN</button>
          <p role="status" className="muted">{msg}</p>
        </form>
        <div><button className="btn quiet" onClick={signOut}>Sign out</button></div>
      </div>
    </section>
  )
}
