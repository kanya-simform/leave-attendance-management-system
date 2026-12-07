import { useCallback, useEffect, useState } from 'react'
import { api, getSession, setSession } from './api.js'
import Login from './pages/Login.jsx'
import MyAttendance from './pages/MyAttendance.jsx'
import TeamAttendance from './pages/TeamAttendance.jsx'
import Users from './pages/Users.jsx'
import Leave from './pages/Leave.jsx'
import Approvals from './pages/Approvals.jsx'
import Balances from './pages/Balances.jsx'

const TABS = {
  employee: ['My attendance', 'Leave'],
  manager: ['My attendance', 'Leave', 'Team', 'Approvals'],
  hr: ['My attendance', 'Everyone', 'Approvals', 'Balances', 'Users'],
}

export default function App() {
  const [session, setSess] = useState(getSession)
  const [tab, setTab] = useState('My attendance')
  const [rows, setRows] = useState([])
  const [users, setUsers] = useState([])
  const [leave, setLeave] = useState([])
  const [error, setError] = useState('')

  const logout = useCallback(async () => {
    try { await api('/logout', { method: 'POST' }) } catch {}
    setSession(null); setSess(null); setTab('My attendance')
  }, [])

  const reload = useCallback(async () => {
    try {
      const [r, u, l] = await Promise.all([api('/attendance'), api('/users'), api('/leave')])
      setRows(r); setUsers(u); setLeave(l); setError('')
    } catch (err) {
      setError(err.message)
      if (err.message === 'Not signed in') { setSession(null); setSess(null) }
    }
  }, [])

  useEffect(() => { if (session) reload() }, [session, reload])

  if (!session) return <Login onLogin={(s) => { setSess(s); setTab('My attendance') }} />
  const me = session.user

  const initials = me.name.split(' ').map((w) => w[0]).slice(0, 2).join('').toUpperCase()

  return (
    <>
      <div className="topbar">
        <div className="topbar-inner">
          <div className="brand">Attend<span>ance</span></div>
          <div className="user">
            <div className="avatar">{initials}</div>
            <div><div className="user-name">{me.name}</div><span className="pill">{me.role}</span></div>
            <button className="ghost" onClick={logout}>Log out</button>
          </div>
        </div>
      </div>
      <main className="wrap">
        <nav className="tabs">
          {TABS[me.role].map((t) => <button key={t} className={`tab ${t === tab ? 'on' : ''}`} onClick={() => setTab(t)}>{t}</button>)}
        </nav>
        {error && <div className="alert" role="alert">{error}</div>}
        {tab === 'My attendance' && <MyAttendance me={me} rows={rows} reload={reload} />}
        {tab === 'Team' && <TeamAttendance me={me} rows={rows} users={users} title="My team" subtitle="Attendance of people who report to you (read-only)." />}
        {tab === 'Everyone' && <TeamAttendance me={me} rows={rows} users={users} title="Everyone" subtitle="Attendance across the organisation (read-only)." />}
        {tab === 'Leave' && <Leave me={me} leave={leave} reload={reload} />}
        {tab === 'Approvals' && <Approvals me={me} leave={leave} reload={reload} />}
        {tab === 'Balances' && <Balances leave={leave} />}
        {tab === 'Users' && <Users users={users} reload={reload} />}
      </main>
    </>
  )
}
