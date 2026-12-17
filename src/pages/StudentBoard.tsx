import { sectionLabel, useLang } from '../i18n'
import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { shortDate, useApp } from '../api'
import { ACHIEVEMENTS, analyze, partnerMap, type PartnerTotals } from '../game/analyze'
import { xpForLevel } from '../game/levels'
import type { Board, Student, Test } from '../game/types'
import { Stamp } from '../components/Stamp'
import { TrendChart, type Series } from '../components/TrendChart'
import { BoardArrival } from '../components/BoardArrival'

type Peer = { id: number; name: string; xp: number; level: number }

function view(board: Board, id: number | null): { me: Student; tests: Test[]; partners: PartnerTotals; peers: Peer[] } | null {
  if (board.role === 'student') {
    const partners: PartnerTotals = new Map()
    for (const p of board.peers) for (const t of p.totals) partners.set(t.testId, Math.max(partners.get(t.testId) ?? 0, t.total))
    return { me: board.me, tests: board.tests, partners, peers: board.peers }
  }
  const me = board.students.find((s) => s.id === id)
  if (!me) return null
  const peers = board.students.filter((s) => s.id !== id).map((s) => {
    const a = analyze(board.tests, board.templates, s.id, partnerMap(board.tests, s.id))
    return { id: s.id, name: s.name, xp: a.xp, level: a.level.level }
  })
  return { me, tests: board.tests, partners: partnerMap(board.tests, me.id), peers }
}

export default function StudentBoard() {
  const { t, lang } = useLang()
  const { board } = useApp()
  const params = useParams()
  const v = view(board, Number(params.id) || null)
  const [tab, setTab] = useState('total')
  if (!v) return <section className="empty"><h2>{t("Student not found")}</h2><Link className="link" to="/students">{t("Back to students")}</Link></section>

  const { me, tests, partners, peers } = v
  const a = analyze(tests, board.templates, me.id, partners)
  const lv = a.level
  const last = a.results[a.results.length - 1]
  const tpl = board.templates.find((t) => t.id === tests[tests.length - 1]?.templateId) ?? board.templates[0]
  const nextAt = xpForLevel(lv.level + 1)
  const record = a.results.reduce((r, x) => x.partnerTotal === undefined ? r : x.total > x.partnerTotal ? { ...r, w: r.w + 1 } : x.total < x.partnerTotal ? { ...r, l: r.l + 1 } : { ...r, t: r.t + 1 }, { w: 0, t: 0, l: 0 })

  const mine: Series = {
    name: me.name, color: 'var(--c)',
    points: a.results.map((r) => ({ k: r.testId, x: r.date, y: tab === 'total' ? r.total : r.sections[tab] ?? 0 })),
  }
  const theirs: Series | null = tab === 'total' && partners.size
    ? { name: t('Partner'), color: 'var(--muted)', dashed: true, points: a.results.filter((r) => r.partnerTotal !== undefined).map((r) => ({ k: r.testId, x: r.date, y: r.partnerTotal! })) }
    : null
  const sec = tpl?.sections.find((s) => s.key === tab)
  const chartMax = tab === 'total' ? tpl?.sections.reduce((n, s) => n + s.max, 0) ?? 20 : sec?.max ?? 5
  const topXp = Math.max(a.xp, ...peers.map((p) => p.xp), 1)

  if (!a.results.length) return (
    <section className="empty tint" style={{ ['--sc' as string]: me.color }}>
      <h2>{t('{name}, your board is ready', { name: me.name })}</h2>
      <p className="muted">{t("After the first test, your level, trend and first stamp land here.")}</p>
    </section>
  )

  return (
    <section className="tint" style={{ ['--sc' as string]: me.color }}>
      <div className="hero">
        <div>
          <p className="muted" style={{ fontWeight: 500 }}>{me.name}</p>
          <div className="lv num"><small>{t("Level")}</small>{lv.level}</div>
          <p className="titlejp">{lang === 'ja' ? lv.title : lv.titleEn}</p>
          <div className="xpbar" role="progressbar" aria-label={t('XP to next level')} aria-valuenow={lv.into} aria-valuemax={lv.span || 1}><i style={{ width: `${lv.pct * 100}%` }} /></div>
          <p className="muted num">{lv.xp} XP{lv.level < 12 ? t(', {xp} to level {level}', { xp: nextAt - lv.xp, level: lv.level + 1 }) : t(', top level')}</p>
        </div>
        {last && <BoardArrival key={`${me.id}-${last.testId}-${lv.level}`} studentId={me.id} last={last} level={lv} />}
      </div>

      <div className="section">
        <h2>{t("Score trend")}</h2>
        <div className="seg" role="group" aria-label={t('Chart view')}>
          <button aria-pressed={tab === 'total'} onClick={() => setTab('total')}>{t("Total")}</button>
          {tpl?.sections.map((s) => <button key={s.key} aria-pressed={tab === s.key} onClick={() => setTab(s.key)}>{sectionLabel(s)}</button>)}
        </div>
        <TrendChart series={theirs ? [theirs, mine] : [mine]} max={chartMax} label={t('{name}: {section} score over time', { name: me.name, section: sec ? sectionLabel(sec) : t('Total') })} />
        <p className="muted">{t('Ringed dot is your best.')} {theirs ? t('Dotted line is your partner.') : ''}</p>
      </div>

      {peers.length > 0 && (
        <div className="section vs">
          <h2>{t("Friendly rivalry")}</h2>
          {[{ id: me.id, name: t('You'), xp: a.xp, level: lv.level }, ...peers].map((p) => (
            <div className="vsrow" key={p.id}>
              <span>{p.name}</span>
              <div className="xpbar"><i style={{ width: `${(p.xp / topXp) * 100}%`, background: p.id === me.id ? 'var(--c)' : 'var(--muted)' }} /></div>
              <span className="num muted">{t('Lv {level} · {xp} XP', { level: p.level, xp: p.xp })}</span>
            </div>
          ))}
          <p>
            {t('Head to head:')} <strong className="num">{t('{w} won, {t} tied, {l} lost.', record)}</strong>{' '}
            {(() => {
              const gap = Math.max(...peers.map((p) => p.xp)) - a.xp
              return gap > 0 ? t('{gap} XP behind. Improvement earns extra XP, so one strong test can close it.', { gap }) : t('You lead on XP. Your partner is close behind.')
            })()}
          </p>
        </div>
      )}

      <div className="section">
        <h2>{t("Stamps")}</h2>
        <div className="shelf">
          {[...a.results].reverse().map((r) => (
            <figure key={r.testId}>
              {r.stamp ? <Stamp kind={r.stamp} /> : <svg viewBox="0 0 100 100" className="stamp-svg" aria-label={t('No stamp yet')} style={{ color: 'var(--muted)' }}><circle cx="50" cy="50" r="36" fill="none" stroke="currentColor" strokeDasharray="3 7" strokeWidth="3" strokeLinecap="round" /></svg>}
              <figcaption className="num">{shortDate(r.date)} · {r.total}/{r.max}</figcaption>
            </figure>
          ))}
        </div>
      </div>

      <div className="section" style={{ borderBottom: 0 }}>
        <h2>{t('Achievements')} <span className="muted num" style={{ font: '500 1rem var(--sans)' }}>{t('{earned} of {total}', { earned: a.earned.length, total: ACHIEVEMENTS.length })}</span></h2>
        <ul className="ach">
          {ACHIEVEMENTS.map((x) => {
            const e = a.earned.find((y) => y.id === x.id)
            return (
              <li key={x.id} className={e ? '' : 'locked'}>
                <span className="seal" aria-hidden="true">{x.jp}</span>
                <span><strong>{t(x.name)}</strong><span className="muted">{e ? t('{description}. Earned {date}', { description: t(x.desc), date: shortDate(e.date) }) : t(x.desc)}</span></span>
              </li>
            )
          })}
        </ul>
      </div>
    </section>
  )
}
