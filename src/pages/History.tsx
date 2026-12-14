import { useState } from 'react'
import { Link } from 'react-router-dom'
import { api, useApp } from '../api'

export default function History() {
  const { board, reload } = useApp()
  const [arm, setArm] = useState<number | null>(null)
  if (board.role !== 'sensei') return null
  const tests = [...board.tests].reverse()
  const del = async (id: number) => { await api(`/api/tests/${id}`, undefined, 'DELETE'); setArm(null); await reload() }

  if (!tests.length) return (
    <section className="empty"><h2>No tests yet</h2><p className="muted">Scores you save on the Today screen appear here, where you can fix or delete them.</p></section>
  )
  return (
    <section>
      <div className="head"><h1>History</h1></div>
      <div className="list">
        {tests.map((t) => {
          const tpl = board.templates.find((x) => x.id === t.templateId)
          const max = tpl?.sections.reduce((n, s) => n + s.max, 0) ?? 0
          return (
            <div className="item" key={t.id}>
              <div>
                <h3 className="num">{t.date}</h3>
                <p className="muted">{tpl?.name}</p>
              </div>
              <div className="chips">
                {board.students.map((s) => {
                  const rows = t.scores.filter((r) => r.studentId === s.id)
                  return (
                    <span className="chip tint" key={s.id} style={{ ['--sc' as string]: s.color }}>
                      {s.name} {rows.length ? <b className="num">{rows.reduce((n, r) => n + r.value, 0)}/{max}</b> : <span className="muted">absent</span>}
                    </span>
                  )
                })}
              </div>
              <div className="acts">
                <Link className="link" to={`/?edit=${t.id}`}>Edit</Link>
                {arm === t.id
                  ? <><button className="btn stamp" onClick={() => del(t.id)}>Delete for good</button><button className="link" onClick={() => setArm(null)}>Keep</button></>
                  : <button className="link" onClick={() => setArm(t.id)}>Delete</button>}
              </div>
            </div>
          )
        })}
      </div>
    </section>
  )
}
