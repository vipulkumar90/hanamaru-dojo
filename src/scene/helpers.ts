export type Mood = 'dusk' | 'night'
export type ScenePreference = 'live' | 'still' | 'off'
export const SCENE_KEY = 'hmd-scene'
export const SCENE_EVENT = 'hmd-scene-change'
let ephemeralPreference: ScenePreference = 'live'

export const moodFromTheme = (theme?: string): Mood => theme === 'dark' ? 'night' : 'dusk'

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

/** The pixel-art scene is a self-contained page in public/scene, shown in an iframe behind the app. */
export function sceneUrl(mood: Mood, still: boolean): string {
  // nohud/mute: no UI or sound from the engine; q=auto lets it lower its own quality on slow GPUs.
  return `/scene/index.html?mood=${mood}&nohud=1&mute=1&q=auto${still ? '&paused=1' : ''}`
}
