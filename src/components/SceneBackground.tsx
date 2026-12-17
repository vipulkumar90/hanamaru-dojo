import { useEffect, useRef } from 'react'
import { bakeArt, type Art } from '../scene/paint'
import { paintFrame } from '../scene/animate'
import { govern, moodFromTheme, readPreference, renderDensity, SCENE_EVENT, SCENE_KEY, type Governor } from '../scene/helpers'

export function SceneBackground() {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const canvas = ref.current
    if (!canvas || !window.matchMedia || typeof Path2D === 'undefined') return
    const c = canvas.getContext('2d')
    if (!c) return
    // QA only, read once: ?mood=dusk|night&still=1 gives a seeded, fixed-time print.
    const params = new URLSearchParams(window.location.search)
    const override = params.get('mood')
    if (override === 'night' || override === 'dusk') document.documentElement.dataset.theme = override === 'night' ? 'dark' : 'light'
    const forcedStill = params.get('still') === '1'
    const reduced = matchMedia('(prefers-reduced-motion: reduce)')
    const finePointer = matchMedia('(pointer: fine)')
    let preference = readPreference()
    let art: Art | undefined
    let width = 0; let height = 0; let density = 1
    let frame = 0; let resizeTimer = 0; let clock = forcedStill ? 12 : 0; let previous = 0; let lastPaint = 0
    let pointer = 0; let targetPointer = 0
    let governor: Governor = { level: 0, slowFrames: 0 }
    let fading: HTMLCanvasElement | undefined
    let fadeStart = 0
    const moving = () => preference === 'live' && !forcedStill && !reduced.matches && governor.level < 3
    const draw = (now: number) => {
      if (!art || preference === 'off') return
      c.setTransform(density, 0, 0, density, 0, 0)
      paintFrame(c, art, width, height, clock, governor.level, pointer)
      if (fading) {
        const alpha = Math.max(0, 1 - (now - fadeStart) / 1200)
        c.globalAlpha = alpha; c.drawImage(fading, 0, 0, width, height); c.globalAlpha = 1
        if (!alpha) fading = undefined
      }
    }
    const tick = (now: number) => {
      frame = 0
      if (document.hidden || !moving()) return
      const elapsed = previous ? now - previous : 16.7
      previous = now
      clock += Math.min(elapsed, 100) / 1000
      if (now - lastPaint >= (governor.level >= 2 ? 32 : 15)) {
        const start = performance.now()
        pointer += (targetPointer - pointer) * 0.035
        draw(now)
        // Measure both delivered frame interval and paint cost, excluding deliberate skips.
        governor = govern(governor, Math.max(elapsed, performance.now() - start))
        canvas.dataset.quality = String(governor.level)
        lastPaint = now
      }
      if (moving()) frame = requestAnimationFrame(tick)
    }
    const stop = () => { cancelAnimationFrame(frame); frame = 0; previous = 0 }
    const start = () => { if (!frame && moving() && !document.hidden) frame = requestAnimationFrame(tick) }
    const bake = (transition = false) => {
      stop()
      if (preference === 'off') {
        canvas.hidden = true; art = undefined; fading = undefined
        // Release all cached art and the backing store while Off.
        canvas.width = 1; canvas.height = 1
        return
      }
      canvas.hidden = false
      if (transition && art && moving()) {
        fading = document.createElement('canvas'); fading.width = canvas.width; fading.height = canvas.height
        fading.getContext('2d')!.drawImage(canvas, 0, 0); fadeStart = performance.now()
      } else fading = undefined
      width = innerWidth; height = innerHeight
      density = renderDensity(width, devicePixelRatio || 1, navigator.hardwareConcurrency)
      canvas.width = Math.round(width * density); canvas.height = Math.round(height * density)
      art = bakeArt(width, height, density, moodFromTheme(document.documentElement.dataset.theme))
      draw(performance.now()); start()
    }
    const resize = () => { clearTimeout(resizeTimer); resizeTimer = window.setTimeout(() => bake(), 180) }
    const visibility = () => { if (document.hidden) stop(); else start() }
    const updatePreference = () => {
      preference = readPreference(); governor = { level: 0, slowFrames: 0 }; bake()
    }
    const storage = (event: StorageEvent) => { if (event.key === SCENE_KEY || !event.key) updatePreference() }
    const motion = () => { stop(); fading = undefined; pointer = 0; draw(performance.now()); start() }
    const move = (event: PointerEvent) => {
      if (finePointer.matches && event.pointerType !== 'touch' && !reduced.matches) targetPointer = (event.clientX / innerWidth - 0.5) * 6
    }
    const theme = new MutationObserver(() => bake(true))
    theme.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] })
    bake()
    addEventListener('resize', resize); addEventListener('pointermove', move, { passive: true })
    addEventListener(SCENE_EVENT, updatePreference); addEventListener('storage', storage)
    document.addEventListener('visibilitychange', visibility); reduced.addEventListener('change', motion)
    return () => {
      stop(); clearTimeout(resizeTimer); theme.disconnect()
      removeEventListener('resize', resize); removeEventListener('pointermove', move)
      removeEventListener(SCENE_EVENT, updatePreference); removeEventListener('storage', storage)
      document.removeEventListener('visibilitychange', visibility); reduced.removeEventListener('change', motion)
    }
  }, [])
  return <canvas ref={ref} className="scene-background" aria-hidden="true" />
}
