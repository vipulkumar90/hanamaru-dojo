import { snapshotJson, type AuditAction, type AuditSnapshot } from '../src/game/audit'

type Entry = { action: AuditAction; entity: 'test' | 'student' | 'sensei'; entityId: number | null; label: string; before?: AuditSnapshot | null; after?: AuditSnapshot | null; newTest?: boolean }

// D1 batches roll back completely on failure. Retry the mutation alone if the
// combined transaction fails, so a missing/broken audit table cannot block work.
export async function audit(env: Env, entry: Entry, mutations?: D1PreparedStatement[]) {
  try {
    const statement = env.DB.prepare(`INSERT INTO audit_log(actor,action,entity,entity_id,label,before_json,after_json) VALUES('sensei',?,?,${entry.newTest ? '(SELECT MAX(id) FROM tests)' : '?'},?,?,?)`)
    const values = [entry.action, entry.entity, ...(!entry.newTest ? [entry.entityId] : []), entry.label, snapshotJson(entry.before ?? null), snapshotJson(entry.after ?? null)]
    const insert = statement.bind(...values)
    if (mutations) return await env.DB.batch([...mutations, insert])
    await insert.run()
  } catch (error) {
    console.error('Audit insert failed; preserving the mutation', error)
    if (mutations) return await env.DB.batch(mutations)
  }
}
