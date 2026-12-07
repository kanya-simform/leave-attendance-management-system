import jsonServer from 'json-server'
import { createAuth, publicUser } from './auth.js'
import { visibleUserIds, inScope, canAddUsers, canManageUsers, isActive, ROLES } from './rbac.js'
import { registerLeave } from './leave.js'

export function createApp(dbPath, { now = () => new Date(), leaveStartYear = 2026 } = {}) {
  const app = jsonServer.create()
  const db = jsonServer.router(dbPath).db
  const auth = createAuth(db)

  app.use(jsonServer.bodyParser)
  app.post('/login', auth.login)
  app.use(auth.authenticate)

  app.post('/logout', auth.logout)
  app.get('/me', (req, res) => res.json(publicUser(req.user)))

  registerAttendance(app, db)
  registerUsers(app, db, auth)
  registerLeave(app, db, { now, leaveStartYear })

  app.use((req, res) => res.status(403).json({ error: 'Forbidden' }))
  return app
}

const pad = (n) => String(n).padStart(2, '0')
const localDate = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`

function registerAttendance(app, db) {
  const attendance = () => db.get('attendance')
  const todays = (userId) => attendance().find({ userId, date: localDate() })

  app.post('/attendance/check-in', (req, res) => {
    if (todays(req.user.id).value()) return res.status(409).json({ error: 'Already checked in today' })
    const rec = attendance()
      .insert({ userId: req.user.id, date: localDate(), checkIn: new Date().toISOString(), checkOut: null })
      .write()
    res.status(201).json(rec)
  })

  app.post('/attendance/check-out', (req, res) => {
    const rec = todays(req.user.id)
    if (!rec.value()) return res.status(409).json({ error: 'You have not checked in today' })
    if (rec.value().checkOut) return res.status(409).json({ error: 'Already checked out today' })
    res.json(rec.assign({ checkOut: new Date().toISOString() }).write())
  })

  app.get('/attendance', (req, res) => {
    const scope = visibleUserIds(req.user, db)
    const rows = attendance().value().filter((a) => inScope(scope, a.userId))
    rows.sort((a, b) => b.date.localeCompare(a.date) || b.id - a.id)
    res.json(rows)
  })
}

function managerError(db, managerId, selfId) {
  if (managerId === undefined || managerId === null || managerId === '') return null
  const m = db.get('users').find({ id: Number(managerId) }).value()
  if (!m || m.role !== 'manager' || !isActive(m) || m.id === selfId) return 'managerId must refer to an active manager'
  return null
}

function releaseReports(db, managerId) {
  db.get('users').filter({ managerId }).value().forEach((u) => db.get('users').find({ id: u.id }).assign({ managerId: null }).write())
}

function registerUsers(app, db, auth) {
  app.get('/users', (req, res) => {
    const scope = visibleUserIds(req.user, db)
    res.json(db.get('users').value().filter((u) => inScope(scope, u.id)).map(publicUser))
  })

  app.post('/users', (req, res) => {
    if (!canAddUsers(req.user)) return res.status(403).json({ error: 'Only HR can add users' })
    const { name, email, password, role, managerId } = req.body || {}
    const str = (v) => typeof v === 'string' && v.trim() !== ''
    if (!str(name) || !str(email) || !str(password)) return res.status(400).json({ error: 'Name, email and password are required' })
    if (!ROLES.includes(role)) return res.status(400).json({ error: 'Role must be employee, manager or hr' })
    const mErr = managerError(db, managerId)
    if (mErr) return res.status(400).json({ error: mErr })
    const mgr = managerId === undefined || managerId === null || managerId === '' ? null : Number(managerId)
    if (db.get('users').find((u) => u.email.toLowerCase() === email.trim().toLowerCase()).value())
      return res.status(409).json({ error: 'A user with this email already exists' })
    const user = db.get('users').insert({ name: name.trim(), email: email.trim(), password, role, managerId: mgr }).write()
    res.status(201).json(publicUser(user))
  })

  for (const [action, active] of [['deactivate', false], ['reactivate', true]]) {
    app.post(`/users/:id/${action}`, (req, res) => {
      if (!canManageUsers(req.user)) return res.status(403).json({ error: `Only HR can ${action} users` })
      const rec = db.get('users').find({ id: Number(req.params.id) })
      const target = rec.value()
      if (!target) return res.status(404).json({ error: 'User not found' })
      if (!active) {
        if (target.id === req.user.id) return res.status(409).json({ error: 'You cannot deactivate your own account' })
        if (target.role === 'hr' && isActive(target) && !otherActiveHr(db, target.id))
          return res.status(409).json({ error: 'There must always be at least one active HR user' })
      }
      const saved = rec.assign({ active }).write()
      if (!active) {
        auth.revokeUser(target.id)
        if (target.role === 'manager') releaseReports(db, target.id)
      }
      res.json(publicUser(saved))
    })
  }

  const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
  const nonEmpty = (v) => typeof v === 'string' && v.trim() !== ''
  app.patch('/users/:id', (req, res) => {
    if (!canManageUsers(req.user)) return res.status(403).json({ error: 'Only HR can edit users' })
    const rec = db.get('users').find({ id: Number(req.params.id) })
    const target = rec.value()
    if (!target) return res.status(404).json({ error: 'User not found' })
    const b = req.body || {}
    const next = { ...target }

    if ('name' in b) {
      if (!nonEmpty(b.name)) return res.status(400).json({ error: 'Name cannot be empty' })
      next.name = b.name.trim()
    }
    if ('email' in b) {
      if (!nonEmpty(b.email) || !EMAIL.test(b.email.trim())) return res.status(400).json({ error: 'Enter a valid email address' })
      next.email = b.email.trim()
    }
    if ('role' in b) {
      if (!ROLES.includes(b.role)) return res.status(400).json({ error: 'Role must be employee, manager or hr' })
      next.role = b.role
    }
    if ('managerId' in b) {
      const err = managerError(db, b.managerId, target.id)
      if (err) return res.status(400).json({ error: err })
      next.managerId = b.managerId === null || b.managerId === '' || b.managerId === undefined ? null : Number(b.managerId)
    }
    if (next.role === 'hr') {
      if (next.managerId !== null && next.managerId !== undefined && 'managerId' in b) return res.status(400).json({ error: 'HR users cannot have a manager' })
      next.managerId = null
    }

    if (db.get('users').value().some((u) => u.id !== target.id && u.email.toLowerCase() === next.email.toLowerCase()))
      return res.status(409).json({ error: 'A user with this email already exists' })
    if (target.id === req.user.id && next.role !== target.role) return res.status(409).json({ error: 'You cannot change your own role' })
    if (target.role === 'hr' && next.role !== 'hr' && isActive(target) && !otherActiveHr(db, target.id))
      return res.status(409).json({ error: 'There must always be at least one active HR user' })

    const wasManager = target.role === 'manager'
    const saved = rec.assign({ name: next.name, email: next.email, role: next.role, managerId: next.managerId }).write()
    if (wasManager && next.role !== 'manager') releaseReports(db, target.id)
    res.json(publicUser(saved))
  })
}

const otherActiveHr = (db, exceptId) => db.get('users').value().some((u) => u.role === 'hr' && u.id !== exceptId && isActive(u))
