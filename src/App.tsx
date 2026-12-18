import { useCallback, useEffect, useState } from 'react'
import { NavLink, Link, Route, Routes, Navigate } from 'react-router-dom'
import { api, AppCtx, type SessionInfo } from './api'
import { errorText, useLang } from './i18n'
import { DisplayTools } from './components/DisplayTools'
import { SceneBackground } from './components/SceneBackground'
import { VeilToggle } from './components/VeilToggle'
import type { Board } from './game/types'
import { StampDefs } from './components/Stamp'
import Compare from './pages/Compare'
import Login from './pages/Login'
import Today from './pages/Today'
import History from './pages/History'
import Students from './pages/Students'
import Log from './pages/Log'
import StudentBoard from './pages/StudentBoard'

type Boot = { session: SessionInfo; needSetup: boolean; board: Board | null } | null

export default function App() {
  return <><SceneBackground /><VeilToggle /><div className="foreground"><AppContent /></div></>
}

function AppContent() {
  const { t } = useLang()
  const [boot, setBoot] = useState<Boot>(null)
  const [error, setError] = useState('')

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
  useEffect(() => { void fetchBoot().then(setBoot).catch((e: Error) => setError(e.message)) }, [fetchBoot])

  if (!boot) return <div className="gate"><DisplayTools /><p className={error ? 'err' : 'muted'} role={error ? 'alert' : 'status'}>{error ? errorText(error) : t('Loading…')}</p></div>
  if (!boot.board) return <><StampDefs /><Login needSetup={boot.needSetup} onDone={load} /></>

  const board = boot.board
  const signOut = async () => { try { await api('/api/logout', {}); await load() } catch (e) { setError((e as Error).message) } }
  const reload = async () => (await load()) as Board
  const sensei = board.role === 'sensei'

  return (
    <AppCtx.Provider value={{ board, reload, signOut }}>
      <StampDefs />
      <div className="shell">
        <header className="top">
          <Link to="/" className="brand">花丸 <small>Hanamaru Dojo</small></Link>
          {sensei && (
            <nav className="nav" aria-label={t('Main')}>
              <NavLink to="/" end>{t('Today')}</NavLink>
              <NavLink to="/history">{t('History')}</NavLink>
              <NavLink to="/students">{t('Students')}</NavLink>
              <NavLink to="/compare">{t('Compare')}</NavLink>
            </nav>
          )}
          <div className="tools">
            <DisplayTools />
            {!sensei && <button className="link" onClick={signOut}>{t('Sign out')}</button>}
          </div>
        </header>
        <main>
          {error && <p className="err" role="alert">{errorText(error)}</p>}
          <Routes>
            <Route path="/" element={sensei ? <Today /> : <StudentBoard />} />
            {sensei && <Route path="/history" element={<History />} />}
            {sensei && <Route path="/students" element={<Students />} />}
            {sensei && <Route path="/log" element={<Log />} />}
            {sensei && <Route path="/compare" element={<Compare />} />}
            {sensei && <Route path="/student/:id" element={<StudentBoard />} />}
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </main>
      </div>
    </AppCtx.Provider>
  )
}
