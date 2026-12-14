import { shortDate } from '../api'

export type Series = { name: string; color: string; dashed?: boolean; points: { k: number; x: string; y: number }[] }

const W = 640, H = 240, L = 34, R = 12, T = 14, B = 30

export function TrendChart({ series, max, label }: { series: Series[]; max: number; label: string }) {
  // Tests are positioned by order, not date, so two tests on one day stay apart.
  const base = series.reduce((a, b) => (b.points.length > a.points.length ? b : a)).points
  const px = (k: number) => (base.length === 1 ? (L + W - R) / 2 : L + (base.findIndex((p) => p.k === k) / (base.length - 1)) * (W - L - R))
  const py = (y: number) => T + (1 - y / max) * (H - T - B)
  const ticks = [0, max / 2, max]
  const skip = Math.ceil(base.length / 7)
  return (
    <svg className="chart" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={label}>
      {ticks.map((t) => (
        <g key={t}>
          <line x1={L} x2={W - R} y1={py(t)} y2={py(t)} stroke="currentColor" strokeOpacity=".14" />
          <text x={L - 8} y={py(t) + 4} textAnchor="end">{t}</text>
        </g>
      ))}
      {base.map((p, i) => i % skip === 0 && <text key={p.k} x={px(p.k)} y={H - 8} textAnchor="middle">{shortDate(p.x)}</text>)}
      {series.map((s) => {
        const pts = s.points.map((p) => `${px(p.k)},${py(p.y)}`).join(' ')
        const best = Math.max(...s.points.map((p) => p.y))
        return (
          <g key={s.name} style={{ color: s.color }}>
            {s.points.length > 1 && <polyline points={pts} fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinejoin="round" strokeDasharray={s.dashed ? '2 6' : undefined} strokeLinecap="round" />}
            {s.points.map((p) => (
              <g key={p.k}>
                <circle cx={px(p.k)} cy={py(p.y)} r={s.dashed ? 3 : 4.5} fill={s.dashed ? 'currentColor' : 'var(--paper)'} stroke="currentColor" strokeWidth="2.5" />
                {!s.dashed && p.y === best && <circle cx={px(p.k)} cy={py(p.y)} r="9" fill="none" stroke="var(--stamp)" strokeWidth="1.8" />}
                <title>{`${s.name} ${shortDate(p.x)}: ${p.y}`}</title>
              </g>
            ))}
          </g>
        )
      })}
    </svg>
  )
}
