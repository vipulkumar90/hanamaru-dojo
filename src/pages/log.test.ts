// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { act, createElement as h } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { MemoryRouter } from 'react-router-dom'
import { AppCtx } from '../api'
import { setLang } from '../i18n'
import { testSnapshot, type AuditEntry } from '../game/audit'
import type { Board, Template, Test } from '../game/types'
import Log from './Log'

const students = [{ id: 1, name: 'Yahui', color: '#123456' }, { id: 2, name: 'Ren', color: '#654321' }]
const template: Template = { id: 1, name: 'Vocabulary Test', sections: [{ key: 'kanji', label: 'Kanji', max: 5, items: 5, perItem: 1 }] }
const test: Test = { id: 1, date: '2026-12-14', templateId: 1, note: '', scores: [{ studentId: 1, sectionKey: 'kanji', value: 3, detail: null }] }
const before = testSnapshot(test, template, students)
const after = testSnapshot({ ...test, scores: [{ ...test.scores[0], value: 4 }] }, template, students)
const entry: AuditEntry = { id: 3, at: '2026-12-14 12:00:00', actor: 'sensei', action: 'test.edit', entity: 'test', entity_id: 1, label: 'Test 2026-12-14 (Vocabulary Test)', before, after }
const board: Board = { role: 'sensei', students, templates: [template], tests: [] }
let root: Root
let container: HTMLDivElement
beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
  localStorage.clear(); setLang('en')
  container = document.createElement('div'); document.body.appendChild(container); root = createRoot(container)
})
afterEach(async () => { await act(async () => root.unmount()); container.remove(); vi.restoreAllMocks(); vi.unstubAllGlobals() })
async function render(data: Board = board) {
  await act(async () => root.render(h(MemoryRouter, null, h(AppCtx.Provider, { value: { board: data, reload: async () => data, signOut: async () => {} } }, h(Log)))))
}
function button(text: string) { return [...container.querySelectorAll('button')].find((b) => b.textContent === text)! }

it('renders readable changes, native disclosure, filters and older pages in both languages', async () => {
  const fetcher = vi.fn().mockResolvedValueOnce(Response.json({ entries: [entry], nextBefore: 3 })).mockResolvedValueOnce(Response.json({ entries: [{ ...entry, id: 2, action: 'test.delete', after: null }], nextBefore: null }))
  vi.stubGlobal('fetch', fetcher)
  await render()
  expect(container.textContent).toContain('Yahui · Kanji3 → changed to 4')
  expect(container.textContent).not.toContain('Ren')
  expect(container.querySelector('details > summary')?.textContent).toBe('View details')
  expect(container.querySelector('time')?.dateTime).toBe('2026-12-14T12:00:00Z')
  await act(async () => button('Deletes').click())
  expect(container.querySelectorAll('.audit-entry')).toHaveLength(0)
  await act(async () => button('Load older').click())
  expect(fetcher.mock.calls[1][0]).toBe('/api/log?limit=200&before=3')
  expect(container.querySelectorAll('.audit-entry')).toHaveLength(1)
  expect(container.querySelector('.audit-deleted')?.textContent).toBe('Deleted')
  expect(container.textContent).toContain('3 → changed to No value')
  await act(async () => setLang('ja'))
  expect(container.querySelector('h1')?.textContent).toBe('変更記録')
  expect(container.textContent).toContain('漢字')
  expect(container.textContent).toContain('削除済み')
})
it('never fetches or renders log data for students', async () => {
  const fetcher = vi.fn()
  vi.stubGlobal('fetch', fetcher)
  await render({ role: 'student', me: students[0], templates: [template], tests: [], peers: [] })
  expect(fetcher).not.toHaveBeenCalled()
  expect(container.textContent).toBe('')
})
it('preserves the test label and explains oversized snapshots', async () => {
  vi.stubGlobal('fetch', vi.fn().mockResolvedValueOnce(Response.json({ entries: [{ ...entry, before: null, after: { omitted: true, reason: 'size_limit', bytes: 300000 } }], nextBefore: null })))
  await render()
  expect(container.querySelector('.audit-entry h2')?.textContent).toBe('Test 2026-12-14 (Vocabulary Test)')
  expect(container.textContent).toContain('This snapshot exceeded the size limit. Details are unavailable.')
})
it('shows an empty state and a retryable network error', async () => {
  vi.stubGlobal('fetch', vi.fn().mockRejectedValueOnce(new Error('Network error')).mockResolvedValueOnce(Response.json({ entries: [], nextBefore: null })))
  await render()
  expect(container.querySelector('[role="alert"]')?.textContent).toContain('Network error')
  await act(async () => button('Try again').click())
  expect(container.textContent).toContain('No changes recorded yet.')
})
