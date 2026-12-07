import { useState } from 'react'
import { api, setSession } from '../api.js'

const DEMO = [
  ['HR', 'hr@co.com', 'hr123'],
  ['Manager', 'manager@co.com', 'mgr123'],
  ['Employee', 'eve@co.com', 'emp123'],
]

export default function Login({ onLogin }) {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')

  const submit = async (e) => {
    e.preventDefault()
    try {
      const session = await api('/login', { method: 'POST', body: { email, password } })
      setSession(session)
      onLogin(session)
    } catch (err) {
      setError(err.message)
    }
  }

  return (
    <div className="login-page">
      <form className="card login-card" onSubmit={submit}>
        <h1 className="brand">Attend<span>ance</span></h1>
        <p className="sub" style={{ marginBottom: 20 }}>Sign in to record and review attendance.</p>
        <div className="field">
          <label htmlFor="email">Email</label>
          <input id="email" type="email" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} />
        </div>
        <div className="field">
          <label htmlFor="password">Password</label>
          <input id="password" type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} />
        </div>
        {error && <div className="alert" role="alert">{error}</div>}
        <button className="primary">Sign in</button>
        <div className="demo">
          <p className="hint">POC demo accounts — click to fill:</p>
          <div className="demo-list">
            {DEMO.map(([label, em, pw]) => (
              <button type="button" key={em} onClick={() => { setEmail(em); setPassword(pw); setError('') }}>{label}</button>
            ))}
          </div>
        </div>
      </form>
    </div>
  )
}
