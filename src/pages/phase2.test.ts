// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, createElement as h, type ComponentType } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { MemoryRouter } from 'react-router-dom'
import App from '../App'
import { AppCtx } from '../api'
import { bonusLabel, dictionaries, errorText, getLang, sectionLabel, setLang, t, type TranslationKey } from '../i18n'
import { ACHIEVEMENTS, analyze } from '../game/analyze'
import type { Board, Test } from '../game/types'
import Today from './Today'
import History from './History'
import Students from './Students'
import StudentBoard from './StudentBoard'
import Compare from './Compare'

const template = { id: 1, name: 'Vocabulary Test', sections: [
  { key: 'kanji', label: 'Kanji Reading', max: 5, items: 5, perItem: 1 },
  { key: 'vocab', label: 'Vocabulary', max: 5, items: 5, perItem: 1 },
  { key: 'speaking', label: 'Speaking', max: 10, items: 5, perItem: 2 },
] }
const students = [{ id: 1, name: 'Ren', color: '#123456' }, { id: 2, name: 'Aiko', color: '#654321' }]
const test = (id: number): Test => ({ id, templateId: 1, date: `2026-12-${String(id).padStart(2, '0')}`, note: '', scores: students.flatMap((student) => template.sections.map((section) => ({ studentId: student.id, sectionKey: section.key, value: section.max, detail: Array<number>(5).fill(section.perItem) }))) })
const board: Extract<Board, { role: 'sensei' }> = { role: 'sensei', templates: [template], students, tests: [test(1), test(2), test(3)] }
const studentBoard: Board = { role: 'student', templates: board.templates, me: students[0], tests: board.tests, peers: [] }
let root: Root
let container: HTMLDivElement
beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
  vi.stubGlobal('ResizeObserver', class { observe() {} disconnect() {} })
  localStorage.clear()
  setLang('en')
  container = document.createElement('div')
  document.body.appendChild(container)
  root = createRoot(container)
})
afterEach(async () => {
  await act(async () => root.unmount())
  container.remove()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
  localStorage.clear()
})
async function render(Page: ComponentType, data: Board = board, path = '/') {
  const context = { board: data, reload: vi.fn(async () => data), signOut: vi.fn(async () => {}) }
  await act(async () => root.render(h(MemoryRouter, { initialEntries: [path] }, h(AppCtx.Provider, { value: context }, h(Page)))))
}
async function unmountPage() { await act(async () => root.render(null)) }

describe('Phase 2 language', () => {
  it('defaults to navigator Japanese, honors persisted language, and rejects invalid preferences', () => {
    localStorage.clear()
    vi.spyOn(navigator, 'language', 'get').mockReturnValue('ja-JP')
    expect(getLang()).toBe('ja')
    localStorage.setItem('hmd-lang', 'invalid')
    expect(getLang()).toBe('ja')
    setLang('en')
    expect(getLang()).toBe('en')
    expect(document.documentElement.lang).toBe('en')
  })
  it('has matching dictionaries, complete achievement translations, and no unfilled substitutions', () => {
    setLang('ja')
    expect(Object.keys(dictionaries.en)).toEqual(Object.keys(dictionaries.ja))
    for (const key of Object.keys(dictionaries.en) as TranslationKey[]) {
      expect([...dictionaries.en[key].matchAll(/\{\w+\}/g)].map((m) => m[0]).sort()).toEqual([...dictionaries.ja[key].matchAll(/\{\w+\}/g)].map((m) => m[0]).sort())
    }
    for (const achievement of ACHIEVEMENTS) {
      expect(t(achievement.name)).not.toBe(achievement.name)
      expect(t(achievement.desc)).not.toBe(achievement.desc)
    }
    expect(bonusLabel('2 perfect sections')).toBe('2項目で満点')
    expect(bonusLabel('3-test streak')).toBe('テスト3回連続参加')
    expect(sectionLabel(template.sections[0])).toBe('漢字')
  })
  it.each([
    ['Today', Today, board, '今日のテスト'], ['History', History, board, '語彙テスト'], ['Students', Students, board, '受講者'],
    ['StudentBoard', StudentBoard, studentBoard, '点数の変化'], ['Compare', Compare, board, '点差の変化'],
  ] as const)('updates %s in place when the language changes', async (_name, Page, data, expected) => {
    await render(Page, data)
    await act(async () => setLang('ja'))
    expect(container.textContent).toContain(expected)
    expect(container.textContent).not.toMatch(/\{\w+\}/)
    expect(document.documentElement.lang).toBe('ja')
    if (Page === Compare) expect(container.textContent).not.toMatch(/Awaiting|personal best|percentage points|perfect|attended/)
  })
  it('exposes a working login toggle next to the theme toggle', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify({ session: null, needSetup: false }))))
    await act(async () => root.render(h(MemoryRouter, null, h(App))))
    const button = [...container.querySelectorAll('button')].find((b) => b.textContent === '日本語')!
    await act(async () => button.click())
    expect(localStorage.getItem('hmd-lang')).toBe('ja')
    expect(container.textContent).toContain('学習記録を開く')
    expect(button.parentElement?.textContent).toContain('ライト／ダーク')
    expect(button.textContent).toBe('English')
  })
  it('localizes known, dynamic, network and unknown errors', () => {
    setLang('ja')
    expect(errorText('Wrong PIN')).toBe('暗証番号を確認してください。')
    expect(errorText('Bad score for speaking')).toBe(t('Bad score'))
    expect(errorText('Failed to fetch')).toBe(t('Network error'))
    expect(errorText('unrecognized server response')).toBe(t('Something went wrong'))
  })
  it('keeps the language toggle usable when storage writes fail', async () => {
    await render(Compare)
    const spy = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('QuotaExceededError') })
    await act(async () => setLang('ja'))
    expect(container.textContent).toContain('点差の変化')
    expect(document.documentElement.lang).toBe('ja')
    spy.mockRestore()
    await act(async () => setLang('en'))
  })
})

describe('Student-column scoring', () => {
  it('keeps each student’s total, three sections and bottom absence control together in keyboard order', async () => {
    await render(Today)
    const columns = [...container.querySelectorAll('.entry > article.who')]
    expect(columns).toHaveLength(2)
    expect(columns.map((column) => column.querySelector('h2')?.textContent)).toEqual(['Ren', 'Aiko'])
    for (const column of columns) {
      expect([...column.querySelectorAll('.row > div:first-child')].map((row) => row.textContent)).toEqual(['Kanji Reading0 / 5', 'Vocabulary0 / 5', 'Speaking0 / 10'])
      expect(column.querySelectorAll('.mark')).toHaveLength(15)
      expect(column.lastElementChild?.className).toBe('absent')
      expect(column.querySelector('.absent')?.textContent).toContain('Absent today')
    }
    expect(container.querySelector('.scoring-summary, .scoring-section, .scoring-row')).toBeNull()
    expect(container.textContent).toContain('Tap a circle to score it. Speaking circles go 0, 1, 2 points.')
    const marks = [...container.querySelectorAll<HTMLButtonElement>('.mark')]
    expect(marks.map((mark) => mark.getAttribute('aria-label'))).toEqual(students.flatMap((student) => template.sections.flatMap((section) => Array.from({ length: 5 }, (_, i) => `${student.name}, ${section.label} item ${i + 1}: 0 of ${section.perItem} points`))))
    await act(async () => { marks[0].click(); marks[15].click(); marks[10].click() })
    await act(async () => marks[10].click())
    expect([...container.querySelectorAll('.entry .total')].map((total) => total.textContent)).toEqual(['3 / 20', '1 / 20'])
    expect([...container.querySelectorAll('.row .num')].map((score) => score.textContent)).toEqual(['1 / 5', '0 / 5', '2 / 10', '1 / 5', '0 / 5', '0 / 10'])
  })
  it('dims and disables every absent row, excludes it on save, and restores marks and draft state', async () => {
    const fetch = vi.fn(async () => new Response(JSON.stringify({ id: 4 })))
    vi.stubGlobal('fetch', fetch)
    await render(Today)
    await act(async () => container.querySelector<HTMLButtonElement>('.mark')!.click())
    const absent = container.querySelector<HTMLInputElement>('.absent input')!
    await act(async () => absent.click())
    expect(container.querySelectorAll('.entry .who[data-absent]')).toHaveLength(1)
    expect(container.querySelectorAll('.mark:disabled')).toHaveLength(15)
    expect(container.querySelector('.entry .total')?.getAttribute('aria-label')).toBe('Ren: absent')
    expect(JSON.parse(localStorage.getItem('hmd-draft')!).entries['1'].absent).toBe(true)
    await unmountPage()
    await render(Today)
    expect(container.querySelectorAll('.mark:disabled')).toHaveLength(15)
    await act(async () => container.querySelector<HTMLInputElement>('.absent input')!.click())
    expect(container.querySelectorAll('.mark:disabled')).toHaveLength(0)
    expect(container.querySelector('.entry .total')?.textContent).toBe('1 / 20')
    await act(async () => {
      for (const toggle of container.querySelectorAll<HTMLInputElement>('.absent input')) toggle.click()
    })
    const save = [...container.querySelectorAll('button')].find((button) => button.textContent === 'Save and stamp')!
    expect(save.disabled).toBe(true)
    await act(async () => container.querySelectorAll<HTMLInputElement>('.absent input')[1].click())
    await act(async () => save.click())
    const [, init] = fetch.mock.calls[0] as unknown as [string, RequestInit]
    expect(Object.keys(JSON.parse(init.body as string).scores)).toEqual(['2'])
  })
  it('localizes student-specific marks and absence controls in Japanese', async () => {
    setLang('ja')
    await render(Today)
    expect(container.querySelector('.mark')?.getAttribute('aria-label')).toBe('Ren、漢字の1問目：1点中0点')
    expect(container.querySelector('.absent input')?.getAttribute('aria-label')).toBe('Ren：今日は欠席')
    expect(container.querySelector('.absent')?.textContent).toContain('欠席')
  })
})

describe('Phase 2 board arrivals and saved results', () => {
  it('presses a new stamp once and persists/dismisses a level notice per student', async () => {
    localStorage.setItem('hmd-seen-1', '1')
    await render(StudentBoard, studentBoard)
    expect(container.querySelectorAll('.thump')).toHaveLength(1)
    expect(container.querySelector('.level-bookmark')?.textContent).toContain(`Level ${analyze(board.tests, board.templates, 1).level.level}`)
    expect(localStorage.getItem('hmd-stamp-seen-1')).toBe('3')
    await act(async () => container.querySelector<HTMLButtonElement>('.level-bookmark button')!.click())
    expect(container.querySelector('.level-bookmark')).toBeNull()
    await unmountPage()
    await render(StudentBoard, studentBoard)
    expect(container.querySelector('.thump')).toBeNull()
    expect(container.querySelector('.level-bookmark')).toBeNull()
    await unmountPage()
    await render(StudentBoard, { ...studentBoard, me: students[1] } as Board)
    expect(container.querySelector('.thump')).not.toBeNull()
    expect(container.querySelector('.level-bookmark')).not.toBeNull()
  })
  it('presses a later attended test, without repeating an unchanged level notice', async () => {
    const level = analyze(board.tests, board.templates, 1).level.level
    localStorage.setItem('hmd-seen-1', String(level))
    localStorage.setItem('hmd-stamp-seen-1', '2')
    await render(StudentBoard, studentBoard)
    expect(container.querySelector('.thump')).not.toBeNull()
    expect(container.querySelector('.level-bookmark')).toBeNull()
  })
  it('keeps the freshly saved edit result visible, with an animated stamp and Japanese bonuses', async () => {
    setLang('ja')
    vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify({ id: 3 }))))
    await render(Today, board, '/?edit=3')
    const save = [...container.querySelectorAll('button')].find((b) => b.textContent === '変更を保存')!
    await act(async () => save.click())
    expect(container.textContent).toContain('保存しました')
    expect(container.querySelectorAll('.thump')).toHaveLength(2)
    expect(container.textContent).toContain('3項目で満点')
    expect(container.textContent).not.toContain('perfect section')
    expect(container.querySelector('.scoring')).toBeNull()
  })
  it('shows a useful one-student state and a board without scores', async () => {
    setLang('ja')
    await render(Students, { ...board, students: students.slice(0, 1) })
    expect(container.textContent).toContain('最初の受講者を登録しました')
    await unmountPage()
    await render(StudentBoard, { ...studentBoard, tests: [] } as Board)
    expect(container.textContent).toContain('学習記録の準備ができました')
    expect(container.querySelector('.thump')).toBeNull()
  })
})
