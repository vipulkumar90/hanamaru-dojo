import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useApp } from '../api'
import { TrendChart, type Series } from '../components/TrendChart'
import { analyze } from '../game/analyze'
import { average, formatScore, gapCaption, gapSeries, pairedRows, scoreSeries, trendDirection } from '../game/compare'
import type { Student } from '../game/types'

function LineKey({ second = false }: { second?: boolean }) {
  return <svg className="line-key" viewBox="0 0 40 16" aria-hidden="true">
    <path d="M0 8H40" stroke="currentColor" strokeWidth="2" strokeDasharray={second ? '3 5' : undefined} />
    {second ? <rect x="16" y="4" width="8" height="8" fill="var(--paper)" stroke="currentColor" strokeWidth="2" />
      : <circle cx="20" cy="8" r="4" fill="var(--paper)" stroke="currentColor" strokeWidth="2" />}
  </svg>
}

function ScoreBar({ student, value, max = 100, suffix, second = false, missing = 'absent' }: { student: Student; value: number | null; max?: number; suffix: string; second?: boolean; missing?: string }) {
  return <div className="compare-bar tint" style={{ ['--sc' as string]: student.color }}>
    <div className="compare-bar-label"><span>{student.name}</span><span className="num">{value === null ? missing : `${formatScore(value)}${suffix}`}</span></div>
    <div className={`compare-track${second ? ' second' : ''}`} aria-hidden="true"><i style={{ width: `${value === null ? 0 : Math.min(100, Math.max(0, value / max * 100))}%` }} /></div>
  </div>
}

export default function Compare() {
  const { board } = useApp()
  const [tab, setTab] = useState('total')
  const [percent, setPercent] = useState(true)
  if (board.role !== 'sensei') return null
  const students = board.students.slice(0, 2)
  if (students.length < 2) return <section className="empty">
    <h1>Compare</h1>
    <p className="muted">Once two students are here, their progress can be viewed together.</p>
    <Link className="link" to="/students">Go to students</Link>
  </section>

  const ordered = [...board.tests].sort((a, b) => a.date.localeCompare(b.date) || a.id - b.id)
  const tpl = board.templates.find((t) => t.id === ordered.at(-1)?.templateId) ?? board.templates[0]
  const sections = [...new Map([...board.templates.flatMap((t) => t.sections), ...(tpl?.sections ?? [])].map((s) => [s.key, s])).values()]
  const sectionLabel = tab === 'total' ? 'Total' : sections.find((s) => s.key === tab)?.label ?? tab
  const results = students.map((s) => analyze(board.tests, board.templates, s.id).results)
  const points = results.map((r) => scoreSeries(r, board.tests, board.templates, tab, percent))
  const percentages = results.map((r) => scoreSeries(r, board.tests, board.templates, tab))
  const series: Series[] = students.map((s, i) => ({ name: s.name, color: s.color, dashed: i === 1, marker: i === 1 ? 'square' : 'circle', points: points[i] }))
  const max = percent ? 100 : Math.max(1, ...board.templates.map((t) => tab === 'total' ? t.sections.reduce((n, s) => n + s.max, 0) : t.sections.find((s) => s.key === tab)?.max ?? 0))
  const suffix = percent ? '%' : ' pts'
  const gaps = gapSeries(points[0], points[1])
  const gapMax = Math.max(1, ...gaps.map((p) => Math.abs(p.y)))
  const caption = gapCaption(gaps)
  const rows = pairedRows(board.tests, points[0], points[1], percentages[0], percentages[1])
  const hasScores = points.some((p) => p.length)

  return <section className="compare">
    <div className="head"><h1>Compare <span lang="ja">比較</span></h1></div>
    <p className="muted">{students.map((s) => s.name).join(' & ')} · Progress over attended tests.</p>
    {board.students.length > 2 && <p className="muted">Showing the first two active students.</p>}

    <div className="section">
      <h2>Score trend</h2>
      <div className="seg" role="group" aria-label="Compare section">
        <button aria-pressed={tab === 'total'} onClick={() => setTab('total')}>Total</button>
        {sections.map((s) => <button key={s.key} aria-pressed={tab === s.key} onClick={() => setTab(s.key)}>{s.label}</button>)}
      </div>
      <label className="compare-toggle"><input type="checkbox" checked={percent} onChange={(e) => setPercent(e.target.checked)} /> % of max</label>
      <ul className="compare-legend">
        {series.map((s, i) => <li key={students[i].id} className="tint" style={{ ['--sc' as string]: students[i].color }}>
          <LineKey second={i === 1} /><span>{s.name}</span><strong className="num">{s.points.length ? `${formatScore(s.points.at(-1)!.y)}${suffix}` : 'No scores'}</strong>
        </li>)}
      </ul>
      {hasScores ? <TrendChart series={series} max={max} bestMarkers={false} label={`${sectionLabel} ${percent ? 'percent of each test maximum' : 'points'} for ${students.map((s) => s.name).join(' and ')}`} />
        : <p className="muted">No {sectionLabel.toLowerCase()} scores yet. The first attended test starts the comparison.</p>}
      <p className="muted">Legend values are each student's latest attended score. Missing tests have no marker.</p>
    </div>

    <div className="section">
      <h2>Recent direction</h2>
      <ul className="compare-trends">
        {students.map((s, i) => {
          const trend = trendDirection(percentages[i])
          const latest = percentages[i].at(-1)
          const best = Math.max(...percentages[i].map((p) => p.y))
          return <li key={s.id}>
            <span className="trend-badge">{trend?.direction ?? 'Awaiting 3 tests'}</span>
            <p>{s.name}: {trend ? `${sectionLabel} ${trend.direction} (${trend.change > 0 ? '+' : ''}${formatScore(trend.change)} percentage points) over the last 3 attended tests.` : 'Three attended tests will show a direction.'}</p>
            {latest && <p className="muted num">Latest {formatScore(latest.y)}% · personal best {formatScore(best)}%{Math.abs(best - latest.y) < 0.01 ? ' · at personal best' : ` · ${formatScore(best - latest.y)} percentage points below best`}</p>}
          </li>
        })}
      </ul>
    </div>

    <div className="section">
      <h2>Gap over time</h2>
      <p className="muted">{students[0].name} minus {students[1].name}, in {percent ? 'percentage points' : 'points'}. Zero means equal scores.</p>
      {gaps.length ? <TrendChart series={[{ name: 'Gap', color: 'var(--ink)', points: gaps }]} min={-gapMax} max={gapMax} height={160} bestMarkers={false} label={`Score gap: ${students[0].name} minus ${students[1].name}`} /> : null}
      <p>{caption ? `Across tests attended together: ${caption}.` : 'Two tests attended together will show how the gap is changing.'}</p>
    </div>

    <div className="section">
      <h2>Section strengths</h2>
      <p className="muted">Average percentage of each section's maximum, over attended tests.</p>
      <div className="compare-strengths">
        {sections.map((s) => <div key={s.key}>
          <h3>{s.label}</h3>
          {students.map((student, i) => <ScoreBar key={student.id} student={student} value={average(scoreSeries(results[i], board.tests, board.templates, s.key))} suffix="%" second={i === 1} missing="No scores" />)}
        </div>)}
      </div>
    </div>

    <div className="section">
      <h2>Head to head</h2>
      <p className="muted">{sectionLabel}. Progress compares each student's change from their own previous attended test, in percentage points.</p>
      {!rows.length && <p>No tests yet. Save the first test on Today to begin.</p>}
      <ol className="compare-tests">
        {rows.map((row) => <li key={row.test.id}>
          <h3><time dateTime={row.test.date}>{row.test.date}</time> <span className="muted num">#{row.test.id}</span></h3>
          {students.map((student, i) => {
            const value = i === 0 ? row.a : row.b
            const rowTpl = board.templates.find((t) => t.id === row.test.templateId)
            const rowMax = percent ? 100 : tab === 'total' ? rowTpl?.sections.reduce((n, s) => n + s.max, 0) ?? max : rowTpl?.sections.find((s) => s.key === tab)?.max ?? max
            const attended = row.test.scores.some((s) => s.studentId === student.id)
            return <ScoreBar key={student.id} student={student} value={value} max={rowMax} suffix={percent ? '%' : ` / ${rowMax}`} second={i === 1} missing={attended ? 'Not recorded' : 'absent'} />
          })}
          <p className="num">Difference ({students[0].name} − {students[1].name}): {row.gap === null ? '—' : `${row.gap > 0 ? '+' : ''}${formatScore(row.gap)} ${percent ? 'percentage points' : 'points'}`}</p>
          <p className="muted progress-mark">
            {row.improvedMore && row.improvedMore !== 'equal' && <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3 12L12 3M4 3H12V11" fill="none" stroke="currentColor" strokeWidth="1.5" /></svg>}
            {row.improvedMore === null ? 'Progress comparison needs a previous score for both.' : row.improvedMore === 'equal' ? 'Equal change vs previous tests.' : `Stronger change vs previous: ${students[row.improvedMore === 'a' ? 0 : 1].name}.`}
          </p>
        </li>)}
      </ol>
    </div>
  </section>
}
