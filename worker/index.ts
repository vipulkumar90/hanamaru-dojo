import { hashPin, hmac, randomPin, safeEqual, verifyPin } from './crypto'
import { clearCookie, makeCookie, readSession, type Session } from './session'
import { analyze, partnerMap } from '../src/game/analyze'
import type { Board, SaveBody, Template, Test } from '../src/game/types'
import { snapshotsEqual, studentSnapshot, testSnapshot, type AuditSnapshot } from '../src/game/audit'
import { audit } from './audit'

const COLORS = ['#2f4a7a', '#5b7a3a', '#a4532f', '#6b4a7a']
const MAX_FAILS = 10
const LOCK_SECONDS = 5 * 60

class HttpError extends Error {
  constructor(
    public status: number,
    msg: string,
  ) {
    super(msg)
  }
}
const bad = (msg: string, status = 400) => new HttpError(status, msg)
const isPin = (s: unknown): s is string => typeof s === 'string' && /^\d{6,12}$/.test(s)

async function getSetting(env: Env, key: string) {
  return (await env.DB.prepare('SELECT value FROM settings WHERE key=?').bind(key).first<{ value: string }>())?.value ?? null
}

async function pinTaken(env: Env, pin: string): Promise<boolean> {
  const sensei = await getSetting(env, 'sensei_pin')
  if (sensei && (await verifyPin(pin, sensei))) return true
  const h = await hmac(env.SESSION_SECRET, `pin:${pin}`)
  return !!(await env.DB.prepare('SELECT 1 FROM students WHERE pin_hmac=?').bind(h).first())
}

async function newStudentPin(env: Env): Promise<{ pin: string; h: string }> {
  for (;;) {
    const pin = randomPin()
    if (!(await pinTaken(env, pin))) return { pin, h: await hmac(env.SESSION_SECRET, `pin:${pin}`) }
  }
}

async function login(env: Env, req: Request, pin: unknown): Promise<Session> {
  const key = req.headers.get('CF-Connecting-IP') ?? 'local'
  const now = Math.floor(Date.now() / 1000)
  const a = await env.DB.prepare('SELECT count, locked_until FROM attempts WHERE key=?').bind(key).first<{ count: number; locked_until: number }>()
  if (a && a.locked_until > now) throw bad('Too many tries. Wait a few minutes.', 429)
  let s: Session | null = null
  if (isPin(pin)) {
    const sensei = await getSetting(env, 'sensei_pin')
    if (sensei && (await verifyPin(pin, sensei))) s = { role: 'sensei' }
    else {
      const h = await hmac(env.SESSION_SECRET, `pin:${pin}`)
      const row = await env.DB.prepare('SELECT id FROM students WHERE pin_hmac=? AND archived=0').bind(h).first<{ id: number }>()
      if (row) s = { role: 'student', id: row.id }
    }
  }
  if (!s) {
    const count = (a?.count ?? 0) + 1
    await env.DB.prepare('INSERT INTO attempts(key,count,locked_until) VALUES(?,?,?) ON CONFLICT(key) DO UPDATE SET count=?, locked_until=?')
      .bind(key, count, count >= MAX_FAILS ? now + LOCK_SECONDS : 0, count >= MAX_FAILS ? 0 : count, count >= MAX_FAILS ? now + LOCK_SECONDS : 0)
      .run()
    throw bad('Wrong PIN', 401)
  }
  await env.DB.prepare('DELETE FROM attempts WHERE key=?').bind(key).run()
  return s
}

async function templates(env: Env): Promise<Template[]> {
  const { results } = await env.DB.prepare('SELECT id,name,sections FROM templates ORDER BY id').all<{ id: number; name: string; sections: string }>()
  return results.map((r) => ({ id: r.id, name: r.name, sections: JSON.parse(r.sections) }))
}

async function board(env: Env, s: Session): Promise<Board> {
  const sid = s.role === 'student' ? s.id : null
  const [{ results: students }, tpls, { results: tests }, { results: scores }] = await Promise.all([
    env.DB.prepare('SELECT id,name,color FROM students WHERE archived=0 ORDER BY id').all<{ id: number; name: string; color: string }>(),
    templates(env),
    env.DB.prepare('SELECT id,date,template_id,note FROM tests ORDER BY date,id').all<{ id: number; date: string; template_id: number; note: string }>(),
    env.DB.prepare('SELECT test_id,student_id,section_key,value,detail FROM scores').all<{ test_id: number; student_id: number; section_key: string; value: number; detail: string | null }>(),
  ])
  const full: Test[] = tests.map((t) => ({
    id: t.id, date: t.date, templateId: t.template_id, note: t.note,
    scores: scores.filter((r) => r.test_id === t.id).map((r) => ({
      studentId: r.student_id, sectionKey: r.section_key, value: r.value, detail: r.detail ? JSON.parse(r.detail) : null,
    })),
  }))
  if (sid === null) return { role: 'sensei', students, templates: tpls, tests: full }
  const me = students.find((x) => x.id === sid)
  if (!me) throw bad('Unknown student', 401)
  return {
    role: 'student', me, templates: tpls,
    tests: full.map((t) => ({ ...t, scores: t.scores.filter((r) => r.studentId === sid) })),
    peers: students.filter((x) => x.id !== sid).map((p) => ({
      ...p,
      ...((a) => ({ xp: a.xp, level: a.level.level }))(analyze(full, tpls, p.id, partnerMap(full, p.id))),
      totals: full.flatMap((t) => {
        const mine = t.scores.filter((r) => r.studentId === p.id)
        return mine.length ? [{ testId: t.id, date: t.date, total: mine.reduce((n, r) => n + r.value, 0) }] : []
      }),
    })),
  }
}

async function readTest(env: Env, id: number, tpls: Template[], students: { id: number; name: string }[]) {
  const row = await env.DB.prepare('SELECT id,date,template_id,note FROM tests WHERE id=?').bind(id).first<{ id: number; date: string; template_id: number; note: string }>()
  if (!row) throw bad('Not found', 404)
  const { results } = await env.DB.prepare('SELECT student_id,section_key,value,detail FROM scores WHERE test_id=?').bind(id).all<{ student_id: number; section_key: string; value: number; detail: string | null }>()
  const tpl = tpls.find((t) => t.id === row.template_id)
  if (!tpl) throw bad('Unknown template')
  return testSnapshot({ id, date: row.date, templateId: row.template_id, note: row.note, scores: results.map((s) => ({ studentId: s.student_id, sectionKey: s.section_key, value: s.value, detail: s.detail ? JSON.parse(s.detail) : null })) }, tpl, students)
}

async function saveTest(env: Env, id: number | null, b: SaveBody) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(b.date ?? '')) throw bad('Bad date')
  const tpls = await templates(env)
  const tpl = tpls.find((t) => t.id === b.templateId)
  if (!tpl) throw bad('Unknown template')
  const { results: known } = await env.DB.prepare('SELECT id,name,archived FROM students ORDER BY id').all<{ id: number; name: string; archived: number }>()
  const stmts: D1PreparedStatement[] = []
  const rows: [number, string, number, string | null][] = []
  for (const [sidStr, secs] of Object.entries(b.scores ?? {})) {
    const sid = Number(sidStr)
    if (!known.some((k) => k.id === sid && !k.archived)) throw bad('Unknown student')
    for (const sec of tpl.sections) {
      const v = secs[sec.key]
      if (!v) continue
      if (!Number.isInteger(v.value) || v.value < 0 || v.value > sec.max) throw bad(`Bad score for ${sec.key}`)
      const d = v.detail
      if (d && (!Array.isArray(d) || d.length > sec.items || d.some((x) => !Number.isInteger(x) || x < 0 || x > sec.perItem))) throw bad('Bad detail')
      rows.push([sid, sec.key, v.value, d ? JSON.stringify(d) : null])
    }
  }
  if (!rows.length) throw bad('No scores')
  const note = (b.note ?? '').slice(0, 200)
  const before = id === null ? null : await readTest(env, id, tpls, known)
  const after = testSnapshot({ id: id ?? 0, date: b.date, templateId: b.templateId, note, scores: rows.map(([studentId, sectionKey, value, detail]) => ({ studentId, sectionKey, value, detail: detail ? JSON.parse(detail) : null })) }, tpl, known)
  if (before && snapshotsEqual(before, after)) return { id }
  if (id === null) {
    stmts.push(env.DB.prepare('INSERT INTO tests(date,template_id,note) VALUES(?,?,?)').bind(b.date, b.templateId, note))
  } else {
    stmts.push(env.DB.prepare('UPDATE tests SET date=?,template_id=?,note=? WHERE id=?').bind(b.date, b.templateId, note, id))
    stmts.push(env.DB.prepare('DELETE FROM scores WHERE test_id=?').bind(id))
  }
  for (const [sid, key, v, d] of rows) {
    stmts.push(id === null
      ? env.DB.prepare('INSERT INTO scores(test_id,student_id,section_key,value,detail) VALUES((SELECT MAX(id) FROM tests),?,?,?,?)').bind(sid, key, v, d)
      : env.DB.prepare('INSERT INTO scores(test_id,student_id,section_key,value,detail) VALUES(?,?,?,?,?)').bind(id, sid, key, v, d))
  }
  const results = await audit(env, { action: id === null ? 'test.create' : 'test.edit', entity: 'test', entityId: id, label: `Test ${b.date} (${tpl.name})`, before, after, newTest: id === null }, stmts)
  return { id: id ?? results![0].meta.last_row_id }
}

async function route(req: Request, env: Env): Promise<Response> {
  const url = new URL(req.url)
  const path = url.pathname
  const method = req.method
  if (method !== 'GET' && !(req.headers.get('Content-Type') ?? '').includes('application/json')) throw bad('JSON only', 415)
  const body = async <T,>() => (await req.json().catch(() => { throw bad('Bad JSON') })) as T

  const session = await readSession(env.SESSION_SECRET, req)
  const needSetup = !(await getSetting(env, 'sensei_pin'))

  if (path === '/api/session' && method === 'GET') return Response.json({ session, needSetup })

  if (path === '/api/setup' && method === 'POST') {
    if (!needSetup) throw bad('Already set up', 403)
    const { pin, code } = await body<{ pin: string; code: string }>()
    // Without this, whoever opens the public URL first would become sensei.
    if (!env.SETUP_CODE || typeof code !== 'string' || !safeEqual(code.trim(), env.SETUP_CODE)) throw bad('Wrong setup code', 403)
    if (!isPin(pin)) throw bad('PIN must be 6-12 digits')
    if (await pinTaken(env, pin)) throw bad('Pick a different PIN')
    await env.DB.prepare('INSERT INTO settings(key,value) VALUES(?,?)').bind('sensei_pin', await hashPin(pin)).run()
    const s: Session = { role: 'sensei' }
    return Response.json({ session: s }, { headers: { 'Set-Cookie': await makeCookie(env.SESSION_SECRET, s) } })
  }
  if (path === '/api/login' && method === 'POST') {
    if (needSetup) throw bad('Setup first', 409)
    const s = await login(env, req, (await body<{ pin: string }>()).pin)
    return Response.json({ session: s }, { headers: { 'Set-Cookie': await makeCookie(env.SESSION_SECRET, s) } })
  }
  if (path === '/api/logout' && method === 'POST') return Response.json({ ok: true }, { headers: { 'Set-Cookie': clearCookie } })

  if (!session) throw bad('Not signed in', 401)
  if (path === '/api/board' && method === 'GET') return Response.json(await board(env, session))

  if (session.role !== 'sensei') throw bad('Sensei only', 403)

  if (path === '/api/log' && method === 'GET') {
    const rawLimit = Number(url.searchParams.get('limit') ?? 200)
    const before = url.searchParams.get('before')
    if (!Number.isSafeInteger(rawLimit) || rawLimit < 1 || (before !== null && (!/^\d+$/.test(before) || !Number.isSafeInteger(Number(before)) || Number(before) < 1))) throw bad('Bad log cursor')
    const limit = Math.min(rawLimit, 200)
    const { results } = await env.DB.prepare('SELECT id,at,actor,action,entity,entity_id,label,before_json,after_json FROM audit_log WHERE id < ? ORDER BY id DESC LIMIT ?')
      .bind(before === null ? Number.MAX_SAFE_INTEGER : Number(before), limit + 1)
      .all<{ id: number; at: string; actor: string; action: string; entity: string; entity_id: number | null; label: string; before_json: string | null; after_json: string | null }>()
    return Response.json({ entries: results.slice(0, limit).map(({ before_json, after_json, ...row }) => ({ ...row, before: before_json ? JSON.parse(before_json) as AuditSnapshot : null, after: after_json ? JSON.parse(after_json) as AuditSnapshot : null })), nextBefore: results.length > limit ? results[limit - 1].id : null })
  }

  if (path === '/api/students' && method === 'POST') {
    const { name } = await body<{ name: string }>()
    const n = (name ?? '').trim().slice(0, 40)
    if (!n) throw bad('Name needed')
    const { pin, h } = await newStudentPin(env)
    const { results } = await env.DB.prepare('SELECT COUNT(*) AS c FROM students').all<{ c: number }>()
    const color = COLORS[results[0].c % COLORS.length]
    const r = await env.DB.prepare('INSERT INTO students(name,pin_hmac,color) VALUES(?,?,?)').bind(n, h, color).run()
    await audit(env, { action: 'student.add', entity: 'student', entityId: r.meta.last_row_id, label: `Student ${n}`, after: studentSnapshot({ name: n, color }) })
    return Response.json({ id: r.meta.last_row_id, pin })
  }
  const pinReset = /^\/api\/students\/(\d+)\/pin$/.exec(path)
  if (pinReset && method === 'POST') {
    const id = Number(pinReset[1])
    const student = await env.DB.prepare('SELECT name FROM students WHERE id=?').bind(id).first<{ name: string }>()
    if (!student) throw bad('Not found', 404)
    const { pin, h } = await newStudentPin(env)
    const r = await env.DB.prepare('UPDATE students SET pin_hmac=? WHERE id=?').bind(h, Number(pinReset[1])).run()
    if (!r.meta.changes) throw bad('Not found', 404)
    await audit(env, { action: 'student.pin_reset', entity: 'student', entityId: id, label: `Student ${student.name}` })
    return Response.json({ pin })
  }
  if (path === '/api/pin' && method === 'POST') {
    const { current, next } = await body<{ current: string; next: string }>()
    const stored = await getSetting(env, 'sensei_pin')
    if (!stored || !isPin(current) || !(await verifyPin(current, stored))) throw bad('Current PIN is wrong', 401)
    if (!isPin(next)) throw bad('PIN must be 6-12 digits')
    if (await pinTaken(env, next)) throw bad('Pick a different PIN')
    await env.DB.prepare('UPDATE settings SET value=? WHERE key=?').bind(await hashPin(next), 'sensei_pin').run()
    await audit(env, { action: 'sensei.pin_change', entity: 'sensei', entityId: null, label: 'Sensei' })
    return Response.json({ ok: true })
  }
  if (path === '/api/tests' && method === 'POST') return Response.json(await saveTest(env, null, await body<SaveBody>()))
  const one = /^\/api\/tests\/(\d+)$/.exec(path)
  if (one && method === 'PUT') return Response.json(await saveTest(env, Number(one[1]), await body<SaveBody>()))
  if (one && method === 'DELETE') {
    const id = Number(one[1])
    const { results: students } = await env.DB.prepare('SELECT id,name FROM students ORDER BY id').all<{ id: number; name: string }>()
    const before = await readTest(env, id, await templates(env), students)
    await audit(env, { action: 'test.delete', entity: 'test', entityId: id, label: `Test ${before.date} (${before.template.name})`, before }, [env.DB.prepare('DELETE FROM scores WHERE test_id=?').bind(id), env.DB.prepare('DELETE FROM tests WHERE id=?').bind(id)])
    return Response.json({ ok: true })
  }
  throw bad('Not found', 404)
}

export default {
  async fetch(req, env): Promise<Response> {
    try {
      return await route(req, env)
    } catch (e) {
      if (e instanceof HttpError) return Response.json({ error: e.message }, { status: e.status })
      console.error(e)
      return Response.json({ error: 'Server error' }, { status: 500 })
    }
  },
} satisfies ExportedHandler<Env>
