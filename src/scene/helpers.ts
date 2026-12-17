export type Mood = 'dusk' | 'night'
export type ScenePreference = 'live' | 'still' | 'off'
export const SCENE_KEY = 'hmd-scene'
export const SCENE_EVENT = 'hmd-scene-change'
let ephemeralPreference: ScenePreference = 'live'

export function seededRandom(seed: number) {
  return () => {
    seed |= 0
    seed = seed + 0x6d2b79f5 | 0
    let n = Math.imul(seed ^ seed >>> 15, 1 | seed)
    n = n + Math.imul(n ^ n >>> 7, 61 | n) ^ n
    return ((n ^ n >>> 14) >>> 0) / 4294967296
  }
}

export const moodFromTheme = (theme?: string): Mood => theme === 'dark' ? 'night' : 'dusk'

// Smooth, bounded wind; the long wave creates an occasional sustained gust.
export function windAt(seconds: number): number {
  return 0.45 + 0.22 * Math.sin(seconds * 0.21) + 0.13 * Math.sin(seconds * 0.57 + 1.4)
    + 0.2 * Math.pow((Math.sin(seconds * 0.073) + 1) / 2, 8)
}

export function readPreference(storage?: Pick<Storage, 'getItem'>): ScenePreference {
  try {
    const value = (storage ?? localStorage).getItem(SCENE_KEY)
    return value === 'off' || value === 'still' ? value : 'live'
  } catch { return storage ? 'live' : ephemeralPreference }
}

export function savePreference(value: ScenePreference, storage?: Pick<Storage, 'setItem'>) {
  if (!storage) ephemeralPreference = value
  try { (storage ?? localStorage).setItem(SCENE_KEY, value) } catch { /* private mode */ }
}

export const nextPreference = (value: ScenePreference): ScenePreference =>
  value === 'live' ? 'still' : value === 'still' ? 'off' : 'live'

export type Governor = { level: number; slowFrames: number }
// Sustained pressure only: a single resize or background-tab stall cannot degrade art.
export function govern(state: Governor, frameMs: number): Governor {
  const slowFrames = frameMs > (state.level < 2 ? 25 : 48) ? state.slowFrames + 1 : Math.max(0, state.slowFrames - 1)
  return slowFrames >= 45
    ? { level: Math.min(3, state.level + 1), slowFrames: 0 }
    : { ...state, slowFrames }
}

export function renderDensity(width: number, dpr: number, cores = 8) {
  return Math.min(1.5, dpr) * (width < 640 || cores <= 4 ? 0.75 : 1)
}
