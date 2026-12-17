import { sectionLabel, useLang } from '../i18n'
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
  const { t } = useLang()
  return <div className="compare-bar tint" style={{ ['--sc' as string]: student.color }}>
    <div className="compare-bar-label"><span>{student.name}</span><span className="num">{value === null ? (missing === 'absent' ? t('absent') : missing) : `${formatScore(value)}${suffix}`}</span></div>
    <div className={`compare-track${second ? ' second' : ''}`} aria-hidden="true"><i style={{ width: `${value === null ? 0 : Math.min(100, Math.max(0, value / max * 100))}%` }} /></div>
  </div>
}

export default function Compare() {
  const { t } = useLang()
  const { board } = useApp()
  const [tab, setTab] = useState('total')
  const [percent, setPercent] = useState(true)
  if (board.role !== 'sensei') return null
  const students = board.students.slice(0, 2)
  if (students.length < 2) return <section className="empty">
    <h1>{t("Compare")}</h1>
    <p className="muted">{t("Once two students are here, their progress can be viewed together.")}</p>
    <Link className="link" to="/students">{t("Go to students")}</Link>
  </section>

  const ordered = [...board.tests].sort((a, b) => a.date.localeCompare(b.date) || a.id - b.id)
  const tpl = board.templates.find((t) => t.id === ordered.at(-1)?.templateId) ?? board.templates[0]
  const sections = [...new Map([...board.templates.flatMap((t) => t.sections), ...(tpl?.sections ?? [])].map((s) => [s.key, s])).values()]
  const selectedSection = sections.find((s) => s.key === tab)
  const selectedLabel = selectedSection ? sectionLabel(selectedSection) : t('Total')
  const results = students.map((s) => analyze(board.tests, board.templates, s.id).results)
  const points = results.map((r) => scoreSeries(r, board.tests, board.templates, tab, percent))
  const percentages = results.map((r) => scoreSeries(r, board.tests, board.templates, tab))
  const series: Series[] = students.map((s, i) => ({ name: s.name, color: s.color, dashed: i === 1, marker: i === 1 ? 'square' : 'circle', points: points[i] }))
  const max = percent ? 100 : Math.max(1, ...board.templates.map((t) => tab === 'total' ? t.sections.reduce((n, s) => n + s.max, 0) : t.sections.find((s) => s.key === tab)?.max ?? 0))
  const suffix = percent ? '%' : t(' pts')
  const gaps = gapSeries(points[0], points[1])
  const gapMax = Math.max(1, ...gaps.map((p) => Math.abs(p.y)))
  const caption = gapCaption(gaps)
  const rows = pairedRows(board.tests, points[0], points[1], percentages[0], percentages[1])
  const hasScores = points.some((p) => p.length)

  return <section className="compare">
    <div className="head"><h1>{t('Compare')}</h1></div>
    <p className="muted">{students.map((s) => s.name).join(' & ')} · {t('Progress over attended tests.')}</p>
    {board.students.length > 2 && <p className="muted">{t("Showing the first two active students.")}</p>}

    <div className="section">
      <h2>{t("Score trend")}</h2>
      <div className="seg" role="group" aria-label={t('Compare section')}>
        <button aria-pressed={tab === 'total'} onClick={() => setTab('total')}>{t("Total")}</button>
        {sections.map((s) => <button key={s.key} aria-pressed={tab === s.key} onClick={() => setTab(s.key)}>{sectionLabel(s)}</button>)}
      </div>
      <label className="compare-toggle"><input type="checkbox" checked={percent} onChange={(e) => setPercent(e.target.checked)} /> {t('% of max')}</label>
      <ul className="compare-legend">
        {series.map((s, i) => <li key={students[i].id} className="tint" style={{ ['--sc' as string]: students[i].color }}>
          <LineKey second={i === 1} /><span>{s.name}</span><strong className="num">{s.points.length ? `${formatScore(s.points.at(-1)!.y)}${suffix}` : t('No scores')}</strong>
        </li>)}
      </ul>
      {hasScores ? <TrendChart series={series} max={max} bestMarkers={false} label={t('{section} {unit} for {names}', { section: selectedLabel, unit: percent ? t('percent of each test maximum') : t('points'), names: students.map((s) => s.name).join(' & ') })} />
        : <p className="muted">{t('No {section} scores yet. The first attended test starts the comparison.', { section: selectedLabel })}</p>}
      <p className="muted">{t("Legend values are each student's latest attended score. Missing tests have no marker.")}</p>
    </div>

    <div className="section">
      <h2>{t("Recent direction")}</h2>
      <ul className="compare-trends">
        {students.map((s, i) => {
          const trend = trendDirection(percentages[i])
          const latest = percentages[i].at(-1)
          const best = Math.max(...percentages[i].map((p) => p.y))
          return <li key={s.id}>
            <span className="trend-badge">{t(trend?.direction ?? 'Awaiting 3 tests')}</span>
            <p>{s.name}: {trend ? t('{section} {direction} ({change} percentage points) over the last 3 attended tests.', { section: selectedLabel, direction: t(trend.direction), change: `${trend.change > 0 ? '+' : ''}${formatScore(trend.change)}` }) : t('Three attended tests will show a direction.')}</p>
            {latest && <p className="muted num">{t('Latest {latest}% · personal best {best}%', { latest: formatScore(latest.y), best: formatScore(best) })}{Math.abs(best - latest.y) < 0.01 ? t(' · at personal best') : t(' · {gap} percentage points below best', { gap: formatScore(best - latest.y) })}</p>}
          </li>
        })}
      </ul>
    </div>

    <div className="section">
      <h2>{t("Gap over time")}</h2>
      <p className="muted">{t('{a} minus {b}, in {unit}. Zero means equal scores.', { a: students[0].name, b: students[1].name, unit: t(percent ? 'percentage points' : 'points') })}</p>
      {gaps.length ? <TrendChart series={[{ name: t('Gap'), color: 'var(--ink)', points: gaps }]} min={-gapMax} max={gapMax} height={160} bestMarkers={false} label={t('Score gap: {a} minus {b}', { a: students[0].name, b: students[1].name })} /> : null}
      <p>{caption ? t('Across tests attended together: {caption}.', { caption: t(caption) }) : t('Two tests attended together will show how the gap is changing.')}</p>
    </div>

    <div className="section">
      <h2>{t("Section strengths")}</h2>
      <p className="muted">{t("Average percentage of each section's maximum, over attended tests.")}</p>
      <div className="compare-strengths">
        {sections.map((s) => <div key={s.key}>
          <h3>{sectionLabel(s)}</h3>
          {students.map((student, i) => <ScoreBar key={student.id} student={student} value={average(scoreSeries(results[i], board.tests, board.templates, s.key))} suffix="%" second={i === 1} missing={t('No scores')} />)}
        </div>)}
      </div>
    </div>

    <div className="section">
      <h2>{t("Head to head")}</h2>
      <p className="muted">{t("{section}. Progress compares each student's change from their own previous attended test, in percentage points.", { section: selectedLabel })}</p>
      {!rows.length && <p>{t("No tests yet. Save the first test on Today to begin.")}</p>}
      <ol className="compare-tests">
        {rows.map((row) => <li key={row.test.id}>
          <h3><time dateTime={row.test.date}>{row.test.date}</time> <span className="muted num">#{row.test.id}</span></h3>
          {students.map((student, i) => {
            const value = i === 0 ? row.a : row.b
            const rowTpl = board.templates.find((t) => t.id === row.test.templateId)
            const rowMax = percent ? 100 : tab === 'total' ? rowTpl?.sections.reduce((n, s) => n + s.max, 0) ?? max : rowTpl?.sections.find((s) => s.key === tab)?.max ?? max
            const attended = row.test.scores.some((s) => s.studentId === student.id)
            return <ScoreBar key={student.id} student={student} value={value} max={rowMax} suffix={percent ? '%' : ` / ${rowMax}`} second={i === 1} missing={t(attended ? 'Not recorded' : 'absent')} />
          })}
          <p className="num">{t('Difference ({a} − {b}):', { a: students[0].name, b: students[1].name })} {row.gap === null ? '—' : `${row.gap > 0 ? '+' : ''}${formatScore(row.gap)} ${t(percent ? 'percentage points' : 'points')}`}</p>
          <p className="muted progress-mark">
            {row.improvedMore && row.improvedMore !== 'equal' && <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3 12L12 3M4 3H12V11" fill="none" stroke="currentColor" strokeWidth="1.5" /></svg>}
            {row.improvedMore === null ? t('Progress comparison needs a previous score for both.') : row.improvedMore === 'equal' ? t('Equal change vs previous tests.') : t('Stronger change vs previous: {name}.', { name: students[row.improvedMore === 'a' ? 0 : 1].name })}
          </p>
        </li>)}
      </ol>
    </div>
  </section>
}
