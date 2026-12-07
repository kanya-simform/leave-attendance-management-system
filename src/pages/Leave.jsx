import { useEffect, useState } from 'react'
import { api } from '../api.js'

const pad = (n) => String(n).padStart(2, '0')
const todayStr = () => { const d = new Date(); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}` }
export const fmtDate = (s) => new Date(s + 'T00:00').toLocaleDateString([], { day: 'numeric', month: 'short', year: 'numeric' })
export const dates = (r) => (r.startDate === r.endDate ? fmtDate(r.startDate) : `${fmtDate(r.startDate)} – ${fmtDate(r.endDate)}`)

const STATUS = { pending: 'warn', approved: 'ok', rejected: 'bad', cancelled: 'cancelled' }
export const LeaveStatus = ({ status }) => <span className={`pill ${STATUS[status]}`}>{status}</span>

function Balance({ label, b }) {
  return (
    <div className="balance">
      <div className="hint">{label}</div>
      <div className="balance-num">{b.remaining}<span> / {b.total} days left</span></div>
      <div className="hint">{b.used} used</div>
    </div>
  )
}

const blank = { type: 'planned', startDate: '', endDate: '', startHalf: false, endHalf: false, reason: '' }

export default function Leave({ me, leave, reload }) {
  const [form, setForm] = useState(blank)
  const [error, setError] = useState('')
  const [balance, setBalance] = useState(null)
  const mine = leave.filter((r) => r.userId === me.id)
  const unplanned = form.type === 'unplanned'

  useEffect(() => { api('/leave/balance').then(setBalance).catch(() => setBalance(null)) }, [leave])
  const today = todayStr()

  const set = (k) => (e) => setForm({ ...form, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value })
  const setType = (e) => {
    const type = e.target.value
    setForm(type === 'unplanned' ? { ...form, type, startDate: todayStr(), endDate: todayStr() } : { ...form, type, startDate: '', endDate: '' })
  }
  const setStart = (e) => setForm({ ...form, startDate: e.target.value, endDate: form.endDate && form.endDate >= e.target.value ? form.endDate : e.target.value })

  const run = async (fn) => { try { await fn(); setError(''); await reload() } catch (err) { setError(err.message) } }
  const submit = (e) => {
    e.preventDefault()
    run(async () => { await api('/leave', { method: 'POST', body: form }); setForm(blank) })
  }

  return (
    <>
    {balance && (
      <div className="card balances">
        <Balance label={`Planned leave ${balance.year}`} b={balance.planned} />
        <Balance label={`Unplanned leave ${balance.year}`} b={balance.unplanned} />
      </div>
    )}
    <div className="card">
      <h2>Request leave</h2>
      <p className="sub">Planned leave needs at least 2 working days' notice. Unplanned leave starts today.</p>
      <form onSubmit={submit}>
        <div className="form-grid">
          <div><label htmlFor="lt">Type</label>
            <select id="lt" value={form.type} onChange={setType}><option value="planned">Planned</option><option value="unplanned">Unplanned (today)</option></select></div>
          <div><label htmlFor="ls">Start date</label><input id="ls" type="date" value={form.startDate} disabled={unplanned} onChange={setStart} /></div>
          <div><label htmlFor="le">End date</label><input id="le" type="date" value={form.endDate} min={form.startDate} onChange={set('endDate')} /></div>
          <div><label htmlFor="lr">Reason (optional)</label><input id="lr" maxLength={200} value={form.reason} onChange={set('reason')} /></div>
          <div>
            <label className="check"><input type="checkbox" checked={form.startHalf} onChange={set('startHalf')} /> Half day at start</label>
            <label className="check"><input type="checkbox" checked={form.endHalf} onChange={set('endHalf')} /> Half day at end</label>
          </div>
          <div><button className="primary" style={{ width: '100%' }}>Submit request</button></div>
        </div>
      </form>
      {error && <div className="alert" role="alert" style={{ marginTop: -8 }}>{error}</div>}
      <h2>My requests</h2>
      <div className="table-scroll">
        <table>
          <thead><tr><th>Type</th><th>Dates</th><th>Days</th><th>Status</th><th>Decision</th><th></th></tr></thead>
          <tbody>
            {mine.map((r) => (
              <tr key={r.id}>
                <td style={{ textTransform: 'capitalize' }}>{r.type}</td><td>{dates(r)}</td><td className="num">{r.days}</td>
                <td><LeaveStatus status={r.status} /></td>
                <td className="hint">{r.decisionComment || (r.decidedBy ? 'No comment' : '—')}</td>
                <td>{(r.status === 'pending' || (r.status === 'approved' && r.startDate > today)) && <button onClick={() => run(() => api(`/leave/${r.id}/cancel`, { method: 'POST' }))}>Cancel</button>}</td>
              </tr>
            ))}
            {!mine.length && <tr><td colSpan="6" className="empty">You haven't requested any leave yet.</td></tr>}
          </tbody>
        </table>
      </div>
    </div>
    </>
  )
}
