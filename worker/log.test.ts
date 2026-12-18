import { describe, expect, it, vi } from 'vitest'
import worker from './index'
import { makeCookie } from './session'

const request = (url: string, init?: RequestInit) => new Request(url, init) as Parameters<typeof worker.fetch>[0]

function fixture() {
  const all = vi.fn(async () => ({ results: [3, 2, 1].map((id) => ({ id, at: '2026-12-14 12:00:00', actor: 'sensei', action: 'student.add', entity: 'student', entity_id: id, label: 'Student Ren', before_json: null, after_json: '{"name":"Ren","color":"#123456"}' })) }))
  const bind = vi.fn(() => ({ first: async () => ({ value: 'configured' }), all }))
  const env = { SESSION_SECRET: 'local-test-secret', DB: { prepare: vi.fn(() => ({ bind })) } } as unknown as Env
  return { env, all, bind }
}

describe('sensei-only log API', () => {
  it('denies unauthenticated and student requests before reading log data', async () => {
    const { env, all } = fixture()
    const anonymous = await worker.fetch(request('http://localhost/api/log'), env)
    expect(anonymous.status).toBe(401)
    const cookie = await makeCookie(env.SESSION_SECRET, { role: 'student', id: 1 })
    const student = await worker.fetch(request('http://localhost/api/log', { headers: { Cookie: cookie } }), env)
    expect(student.status).toBe(403)
    expect(all).not.toHaveBeenCalled()
  })
  it('parses snapshots and paginates newest first with an exclusive id cursor', async () => {
    const { env, bind } = fixture()
    const cookie = await makeCookie(env.SESSION_SECRET, { role: 'sensei' })
    const response = await worker.fetch(request('http://localhost/api/log?limit=2&before=4', { headers: { Cookie: cookie } }), env)
    expect(response.status).toBe(200)
    const body = await response.json() as { entries: { id: number; before: null; after: { name: string }; after_json?: string }[]; nextBefore: number }
    expect(body.entries.map((e) => e.id)).toEqual([3, 2])
    expect(body.entries[0].after.name).toBe('Ren')
    expect(body.entries[0].before).toBeNull()
    expect(body.entries[0]).not.toHaveProperty('after_json')
    expect(body.nextBefore).toBe(2)
    expect(bind).toHaveBeenLastCalledWith(4, 3)
  })
  it.each(['before=-1', 'before=abc', 'before=0', 'before=9007199254740992', 'limit=0', 'limit=NaN'])('rejects invalid pagination: %s', async (query) => {
    const { env, all } = fixture()
    const cookie = await makeCookie(env.SESSION_SECRET, { role: 'sensei' })
    const response = await worker.fetch(request(`http://localhost/api/log?${query}`, { headers: { Cookie: cookie } }), env)
    expect(response.status).toBe(400)
    expect(all).not.toHaveBeenCalled()
  })
})
