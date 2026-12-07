import { Status } from './MyAttendance.jsx'

const time = (t) => (t ? new Date(t).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '—')
const prettyDate = (s) => new Date(s + 'T00:00').toLocaleDateString([], { day: 'numeric', month: 'short', year: 'numeric' })

export default function TeamAttendance({ me, rows, users, title, subtitle }) {
  const name = (id) => users.find((u) => u.id === id)?.name ?? `User ${id}`
  const off = (id) => users.find((u) => u.id === id)?.active === false
  const others = rows.filter((r) => r.userId !== me.id)
  return (
    <div className="card">
      <h2>{title}</h2>
      <p className="sub">{subtitle}</p>
      <div className="table-scroll">
        <table>
          <thead><tr><th>Employee</th><th>Date</th><th>Check in</th><th>Check out</th><th>Status</th></tr></thead>
          <tbody>
            {others.map((r) => (
              <tr key={r.id}><td><b>{name(r.userId)}</b>{off(r.userId) && <> <span className="pill muted">Deactivated</span></>}</td><td>{prettyDate(r.date)}</td><td className="num">{time(r.checkIn)}</td><td className="num">{time(r.checkOut)}</td><td><Status rec={r} /></td></tr>
            ))}
            {!others.length && <tr><td colSpan="5" className="empty">No attendance records to show yet.</td></tr>}
          </tbody>
        </table>
      </div>
    </div>
  )
}
