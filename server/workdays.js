const pad = (n) => String(n).padStart(2, '0')
const toUTC = (s) => { const [y, m, d] = s.split('-').map(Number); return new Date(Date.UTC(y, m - 1, d)) }
const fromUTC = (d) => `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`

export const fmtLocal = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
export const yearOf = (s) => Number(s.slice(0, 4))

export const isValidDate = (s) => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s) && fromUTC(toUTC(s)) === s

export const isWorkingDay = (s) => { const w = toUTC(s).getUTCDay(); return w >= 1 && w <= 5 }

export const addDays = (s, n) => { const d = toUTC(s); d.setUTCDate(d.getUTCDate() + n); return fromUTC(d) }

export function addWorkingDays(s, n) {
  let cur = s
  while (n > 0) { cur = addDays(cur, 1); if (isWorkingDay(cur)) n-- }
  return cur
}

export function countWorkingDays(start, end) {
  let n = 0
  for (let cur = start; cur <= end; cur = addDays(cur, 1)) if (isWorkingDay(cur)) n++
  return n
}

export function requestDays(start, end, startHalf = false, endHalf = false) {
  if (start === end) return startHalf || endHalf ? 0.5 : 1
  return countWorkingDays(start, end) - (startHalf ? 0.5 : 0) - (endHalf ? 0.5 : 0)
}

export const overlaps = (a, b) => a.startDate <= b.endDate && b.startDate <= a.endDate
export const sameYear = (a, b) => a.slice(0, 4) === b.slice(0, 4)
