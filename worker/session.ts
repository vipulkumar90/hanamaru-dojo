import { hmac, safeEqual } from './crypto'

export type Session = { role: 'sensei' } | { role: 'student'; id: number }
const COOKIE = 'hmd_session'
const MAX_AGE = 60 * 60 * 24 * 180

export async function makeCookie(secret: string, s: Session): Promise<string> {
  const exp = Math.floor(Date.now() / 1000) + MAX_AGE
  const body = `${s.role === 'sensei' ? 'sensei' : `student:${s.id}`}.${exp}`
  const sig = await hmac(secret, body)
  return `${COOKIE}=${body}.${sig}; HttpOnly; Secure; SameSite=Strict; Path=/; Max-Age=${MAX_AGE}`
}

export const clearCookie = `${COOKIE}=; HttpOnly; Secure; SameSite=Strict; Path=/; Max-Age=0`

export async function readSession(secret: string, req: Request): Promise<Session | null> {
  const raw = /(?:^|;\s*)hmd_session=([^;]+)/.exec(req.headers.get('Cookie') ?? '')?.[1]
  if (!raw) return null
  const i = raw.lastIndexOf('.')
  const body = raw.slice(0, i)
  if (!safeEqual(await hmac(secret, body), raw.slice(i + 1))) return null
  const [who, exp] = body.split('.')
  if (Number(exp) < Date.now() / 1000) return null
  if (who === 'sensei') return { role: 'sensei' }
  const id = /^student:(\d+)$/.exec(who)?.[1]
  return id ? { role: 'student', id: Number(id) } : null
}
