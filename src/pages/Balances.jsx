import { useEffect, useState } from 'react'
import { api } from '../api.js'

export default function Balances({ leave }) {
  const [rows, setRows] = useState([])
  const [error, setError] = useState('')
  useEffect(() => { api('/leave/balances').then((r) => { setRows(r); setError('') }).catch((e) => setError(e.message)) }, [leave])
  const cell = (b) => <>{b.remaining} <span className="hint">/ {b.total}</span></>

  return (
    <div className="card">
      <h2>Leave balances</h2>
      <p className="sub">Remaining days this year (remaining / total). Planned totals include days carried over.</p>
      {error && <div className="alert" role="alert">{error}</div>}
      <div className="table-scroll">
        <table>
          <thead><tr><th>Person</th><th>Role</th><th>Planned</th><th>Unplanned</th></tr></thead>
          <tbody>
            {rows.map((r) => <tr key={r.userId}><td><b>{r.name}</b>{r.active === false && <> <span className="pill muted">Deactivated</span></>}</td><td><span className="pill">{r.role}</span></td><td className="num">{cell(r.planned)}</td><td className="num">{cell(r.unplanned)}</td></tr>)}
            {!rows.length && !error && <tr><td colSpan="4" className="empty">No balances to show.</td></tr>}
          </tbody>
        </table>
      </div>
    </div>
  )
}
