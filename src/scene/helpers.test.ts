import { describe, expect, it } from 'vitest'
import { moodFromTheme, nextPreference, nextVeil, readPreference, readVeil, savePreference, saveVeil, sceneUrl } from './helpers'

describe('scene helpers', () => {
  it('maps the theme to a mood', () => {
    expect(moodFromTheme('dark')).toBe('night')
    expect(moodFromTheme('light')).toBe('dusk')
    expect(moodFromTheme(undefined)).toBe('dusk')
  })
  it('builds the iframe url, pausing for Still / reduced motion', () => {
    expect(sceneUrl('dusk', false)).toBe('/scene/index.html?mood=dusk&nohud=1&mute=1&q=auto')
    expect(sceneUrl('night', true)).toContain('&paused=1')
  })
  it('cycles and persists preferences, ignoring invalid values', () => {
    expect(nextPreference('live')).toBe('still')
    expect(nextPreference('still')).toBe('off')
    expect(nextPreference('off')).toBe('live')
    const store = new Map<string, string>()
    const storage = { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v) }
    savePreference('still', storage)
    expect(readPreference(storage)).toBe('still')
    store.set('hmd-scene', 'bogus')
    expect(readPreference(storage)).toBe('live')
  })
  it('cycles and persists the foreground veil, defaulting to solid', () => {
    expect(nextVeil('solid')).toBe('glass')
    expect(nextVeil('glass')).toBe('hidden')
    expect(nextVeil('hidden')).toBe('solid')
    const store = new Map<string, string>()
    const storage = { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v) }
    expect(readVeil(storage)).toBe('solid')
    saveVeil('hidden', storage)
    expect(readVeil(storage)).toBe('hidden')
    store.set('hmd-veil', 'bogus')
    expect(readVeil(storage)).toBe('solid')
  })
})
