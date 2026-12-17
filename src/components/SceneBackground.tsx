import { useEffect, useState } from 'react'
import { moodFromTheme, readPreference, SCENE_EVENT, SCENE_KEY, sceneUrl, type Mood } from '../scene/helpers'

// QA only, read once: ?mood=dusk|night forces the scene mood without touching the theme.
const forced = (): Mood | null => {
  const m = new URLSearchParams(location.search).get('mood')
  return m === 'dusk' || m === 'night' ? m : null
}

export function SceneBackground() {
  const [mood, setMood] = useState<Mood>(() => forced() ?? moodFromTheme(document.documentElement.dataset.theme))
  const [pref, setPref] = useState(readPreference)
  const [reduced, setReduced] = useState(() => matchMedia('(prefers-reduced-motion: reduce)').matches)
  useEffect(() => {
    const motion = matchMedia('(prefers-reduced-motion: reduce)')
    const onMotion = () => setReduced(motion.matches)
    const onPref = () => setPref(readPreference())
    const onStorage = (e: StorageEvent) => { if (e.key === SCENE_KEY || !e.key) onPref() }
    const theme = new MutationObserver(() => { if (!forced()) setMood(moodFromTheme(document.documentElement.dataset.theme)) })
    theme.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] })
    motion.addEventListener('change', onMotion)
    addEventListener(SCENE_EVENT, onPref); addEventListener('storage', onStorage)
    return () => {
      theme.disconnect(); motion.removeEventListener('change', onMotion)
      removeEventListener(SCENE_EVENT, onPref); removeEventListener('storage', onStorage)
    }
  }, [])
  if (pref === 'off') return null
  // Keyed by mood+still so a theme switch mounts a fresh scene that fades in over the paper colour.
  const still = pref === 'still' || reduced
  return <iframe key={`${mood}${still}`} className="scene-background" src={sceneUrl(mood, still)} title="" aria-hidden="true" tabIndex={-1} />
}
