import { useEffect, useState } from 'react'
import { useLang } from '../i18n'
import type { LevelInfo } from '../game/levels'
import type { TestResult } from '../game/analyze'
import { Stamp } from './Stamp'

function stored(key: string): number {
  try { return Number(localStorage.getItem(key)) || 0 } catch { return 0 }
}

// Keyed by student and latest attended test: changing tabs/language never replays ink.
export function BoardArrival({ studentId, last, level }: { studentId: number; last: TestResult; level: LevelInfo }) {
  const { t, lang } = useLang()
  const levelKey = `hmd-seen-${studentId}`
  const stampKey = `hmd-stamp-seen-${studentId}`
  const [showLevel, setShowLevel] = useState(() => level.level > Math.max(1, stored(levelKey)))
  const [fresh] = useState(() => stored(stampKey) !== last.testId)
  useEffect(() => {
    try {
      localStorage.setItem(levelKey, String(level.level))
      localStorage.setItem(stampKey, String(last.testId))
    } catch { /* viewing a result must work without storage */ }
  }, [levelKey, stampKey, level.level, last.testId])

  return <div className="board-arrival">
    {showLevel && <div className="level-bookmark" role="status">
      <p>{t('Level {level} {title}', { level: level.level, title: lang === 'ja' ? level.title : level.titleEn })}</p>
      <button className="link" onClick={() => setShowLevel(false)} aria-label={t('Dismiss level notice')}>{t('Done')}</button>
    </div>}
    {last.stamp && <div className="big-stamp" key={last.testId}>
      <Stamp kind={last.stamp} fresh={fresh} />
      <p className="muted num" style={{ textAlign: 'center' }}>{t('Last test {total}/{max}', { total: last.total, max: last.max })}</p>
    </div>}
  </div>
}
