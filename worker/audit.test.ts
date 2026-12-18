import { describe, expect, it, vi } from 'vitest'
import { audit } from './audit'

describe('audit failure handling', () => {
  it('puts mutations and log in one atomic batch', async () => {
    const insert = { run: vi.fn() }
    const bind = vi.fn(() => insert)
    const batch = vi.fn(async () => [])
    const env = { DB: { prepare: vi.fn(() => ({ bind })), batch } } as unknown as Env
    const mutation = {} as D1PreparedStatement
    await audit(env, { action: 'test.edit', entity: 'test', entityId: 2, label: 'Test' }, [mutation])
    expect(batch).toHaveBeenCalledExactlyOnceWith([mutation, insert])
    expect(bind).toHaveBeenCalledWith('test.edit', 'test', 2, 'Test', null, null)
  })
  it('retries rolled-back mutations without the failing audit insert', async () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {})
    try {
      const insert = {}
      const batch = vi.fn().mockRejectedValueOnce(new Error('no such table: audit_log')).mockResolvedValueOnce(['saved'])
      const env = { DB: { prepare: vi.fn(() => ({ bind: () => insert })), batch } } as unknown as Env
      const mutation = {} as D1PreparedStatement
      expect(await audit(env, { action: 'test.delete', entity: 'test', entityId: 2, label: 'Test' }, [mutation])).toEqual(['saved'])
      expect(batch.mock.calls).toEqual([[[mutation, insert]], [[mutation]]])
      expect(error).toHaveBeenCalledOnce()
    } finally { error.mockRestore() }
  })
  it('does not suppress an actual mutation failure', async () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {})
    try {
      const env = { DB: { prepare: vi.fn(() => { throw new Error('audit broken') }), batch: vi.fn().mockRejectedValue(new Error('mutation failed')) } } as unknown as Env
      await expect(audit(env, { action: 'test.edit', entity: 'test', entityId: 2, label: 'Test' }, [{} as D1PreparedStatement])).rejects.toThrow('mutation failed')
    } finally { error.mockRestore() }
  })
  it('ignores a standalone audit error after a successful mutation', async () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {})
    try {
      const env = { DB: { prepare: vi.fn(() => { throw new Error('missing audit table') }) } } as unknown as Env
      await expect(audit(env, { action: 'sensei.pin_change', entity: 'sensei', entityId: null, label: 'Sensei' })).resolves.toBeUndefined()
      expect(error).toHaveBeenCalledOnce()
    } finally { error.mockRestore() }
  })
})
