import { fmtLocal, isValidDate, isWorkingDay, addWorkingDays, requestDays, overlaps, sameYear, yearOf } from './workdays.js'
import { canDecideLeave, isActive } from './rbac.js'
import * as bal from './balance.js'

const TYPES = ['planned', 'unplanned']
const MAX_TEXT = 200

export function registerLeave(app, db, { now, leaveStartYear }) {
  const leave = () => db.get('leave')
  const userById = (id) => db.get('users').find({ id }).value()
  const view = (r) => ({ ...r, requesterName: userById(r.userId)?.name ?? `User ${r.userId}` })
  const validText = (v) => v === undefined || v === null || v === '' || (typeof v === 'string' && v.length <= MAX_TEXT)
  const validFlag = (v) => v === undefined || typeof v === 'boolean'

  app.post('/leave', (req, res) => {
    const me = req.user
    if (me.role === 'hr') return res.status(403).json({ error: 'HR cannot raise leave requests' })
    const { type, startDate, endDate, startHalf, endHalf, reason } = req.body || {}
    const bad = (message) => res.status(400).json({ error: message })

    if (!TYPES.includes(type)) return bad('Type must be planned or unplanned')
    if (!isValidDate(startDate) || !isValidDate(endDate)) return bad('Start and end dates must be valid dates (YYYY-MM-DD)')
    if (endDate < startDate) return bad('End date cannot be before the start date')
    if (!sameYear(startDate, endDate)) return bad('Leave cannot span two calendar years; raise one request per year')
    if (!isWorkingDay(startDate)) return bad('Leave must start on a working day (Mon–Fri)')
    if (!validFlag(startHalf) || !validFlag(endHalf)) return bad('startHalf and endHalf must be true or false')
    if (startDate === endDate && startHalf && endHalf) return bad('A single day can be a half day at the start or at the end, not both')
    if (endHalf && !isWorkingDay(endDate)) return bad('A half day at the end must fall on a working day')
    if (!validText(reason)) return bad(`Reason must be at most ${MAX_TEXT} characters`)

    const today = fmtLocal(now())
    if (type === 'planned') {
      const earliest = addWorkingDays(today, 2)
      if (startDate < earliest) return bad(`Planned leave must be raised at least 2 working days ahead (earliest start: ${earliest})`)
    } else if (startDate !== today || !isWorkingDay(today)) {
      return bad('Unplanned leave must start today, on a working day; use planned leave for future dates')
    }

    const days = requestDays(startDate, endDate, !!startHalf, !!endHalf)
    const mine = leave().filter((r) => r.userId === me.id).value()
    if (mine.some((r) => ['pending', 'approved'].includes(r.status) && overlaps(r, { startDate, endDate })))
      return res.status(409).json({ error: 'You already have a pending or approved request overlapping these dates' })

    const year = yearOf(startDate)
    const left = bal.remaining(mine, me.id, year, type, leaveStartYear)
    if (days > left) return res.status(409).json({ error: `Not enough ${type} leave: ${left} day(s) left in ${year}, ${days} requested` })

    const rec = leave().insert({
      userId: me.id, type, startDate, endDate, startHalf: !!startHalf, endHalf: !!endHalf, days,
      reason: reason || '', status: 'pending', createdAt: now().toISOString(),
      decidedBy: null, decidedAt: null, decisionComment: null,
    }).write()
    res.status(201).json(view(rec))
  })

  app.get('/leave', (req, res) => {
    const rows = leave().value().filter((r) => r.userId === req.user.id || canDecideLeave(req.user, r, db))
    rows.sort((a, b) => b.createdAt.localeCompare(a.createdAt) || b.id - a.id)
    res.json(rows.map(view))
  })

  const find = (req, res) => {
    const rec = leave().find({ id: Number(req.params.id) })
    if (!rec.value()) { res.status(404).json({ error: 'Leave request not found' }); return null }
    return rec
  }

  app.post('/leave/:id/cancel', (req, res) => {
    const rec = find(req, res); if (!rec) return
    const r = rec.value()
    if (r.userId !== req.user.id) return res.status(403).json({ error: 'Only the requester can cancel a request' })
    if (r.status === 'approved') {

      if (r.startDate <= fmtLocal(now())) return res.status(409).json({ error: 'Approved leave that has already started cannot be cancelled' })
    } else if (r.status !== 'pending') {
      return res.status(409).json({ error: `Request is already ${r.status}` })
    }
    res.json(view(rec.assign({ status: 'cancelled' }).write()))
  })

  const yearParam = (req) => {
    const y = req.query.year
    if (y === undefined) return yearOf(fmtLocal(now()))
    return /^\d{4}$/.test(y) && Number(y) >= 2000 && Number(y) <= 2100 ? Number(y) : null
  }

  app.get('/leave/balance', (req, res) => {
    if (req.user.role === 'hr') return res.status(403).json({ error: 'HR has no leave balance' })
    const year = yearParam(req)
    if (year === null) return res.status(400).json({ error: 'year must be a four-digit year between 2000 and 2100' })
    res.json(bal.summary(leave().value(), req.user.id, year, leaveStartYear))
  })

  app.get('/leave/balances', (req, res) => {
    if (req.user.role !== 'hr') return res.status(403).json({ error: 'Only HR can view everyone\'s balances' })
    const year = yearParam(req)
    if (year === null) return res.status(400).json({ error: 'year must be a four-digit year between 2000 and 2100' })
    const records = leave().value()
    res.json(db.get('users').value().filter((u) => u.role !== 'hr')
      .map((u) => ({ userId: u.id, name: u.name, role: u.role, active: isActive(u), ...bal.summary(records, u.id, year, leaveStartYear) })))
  })

  for (const [action, status] of [['approve', 'approved'], ['reject', 'rejected']]) {
    app.post(`/leave/:id/${action}`, (req, res) => {
      const rec = find(req, res); if (!rec) return
      const r = rec.value()
      if (!canDecideLeave(req.user, r, db)) return res.status(403).json({ error: 'You cannot decide this request' })
      const comment = req.body?.comment
      if (!validText(comment)) return res.status(400).json({ error: `Comment must be at most ${MAX_TEXT} characters` })
      if (r.status !== 'pending') return res.status(409).json({ error: `Request is already ${r.status}` })
      if (action === 'approve' && !bal.staysNonNegative(leave().value(), r.userId, r, leaveStartYear))
        return res.status(409).json({ error: `Approving would take the ${r.type} balance below zero in ${yearOf(r.startDate)} or a later year; the request stays pending` })
      res.json(view(rec.assign({ status, decidedBy: req.user.id, decidedAt: now().toISOString(), decisionComment: comment || null }).write()))
    })
  }
}
