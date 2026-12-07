import { useState } from 'react'
import { api } from '../api.js'
import { LeaveStatus, dates } from './Leave.jsx'

function Pending({ r, act }) {
  const [comment, setComment] = useState('')
  return (
    <div className="approval">
      <div className="approval-head">
        <div><b>{r.requesterName}</b> · <span style={{ textTransform: 'capitalize' }}>{r.type}</span> · {dates(r)} ({r.days} day{r.days === 1 ? '' : 's'})</div>
        <LeaveStatus status={r.status} />
      </div>
      {r.reason && <p className="sub">“{r.reason}”</p>}
      <div className="approval-row">
        <input placeholder="Comment (optional)" maxLength={200} value={comment} onChange={(e) => setComment(e.target.value)} aria-label={`Comment for ${r.requesterName}`} />
        <button className="primary" onClick={() => act(r.id, 'approve', comment)}>Approve</button>
        <button className="danger" onClick={() => act(r.id, 'reject', comment)}>Reject</button>
      </div>
    </div>
  )
}

export default function Approvals({ me, leave, reload }) {
  const [error, setError] = useState('')
  const others = leave.filter((r) => r.userId !== me.id)
  const pending = others.filter((r) => r.status === 'pending')
  const done = others.filter((r) => r.status !== 'pending')

  const act = async (id, action, comment) => {
    try { await api(`/leave/${id}/${action}`, { method: 'POST', body: { comment } }); setError(''); await reload() }
    catch (err) { setError(err.message); reload() }
  }

  return (
    <div className="card">
      <h2>Pending approvals</h2>
      <p className="sub">Leave requests waiting for your decision.</p>
      {error && <div className="alert" role="alert">{error}</div>}
      {pending.map((r) => <Pending key={r.id} r={r} act={act} />)}
      {!pending.length && <p className="empty hint" style={{ padding: 24, textAlign: 'center' }}>Nothing waiting for approval.</p>}
      {done.length > 0 && (
        <>
          <h2 className="section">Decided</h2>
          <div className="table-scroll">
            <table>
              <thead><tr><th>Employee</th><th>Type</th><th>Dates</th><th>Days</th><th>Status</th><th>Comment</th></tr></thead>
              <tbody>{done.map((r) => (
                <tr key={r.id}><td><b>{r.requesterName}</b></td><td style={{ textTransform: 'capitalize' }}>{r.type}</td><td>{dates(r)}</td><td className="num">{r.days}</td><td><LeaveStatus status={r.status} /></td><td className="hint">{r.decisionComment || '—'}</td></tr>
              ))}</tbody>
            </table>
          </div>
        </>
      )}
    </div>
  )
}
