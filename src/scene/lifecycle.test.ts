// @vitest-environment jsdom
import { act, createElement } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { SceneBackground } from '../components/SceneBackground'
import { DisplayTools } from '../components/DisplayTools'
import { setLang } from '../i18n'
import { bakeArt } from './paint'
import { paintFrame } from './animate'
import { savePreference, SCENE_EVENT } from './helpers'

vi.mock('./paint', () => ({ bakeArt: vi.fn(() => ({})) }))
vi.mock('./animate', () => ({ paintFrame: vi.fn() }))

let root: Root
let host: HTMLDivElement
let reduced = false
let hidden = false
let motionListener: (() => void) | undefined
const frames = new Map<number, FrameRequestCallback>()
let frameId = 0
const context = { setTransform: vi.fn(), drawImage: vi.fn(), globalAlpha: 1 }

beforeEach(() => {
  vi.useFakeTimers()
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
  vi.stubGlobal('Path2D', class {})
  reduced = false; hidden = false; frames.clear(); motionListener = undefined
  vi.stubGlobal('matchMedia', (query: string) => ({
    get matches() { return query.includes('reduced-motion') ? reduced : true },
    addEventListener: (_event: string, listener: () => void) => { if (query.includes('reduced-motion')) motionListener = listener },
    removeEventListener: vi.fn(),
  }))
  vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) => { frames.set(++frameId, callback); return frameId })
  vi.stubGlobal('cancelAnimationFrame', (id: number) => frames.delete(id))
  vi.spyOn(document, 'hidden', 'get').mockImplementation(() => hidden)
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(context as unknown as CanvasRenderingContext2D)
  localStorage.clear(); setLang('en'); history.replaceState(null, '', '/')
  document.documentElement.dataset.theme = 'light'
  host = document.createElement('div'); document.body.appendChild(host); root = createRoot(host)
})

afterEach(async () => {
  await act(async () => root.unmount())
  host.remove(); vi.clearAllMocks(); vi.restoreAllMocks(); vi.unstubAllGlobals(); vi.useRealTimers()
})

async function mount(tools = false) {
  await act(async () => root.render(createElement('div', null, createElement(SceneBackground), tools && createElement(DisplayTools))))
}

describe('landscape lifecycle', () => {
  it('renders one still without scheduling motion for the system preference', async () => {
    reduced = true
    await mount()
    expect(paintFrame).toHaveBeenCalledTimes(1)
    expect(frames.size).toBe(0)
    expect(host.querySelector('canvas')?.getAttribute('aria-hidden')).toBe('true')
  })

  it('honors fixed-time QA mood and still parameters without persisting the override', async () => {
    history.replaceState(null, '', '/?mood=night&still=1')
    await mount()
    expect(document.documentElement.dataset.theme).toBe('dark')
    expect(vi.mocked(bakeArt).mock.calls[0][3]).toBe('night')
    expect(vi.mocked(paintFrame).mock.calls[0][4]).toBe(12)
    expect(frames.size).toBe(0)
    expect(localStorage.getItem('hmd-theme')).toBe(null)
  })

  it('pauses while hidden, resumes without time jumps, and cleans up its loop', async () => {
    await mount()
    expect(frames.size).toBe(1)
    hidden = true; document.dispatchEvent(new Event('visibilitychange'))
    expect(frames.size).toBe(0)
    hidden = false; document.dispatchEvent(new Event('visibilitychange'))
    expect(frames.size).toBe(1)
    await act(async () => root.render(null))
    expect(frames.size).toBe(0)
  })

  it('takes a snapshot on theme changes and uses the new palette', async () => {
    await mount()
    await act(async () => { document.documentElement.dataset.theme = 'dark' })
    expect(vi.mocked(bakeArt).mock.lastCall?.[3]).toBe('night')
    expect(context.drawImage).toHaveBeenCalled()
    expect(frames.size).toBe(1)
  })

  it('debounces repeated resize events into one re-bake', async () => {
    await mount()
    for (let i = 0; i < 5; i++) window.dispatchEvent(new Event('resize'))
    expect(bakeArt).toHaveBeenCalledTimes(1)
    await act(async () => vi.advanceTimersByTime(180))
    expect(bakeArt).toHaveBeenCalledTimes(2)
  })

  it('cycles the real display control, persists it, and releases art while Off', async () => {
    await mount(true)
    const button = [...host.querySelectorAll('button')].find(b => b.textContent === 'Scene: Live')!
    await act(async () => button.click())
    expect(localStorage.getItem('hmd-scene')).toBe('still')
    expect(button.textContent).toBe('Scene: Still'); expect(frames.size).toBe(0)
    await act(async () => button.click())
    expect(host.querySelector('canvas')?.hidden).toBe(true)
    expect(host.querySelector('canvas')?.width).toBe(1)
    await act(async () => button.click())
    expect(button.textContent).toBe('Scene: Live'); expect(frames.size).toBe(1)
  })

  it('responds to reduced-motion changes and a persisted Off preference', async () => {
    await mount()
    reduced = true; motionListener?.()
    expect(frames.size).toBe(0)
    savePreference('off'); window.dispatchEvent(new Event(SCENE_EVENT))
    expect(host.querySelector('canvas')?.hidden).toBe(true)
  })
})
