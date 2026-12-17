import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'

const styles = readFileSync('src/styles.css', 'utf8')

const rgb = (hex: string) => hex.match(/\w\w/g)!.map(value => parseInt(value, 16))
const mix = (front: number[], back: number[], alpha: number) => front.map((value, i) => value * alpha + back[i] * (1 - alpha))
const luminance = (color: number[]) => color.map(value => value / 255)
  .map(value => value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4)
  .reduce((sum, value, i) => sum + value * [0.2126, 0.7152, 0.0722][i], 0)
const contrast = (a: number[], b: number[]) => (Math.max(luminance(a), luminance(b)) + 0.05) / (Math.min(luminance(a), luminance(b)) + 0.05)

describe('paper protects text from every possible scene pixel', () => {
  for (const dark of [false, true]) it(`keeps ${dark ? 'night' : 'dusk'} text at 4.5:1 over the worst-case backdrop`, () => {
    const tokens = styles.match(dark ? /\[data-theme='dark'\] \{([^}]+)}/ : /^:root \{([^}]+)}/)![1]
    const token = (name: string) => rgb(tokens.match(new RegExp(`--${name}: #([\\da-f]{6});`))![1])
    const paper = token('paper'); const ink = token('ink')
    const surface = mix(paper, dark ? [255, 255, 255] : [0, 0, 0], 0.96)
    const text = [ink, token('muted'), token('stamp')]
    // The four existing student ink colours, with the stylesheet's theme tint.
    for (const color of ['2f4a7a', '5b7a3a', 'a4532f', '6b4a7a']) {
      text.push(mix(rgb(color), dark ? [255, 255, 255] : ink, dark ? 0.55 : 0.85))
    }
    for (const color of text) expect(contrast(color, surface)).toBeGreaterThanOrEqual(4.5)
    // Disabled controls retain readable text rather than lowering the whole element's opacity.
    expect(contrast(ink, mix(ink, paper, 0.12))).toBeGreaterThanOrEqual(4.5)
  })
})
