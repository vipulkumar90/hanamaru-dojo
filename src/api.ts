import { createContext, useContext } from 'react'
import type { Board } from './game/types'

export type SessionInfo = { role: 'sensei' } | { role: 'student'; id: number } | null

export async function api<T>(path: string, body?: unknown, method?: string): Promise<T> {
  const res = await fetch(path, {
    method: method ?? (body === undefined ? 'GET' : 'POST'),
    headers: { 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  })
  const data = await res.json().catch(() => ({}))
  if (!res.ok) throw new Error((data as { error?: string }).error ?? 'Something went wrong')
  return data as T
}

export type AppState = { board: Board; reload: () => Promise<Board>; signOut: () => Promise<void> }
export const AppCtx = createContext<AppState | null>(null)
export const useApp = () => {
  const v = useContext(AppCtx)
  if (!v) throw new Error('no app context')
  return v
}

export const THEME_KEY = 'hmd-theme'
export const DRAFT_KEY = 'hmd-draft'
export const shortDate = (d: string) => {
  const [, m, day] = d.split('-')
  return `${Number(m)}/${Number(day)}`
}
export const today = () => {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}
