import { useState, type FormEvent } from 'react'
import { api } from '../api'

export default function Login({ needSetup, onDone }: { needSetup: boolean; onDone: () => Promise<unknown> }) {
  const [pin, setPin] = useState('')
  const [again, setAgain] = useState('')
  const [code, setCode] = useState('')
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setErr('')
    if (needSetup && pin !== again) return setErr('The two PINs do not match.')
    setBusy(true)
    try {
      await api(needSetup ? '/api/setup' : '/api/login', needSetup ? { pin, code } : { pin })
      await onDone()
    } catch (x) {
      setErr((x as Error).message)
      setBusy(false)
    }
  }
  const digits = (v: string) => v.replace(/\D/g, '').slice(0, 12)

  return (
    <div className="gate">
      <form onSubmit={submit}>
        <h1>{needSetup ? <>Welcome, sensei.<br />Choose your PIN.</> : <>花丸<br />Hanamaru Dojo</>}</h1>
        <div className="field">
          <label htmlFor="pin">{needSetup ? 'Sensei PIN (6 to 12 digits)' : 'Your PIN'}</label>
          <input id="pin" className="input pin" inputMode="numeric" autoComplete="current-password" type="password"
            value={pin} onChange={(e) => setPin(digits(e.target.value))} autoFocus />
        </div>
        {needSetup && (
          <div className="field">
            <label htmlFor="code">Setup code (from whoever deployed the app)</label>
            <input id="code" className="input" autoComplete="off" value={code} onChange={(e) => setCode(e.target.value)} />
          </div>
        )}
        {needSetup && (
          <div className="field">
            <label htmlFor="pin2">Repeat PIN</label>
            <input id="pin2" className="input pin" inputMode="numeric" type="password" value={again} onChange={(e) => setAgain(digits(e.target.value))} />
          </div>
        )}
        <p className="err" role="alert">{err}</p>
        <button className="btn stamp" disabled={busy || pin.length < 6 || (needSetup && !code.trim())}>{needSetup ? 'Save PIN and start' : 'Open my board'}</button>
        {!needSetup && <p className="muted">Students: use the PIN your sensei gave you.</p>}
      </form>
    </div>
  )
}
