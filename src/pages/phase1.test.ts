// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, createElement as h } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { MemoryRouter } from 'react-router-dom'
import { AppCtx } from '../api'
import App from '../App'
import Today from './Today'
import Compare from './Compare'
import type { Board, Template } from '../game/types'

const template: Template = { id: 1, name: 'Standard', sections: [{ key: 'kanji', label: 'Kanji', max: 5, items: 5, perItem: 1 }] }
const board: Extract<Board, { role: 'sensei' }> = {
  role: 'sensei', students: [{ id: 1, name: 'Ren', color: '#123456' }, { id: 2, name: 'Aiko', color: '#654321' }],
  templates: [template, { ...template, id: 2, name: 'Same sections' }],
  tests: [{ id: 1, date: '2026-12-01', templateId: 1, note: 'Keep this class note.', scores: [{ studentId: 1, sectionKey: 'kanji', value: 3, detail: [1, 1, 1, 0, 0] }] }],
}

let root: Root
let container: HTMLDivElement
beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
  vi.stubGlobal('ResizeObserver', class { observe() {} disconnect() {} })
  localStorage.clear()
  container = document.createElement('div')
  document.body.appendChild(container)
  root = createRoot(container)
})
afterEach(async () => {
  await act(async () => root.unmount())
  container.remove()
  vi.unstubAllGlobals()
})

async function render(page: typeof Today | typeof Compare, data: Board = board, path = '/') {
  const context = { board: data, reload: vi.fn(async () => data), signOut: vi.fn(async () => {}) }
  await act(async () => root.render(h(MemoryRouter, { initialEntries: [path] }, h(AppCtx.Provider, { value: context }, h(page)))))
}

function button(text: string) {
  return [...container.querySelectorAll('button')].find((b) => b.textContent === text)!
}

describe('Phase 1 scoring fixes', () => {
  it('loads and sends the existing note while editing marks', async () => {
    const fetch = vi.fn(async () => new Response(JSON.stringify({ id: 1 })))
    vi.stubGlobal('fetch', fetch)
    await render(Today, board, '/?edit=1')
    expect(container.querySelector<HTMLInputElement>('#class-note')?.value).toBe('Keep this class note.')
    await act(async () => container.querySelector<HTMLButtonElement>('.mark')!.click())
    await act(async () => button('Save changes').click())
    const [path, init] = fetch.mock.calls[0] as unknown as [string, RequestInit]
    expect(path).toBe('/api/tests/1')
    expect(init.method).toBe('PUT')
    const body = JSON.parse(init.body as string)
    expect(body.note).toBe('Keep this class note.')
    expect(body.scores['1'].kanji.detail).toEqual([0, 1, 1, 0, 0])
  })
  it('retains marks, absence, and note when matching template keys change', async () => {
    await render(Today, board, '/?edit=1')
    const select = container.querySelector('select') as HTMLSelectElement
    await act(async () => {
      select.value = '2'
      select.dispatchEvent(new Event('change', { bubbles: true }))
    })
    expect([...container.querySelectorAll('.mark:not(:disabled)')].map((mark) => mark.getAttribute('data-v'))).toEqual(['1', '1', '1', '0', '0'])
    expect(container.querySelector<HTMLInputElement>('#class-note')?.value).toBe('Keep this class note.')
    expect([...container.querySelectorAll<HTMLInputElement>('.absent input')].map((input) => input.checked)).toEqual([false, true])
  })
  it.each(['Updated class note.', ''])('saves an explicitly edited note (%j)', async (note) => {
    const fetch = vi.fn(async () => new Response(JSON.stringify({ id: 1 })))
    vi.stubGlobal('fetch', fetch)
    await render(Today, board, '/?edit=1')
    const input = container.querySelector<HTMLInputElement>('#class-note')!
    expect(input.maxLength).toBe(200)
    await act(async () => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input, note)
      input.dispatchEvent(new Event('input', { bubbles: true }))
    })
    await act(async () => button('Save changes').click())
    const [, init] = fetch.mock.calls[0] as unknown as [string, RequestInit]
    expect(JSON.parse(init.body as string).note).toBe(note)
  })
  it('upgrades existing drafts without a note field', async () => {
    const now = new Date()
    const date = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`
    localStorage.setItem('hmd-draft', JSON.stringify({ at: date, date, templateId: 1, entries: { 1: { absent: false, items: { kanji: [1, 0, 0, 0, 0] } }, 2: { absent: false, items: { kanji: [0, 0, 0, 0, 0] } } } }))
    await render(Today)
    expect(container.querySelector<HTMLInputElement>('#class-note')?.value).toBe('')
    expect(container.querySelector('.mark')?.getAttribute('data-v')).toBe('1')
  })
})

describe('Phase 1 Compare access and controls', () => {
  it.each([0, 1])('shows a calm empty state for %i students', async (count) => {
    await render(Compare, { ...board, students: board.students.slice(0, count) })
    expect(container.textContent).toContain('Once two students are here')
    expect(container.querySelector('a')?.getAttribute('href')).toBe('/students')
  })
  it('defaults to percent, switches to raw scores, and labels absence', async () => {
    await render(Compare)
    const toggle = container.querySelector<HTMLInputElement>('.compare-toggle input')!
    expect(toggle.checked).toBe(true)
    expect(container.querySelector('.compare-legend')?.textContent).toContain('60%')
    expect(container.querySelector('.compare-tests')?.textContent).toContain('absent')
    await act(async () => toggle.click())
    expect(container.querySelector('.compare-legend')?.textContent).toContain('3 pts')
    expect(container.querySelector('.compare-tests')?.textContent).toContain('3 / 5')
  })
  it('uses the first two students when more than two are present', async () => {
    await render(Compare, { ...board, students: [...board.students, { id: 3, name: 'Third', color: '#111111' }] })
    expect(container.textContent).toContain('Showing the first two active students.')
    expect(container.querySelector('.compare-legend')?.textContent).not.toContain('Third')
  })
  it('does not expose the Compare route or navigation to a student', async () => {
    const student: Board = { role: 'student', me: board.students[0], tests: board.tests, templates: board.templates, peers: [] }
    vi.stubGlobal('fetch', vi.fn(async (path: string) => new Response(JSON.stringify(path === '/api/session' ? { session: { role: 'student', id: 1 }, needSetup: false } : student))))
    await act(async () => root.render(h(MemoryRouter, { initialEntries: ['/compare'] }, h(App))))
    expect(container.querySelector('a[href="/compare"]')).toBeNull()
    expect(container.querySelector('.compare')).toBeNull()
    expect(container.textContent).toContain('Score trend')
  })
})
