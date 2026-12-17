import { errorText, templateName, useLang } from '../i18n'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { api, useApp } from '../api'

export default function History() {
  const { t } = useLang()
  const { board, reload } = useApp()
  const [arm, setArm] = useState<number | null>(null)
  const [err, setErr] = useState('')
  if (board.role !== 'sensei') return null
  const tests = [...board.tests].reverse()
  const del = async (id: number) => { setErr(''); try { await api(`/api/tests/${id}`, undefined, 'DELETE'); setArm(null); await reload() } catch (e) { setErr((e as Error).message) } }

  if (!tests.length) return (
    <section className="empty"><h2>{t("No tests yet")}</h2><p className="muted">{t("Scores you save on the Today screen appear here, where you can fix or delete them.")}</p></section>
  )
  return (
    <section>
      <div className="head"><h1>{t("History")}</h1></div>
      {err && <p className="err" role="alert">{errorText(err)}</p>}
      <div className="list">
        {tests.map((test) => {
          const tpl = board.templates.find((x) => x.id === test.templateId)
          const max = tpl?.sections.reduce((n, s) => n + s.max, 0) ?? 0
          return (
            <div className="item" key={test.id}>
              <div>
                <h3 className="num">{test.date}</h3>
                <p className="muted">{tpl ? templateName(tpl.name) : ''}</p>
              </div>
              <div className="chips">
                {board.students.map((s) => {
                  const rows = test.scores.filter((r) => r.studentId === s.id)
                  return (
                    <span className="chip tint" key={s.id} style={{ ['--sc' as string]: s.color }}>
                      {s.name} {rows.length ? <b className="num">{rows.reduce((n, r) => n + r.value, 0)}/{max}</b> : <span className="muted">{t("absent")}</span>}
                    </span>
                  )
                })}
              </div>
              <div className="acts">
                <Link className="link" to={`/?edit=${test.id}`}>{t("Edit")}</Link>
                {arm === test.id
                  ? <><button className="btn stamp" onClick={() => del(test.id)}>{t("Delete for good")}</button><button className="link" onClick={() => setArm(null)}>{t("Keep")}</button></>
                  : <button className="link" onClick={() => setArm(test.id)}>{t("Delete")}</button>}
              </div>
            </div>
          )
        })}
      </div>
    </section>
  )
}
