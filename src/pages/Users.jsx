import { useState } from 'react'
import { api } from '../api.js'

const empty = { name: '', email: '', password: '', role: 'employee', managerId: '' }

export default function Users({ users, reload }) {
  const [form, setForm] = useState(empty)
  const [error, setError] = useState('')
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value })
  const managerName = (id) => users.find((u) => u.id === id)?.name ?? '—'
  const [editId, setEditId] = useState(null)
  const [draft, setDraft] = useState(null)
  const [editError, setEditError] = useState('')
  const startEdit = (u) => { setEditId(u.id); setDraft({ name: u.name, email: u.email, role: u.role, managerId: u.managerId ?? '' }); setEditError('') }
  const setD = (k) => (e) => setDraft({ ...draft, [k]: e.target.value })
  const [rowError, setRowError] = useState('')
  const setActive = async (u, action) => {
    try { await api(`/users/${u.id}/${action}`, { method: 'POST' }); setRowError(''); await reload() }
    catch (err) { setRowError(err.message) }
  }
  const save = async () => {
    try {
      await api(`/users/${editId}`, { method: 'PATCH', body: { ...draft, managerId: draft.role === 'hr' ? null : draft.managerId || null } })
      setEditId(null); setEditError(''); await reload()
    } catch (err) { setEditError(err.message) }
  }

  const submit = async (e) => {
    e.preventDefault()
    try {
      await api('/users', { method: 'POST', body: { ...form, managerId: form.managerId || null } })
      setForm(empty); setError(''); await reload()
    } catch (err) { setError(err.message) }
  }

  return (
    <div className="card">
      <h2>Add a user</h2>
      <p className="sub">New users can sign in immediately.</p>
      <form onSubmit={submit}>
        <div className="form-grid">
          <div><label htmlFor="n">Name</label><input id="n" value={form.name} onChange={set('name')} /></div>
          <div><label htmlFor="e">Email</label><input id="e" type="email" value={form.email} onChange={set('email')} /></div>
          <div><label htmlFor="p">Password</label><input id="p" value={form.password} onChange={set('password')} /></div>
          <div><label htmlFor="r">Role</label>
            <select id="r" value={form.role} onChange={set('role')}><option value="employee">Employee</option><option value="manager">Manager</option><option value="hr">HR</option></select></div>
          <div><label htmlFor="m">Manager</label>
            <select id="m" value={form.managerId} onChange={set('managerId')}>
              <option value="">None</option>
              {users.filter((u) => u.role === 'manager' && u.active).map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}
            </select></div>
          <div><button className="primary" style={{ width: '100%' }}>Add user</button></div>
        </div>
        {error && <div className="alert" role="alert" style={{ marginTop: -8 }}>{error}</div>}
      </form>
      <h2>People</h2>
      {(editError || rowError) && <div className="alert" role="alert">{editError || rowError}</div>}
      <div className="table-scroll">
        <table>
          <thead><tr><th>Name</th><th>Email</th><th>Role</th><th>Manager</th><th></th></tr></thead>
          <tbody>
            {users.map((u) => editId === u.id ? (
              <tr key={u.id}>
                <td><input aria-label="Name" value={draft.name} onChange={setD('name')} /></td>
                <td><input aria-label="Email" value={draft.email} onChange={setD('email')} /></td>
                <td><select aria-label="Role" value={draft.role} onChange={setD('role')}><option value="employee">Employee</option><option value="manager">Manager</option><option value="hr">HR</option></select></td>
                <td><select aria-label="Manager" value={draft.role === 'hr' ? '' : draft.managerId} disabled={draft.role === 'hr'} onChange={setD('managerId')}>
                  <option value="">None</option>
                  {users.filter((m) => m.role === 'manager' && m.active && m.id !== u.id).map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
                </select></td>
                <td><button className="primary" onClick={save}>Save</button> <button className="ghost" onClick={() => setEditId(null)}>Cancel</button></td>
              </tr>
            ) : (
              <tr key={u.id} className={u.active ? '' : 'off'}><td><b>{u.name}</b>{!u.active && <> <span className="pill muted">Deactivated</span></>}</td><td>{u.email}</td><td><span className="pill">{u.role}</span></td><td>{u.managerId ? managerName(u.managerId) : '—'}</td>
                <td><button className="ghost" onClick={() => startEdit(u)}>Edit</button>{' '}
                  <button className="ghost" onClick={() => setActive(u, u.active ? 'deactivate' : 'reactivate')}>{u.active ? 'Deactivate' : 'Reactivate'}</button></td></tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}
