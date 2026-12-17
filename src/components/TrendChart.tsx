import { useEffect, useRef, useState } from 'react'
import { shortDate } from '../api'
import { formatScore, testUnion, type Point } from '../game/compare'

export type Series = { name: string; color: string; dashed?: boolean; marker?: 'circle' | 'square'; points: Point[] }

const L = 40, R = 22, T = 16, B = 32

export function TrendChart({ series, max, min = 0, label, bestMarkers = true, height = 220 }: { series: Series[]; max: number; min?: number; label: string; bestMarkers?: boolean; height?: number }) {
  const H = height
  const ref = useRef<SVGSVGElement>(null)
  const [width, setWidth] = useState(343)
  useEffect(() => {
    const svg = ref.current
    if (!svg) return
    const observer = new ResizeObserver(([entry]) => setWidth(Math.max(240, entry.contentRect.width)))
    observer.observe(svg)
    return () => observer.disconnect()
  }, [])
  const base = testUnion(series)
  const indices = new Map(base.map((p, i) => [p.k, i]))
  const px = (k: number) => base.length === 1 ? (L + width - R) / 2 : L + (indices.get(k)! / (base.length - 1)) * (width - L - R)
  const py = (y: number) => T + (1 - (y - min) / (max - min || 1)) * (H - T - B)
  const ticks = min < 0 ? [min, 0, max] : [0, max / 2, max]
  const skip = Math.max(1, Math.ceil((base.length - 1) / Math.max(1, Math.floor((width - L - R) / 65))))
  return (
    <svg ref={ref} className="chart" viewBox={`0 0 ${width} ${H}`} role="img" aria-label={label}>
      {ticks.map((t) => (
        <g key={t}>
          <line x1={L} x2={width - R} y1={py(t)} y2={py(t)} stroke="currentColor" strokeOpacity={min < 0 && t === 0 ? '.5' : '.14'} />
          <text x={L - 8} y={py(t) + 4} textAnchor="end">{formatScore(t)}</text>
        </g>
      ))}
      {base.map((p, i) => i % skip === 0 && <text key={p.k} x={px(p.k)} y={H - 8} textAnchor="middle">{shortDate(p.x)}</text>)}
      {series.map((s, index) => {
        const points = testUnion([s])
        const pts = points.map((p) => `${px(p.k)},${py(p.y)}`).join(' ')
        const best = Math.max(...points.map((p) => p.y))
        return (
          <g key={`${index}-${s.name}`} style={{ color: s.color }}>
            {points.length > 1 && <polyline points={pts} fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinejoin="round" strokeDasharray={s.dashed ? '3 6' : undefined} strokeLinecap="round" />}
            {points.map((p) => (
              <g key={p.k}>
                {s.marker === 'square'
                  ? <rect x={px(p.k) - 4} y={py(p.y) - 4} width="8" height="8" fill="var(--paper)" stroke="currentColor" strokeWidth="2.5" />
                  : <circle cx={px(p.k)} cy={py(p.y)} r="4" fill="var(--paper)" stroke="currentColor" strokeWidth="2.5" />}
                {bestMarkers && !s.dashed && p.y === best && <circle cx={px(p.k)} cy={py(p.y)} r="9" fill="none" stroke="var(--stamp)" strokeWidth="1.8" />}
                <title>{`${s.name} ${shortDate(p.x)}: ${formatScore(p.y)}`}</title>
              </g>
            ))}
          </g>
        )
      })}
    </svg>
  )
}
