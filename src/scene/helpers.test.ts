import { describe, expect, it } from 'vitest'
import { govern, moodFromTheme, nextPreference, readPreference, renderDensity, savePreference, seededRandom, windAt } from './helpers'

describe('coded landscape helpers', () => {
  it('reproduces a seeded print and separates different seeds', () => {
    const sequence = (seed: number) => { const random = seededRandom(seed); return Array.from({ length: 100 }, random) }
    expect(sequence(42)).toEqual(sequence(42))
    expect(sequence(42)).not.toEqual(sequence(43))
    expect(sequence(42).every(n => n >= 0 && n < 1)).toBe(true)
  })
  it('maps the existing document theme to its scene', () => {
    expect(moodFromTheme('dark')).toBe('night')
    for (const theme of ['light', undefined, 'invalid']) expect(moodFromTheme(theme)).toBe('dusk')
  })
  it('keeps smooth wind bounded over a full day', () => {
    for (let t = 0; t < 86400; t += 1.7) {
      expect(windAt(t)).toBeGreaterThanOrEqual(-0.1)
      expect(windAt(t)).toBeLessThanOrEqual(1)
      expect(Math.abs(windAt(t + 0.016) - windAt(t))).toBeLessThan(0.003)
    }
  })
  it('degrades particles, then frame rate, then freezes under sustained pressure', () => {
    let state = { level: 0, slowFrames: 0 }
    for (let level = 1; level <= 3; level++) {
      for (let i = 0; i < 45; i++) state = govern(state, 65)
      expect(state.level).toBe(level)
    }
    for (let i = 0; i < 100; i++) state = govern(state, 100)
    expect(state.level).toBe(3)
    expect(govern({ level: 0, slowFrames: 1 }, 16)).toEqual({ level: 0, slowFrames: 0 })
    expect(govern({ level: 2, slowFrames: 0 }, 33).level).toBe(2)
  })
  it('cycles and persists preferences, including denied storage and invalid values', () => {
    const values = new Map<string, string>()
    const storage = { getItem: (key: string) => values.get(key) ?? null, setItem: (key: string, value: string) => { values.set(key, value) } }
    expect(readPreference(storage)).toBe('live')
    for (const value of ['still', 'off', 'live'] as const) { savePreference(value, storage); expect(readPreference(storage)).toBe(value) }
    expect(values.get('hmd-scene')).toBe('live')
    expect(nextPreference(nextPreference(nextPreference('live')))).toBe('live')
    storage.setItem('hmd-scene', 'bad'); expect(readPreference(storage)).toBe('live')
    expect(readPreference({ getItem: () => { throw Error('denied') } })).toBe('live')
    expect(() => savePreference('off', { setItem: () => { throw Error('denied') } })).not.toThrow()
  })
  it('caps DPR and reduces small or low-power backing stores', () => {
    expect(renderDensity(1440, 3)).toBe(1.5)
    expect(renderDensity(390, 3)).toBe(1.125)
    expect(renderDensity(1440, 2, 4)).toBe(1.125)
  })
})
