import { useCallback, useEffect, useState } from 'react'
import { NavLink, Link, Route, Routes, Navigate } from 'react-router-dom'
import { api, AppCtx, THEME_KEY, type SessionInfo } from './api'
import type { Board } from './game/types'
import { StampDefs } from './components/Stamp'
import Compare from './pages/Compare'
import Login from './pages/Login'
import Today from './pages/Today'
import History from './pages/History'
import Students from './pages/Students'
import StudentBoard from './pages/StudentBoard'

type Boot = { session: SessionInfo; needSetup: boolean; board: Board | null } | null

function ThemeToggle() {
  const flip = () => {
    const next = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark'
    document.documentElement.dataset.theme = next
    localStorage.setItem(THEME_KEY, next)
  }
  return <button className="link" onClick={flip}>Light / dark</button>
}

export default function App() {
  const [boot, setBoot] = useState<Boot>(null)

  const fetchBoot = useCallback(async (): Promise<NonNullable<Boot>> => {
    const { session, needSetup } = await api<{ session: SessionInfo; needSetup: boolean }>('/api/session')
    const board = session ? await api<Board>('/api/board').catch(() => null) : null
    return { session: board ? session : null, needSetup, board }
  }, [])
  const load = useCallback(async () => {
    const b = await fetchBoot()
    setBoot(b)
    return b.board
  }, [fetchBoot])
  useEffect(() => { void fetchBoot().then(setBoot) }, [fetchBoot])

  if (!boot) return <div className="gate"><p className="muted">Loading…</p></div>
  if (!boot.board) return <><StampDefs /><Login needSetup={boot.needSetup} onDone={load} /></>

  const board = boot.board
  const signOut = async () => { await api('/api/logout', {}); await load() }
  const reload = async () => (await load()) as Board
  const sensei = board.role === 'sensei'

  return (
    <AppCtx.Provider value={{ board, reload, signOut }}>
      <StampDefs />
      <div className="shell">
        <header className="top">
          <Link to="/" className="brand">花丸 <small>Hanamaru Dojo</small></Link>
          {sensei && (
            <nav className="nav" aria-label="Main">
              <NavLink to="/" end>Today</NavLink>
              <NavLink to="/history">History</NavLink>
              <NavLink to="/students">Students</NavLink>
              <NavLink to="/compare">Compare <span lang="ja">比較</span></NavLink>
            </nav>
          )}
          <div className="tools">
            <ThemeToggle />
            {!sensei && <button className="link" onClick={signOut}>Sign out</button>}
          </div>
        </header>
        <main>
          <Routes>
            <Route path="/" element={sensei ? <Today /> : <StudentBoard />} />
            {sensei && <Route path="/history" element={<History />} />}
            {sensei && <Route path="/students" element={<Students />} />}
            {sensei && <Route path="/compare" element={<Compare />} />}
            {sensei && <Route path="/student/:id" element={<StudentBoard />} />}
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </main>
      </div>
    </AppCtx.Provider>
  )
}
