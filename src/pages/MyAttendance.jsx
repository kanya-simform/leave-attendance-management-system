import { useState } from 'react'
import { api } from '../api.js'

const time = (t) => (t ? new Date(t).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '—')
const pad = (n) => String(n).padStart(2, '0')
const today = () => { const d = new Date(); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}` }
const prettyDate = (s) => new Date(s + 'T00:00').toLocaleDateString([], { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })

export function Status({ rec }) {
  if (!rec.checkOut) return <span className="pill warn">Working</span>
  return <span className="pill ok">Done</span>
}

export default function MyAttendance({ me, rows, reload }) {
  const [error, setError] = useState('')
  const mine = rows.filter((r) => r.userId === me.id)
  const todayRec = mine.find((r) => r.date === today())

  const act = async (path) => {
    try { await api(path, { method: 'POST' }); setError(''); await reload() }
    catch (err) { setError(err.message); reload() }
  }

  const state = !todayRec ? ['muted', 'Not checked in'] : todayRec.checkOut ? ['ok', 'Day complete'] : ['warn', 'Checked in']

  return (
    <div className="card">
      <div className="card-head">
        <div>
          <h2>Today</h2>
          <p className="sub">{prettyDate(today())} · <span className={`pill ${state[0]}`}>{state[1]}</span></p>
        </div>
        <div className="actions">
          <button className="primary" disabled={!!todayRec} onClick={() => act('/attendance/check-in')}>Check in</button>
          <button disabled={!todayRec || !!todayRec.checkOut} onClick={() => act('/attendance/check-out')}>Check out</button>
        </div>
      </div>
      {error && <div className="alert" role="alert">{error}</div>}
      <div className="table-scroll">
        <table>
          <thead><tr><th>Date</th><th>Check in</th><th>Check out</th><th>Status</th></tr></thead>
          <tbody>
            {mine.map((r) => (
              <tr key={r.id}><td>{prettyDate(r.date)}</td><td className="num">{time(r.checkIn)}</td><td className="num">{time(r.checkOut)}</td><td><Status rec={r} /></td></tr>
            ))}
            {!mine.length && <tr><td colSpan="4" className="empty">No attendance yet — check in to get started.</td></tr>}
          </tbody>
        </table>
      </div>
    </div>
  )
}
