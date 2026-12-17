import type { Stamp as Kind } from '../game/analyze'
import { useLang, type TranslationKey } from '../i18n'

// Hand-inked look: slight displacement filter, defined once.
export function StampDefs() {
  return (
    <svg width="0" height="0" aria-hidden="true" style={{ position: 'absolute' }}>
      <filter id="ink" x="-10%" y="-10%" width="120%" height="120%">
        <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" seed="4" result="n" />
        <feDisplacementMap in="SourceGraphic" in2="n" scale="1.6" />
      </filter>
    </svg>
  )
}

const LABEL: Record<Exclude<Kind, null>, TranslationKey> = {
  hanamaru: 'Hanamaru stamp, 90% or more',
  nijumaru: 'Double circle stamp, 70% or more',
  maru: 'Circle stamp, 50% or more',
}

export function Stamp({ kind, fresh = false }: { kind: Exclude<Kind, null>; fresh?: boolean }) {
  const { t } = useLang()
  const petals = Array.from({ length: 8 }, (_, i) => {
    const a = (i / 8) * Math.PI * 2
    return <circle key={i} cx={50 + Math.cos(a) * 31} cy={50 + Math.sin(a) * 31} r="15" />
  })
  return (
    <svg viewBox="0 0 100 100" role="img" aria-label={t(LABEL[kind])} className={`stamp-svg${fresh ? ' thump' : ''}`}
      fill="none" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round" filter="url(#ink)" style={{ transform: 'rotate(-6deg)' }}>
      {kind === 'hanamaru' && (
        <>
          {petals}
          <path d="M50 50 m0 -6 a6 6 0 1 1 -6 6 a12 12 0 1 1 12 12" />
        </>
      )}
      {kind === 'nijumaru' && (<><circle cx="50" cy="50" r="40" /><circle cx="50" cy="50" r="24" /></>)}
      {kind === 'maru' && <circle cx="50" cy="50" r="38" />}
    </svg>
  )
}
