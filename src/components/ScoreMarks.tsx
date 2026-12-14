import type { Section } from '../game/types'

// One tappable mark per item: cycles 0..perItem (sensei's 0/1/2 rubric).
export function ScoreMarks({ section, value, onChange }: { section: Section; value: number[]; onChange: (v: number[]) => void }) {
  return (
    <div className="marks">
      {value.map((v, i) => (
        <button key={i} type="button" className="mark" data-v={v}
          aria-label={`${section.label} item ${i + 1}: ${v} of ${section.perItem} points`}
          onClick={() => onChange(value.map((x, j) => (j === i ? (x + 1) % (section.perItem + 1) : x)))}>
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
            {v === 0 ? <path d="M7 12h10" strokeLinecap="round" /> : <circle cx="12" cy="12" r="8" />}
            {v >= 2 && <circle cx="12" cy="12" r="3.6" />}
          </svg>
        </button>
      ))}
    </div>
  )
}
