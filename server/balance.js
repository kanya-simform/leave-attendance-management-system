import { yearOf } from './workdays.js'

export const ALLOWANCE = { planned: 13, unplanned: 5 }
export const CARRY_CAP = 2

export function used(records, userId, year, type) {
  return records
    .filter((r) => r.userId === userId && r.status === 'approved' && r.type === type && yearOf(r.startDate) === year)
    .reduce((sum, r) => sum + r.days, 0)
}

function carry(records, userId, year, startYear) {
  if (year <= startYear) return 0
  const left = total(records, userId, year - 1, 'planned', startYear) - used(records, userId, year - 1, 'planned')
  return Math.min(CARRY_CAP, Math.max(0, left))
}

export function total(records, userId, year, type, startYear) {
  return type === 'unplanned' ? ALLOWANCE.unplanned : ALLOWANCE.planned + carry(records, userId, year, startYear)
}

export const remaining = (records, userId, year, type, startYear) =>
  total(records, userId, year, type, startYear) - used(records, userId, year, type)

export function summary(records, userId, year, startYear) {
  const one = (type) => ({
    total: total(records, userId, year, type, startYear),
    used: used(records, userId, year, type),
    remaining: remaining(records, userId, year, type, startYear),
  })
  return { year, planned: one('planned'), unplanned: one('unplanned') }
}

export function staysNonNegative(records, userId, request, startYear) {
  const tentative = [...records.filter((r) => r.id !== request.id), { ...request, status: 'approved' }]
  const first = yearOf(request.startDate)
  if (request.type === 'unplanned') return remaining(tentative, userId, first, 'unplanned', startYear) >= 0
  const years = tentative
    .filter((r) => r.userId === userId && r.status === 'approved' && r.type === 'planned')
    .map((r) => yearOf(r.startDate))
  const last = Math.max(first, ...years)
  for (let y = first; y <= last; y++) if (remaining(tentative, userId, y, 'planned', startYear) < 0) return false
  return true
}
