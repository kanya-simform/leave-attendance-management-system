import { test } from 'node:test'
import assert from 'node:assert/strict'
import { isValidDate, isWorkingDay, addWorkingDays, countWorkingDays, requestDays, overlaps, sameYear, fmtLocal } from '../server/workdays.js'

test('valid dates and working days', () => {
  assert.ok(isValidDate('2026-12-07'))
  assert.ok(!isValidDate('2026-02-30') && !isValidDate('2026-1-5') && !isValidDate(undefined) && !isValidDate(20261207))
  assert.ok(isWorkingDay('2026-12-07') && isWorkingDay('2026-12-11'))
  assert.ok(!isWorkingDay('2026-12-12') && !isWorkingDay('2026-12-13'))
})

test('addWorkingDays: Fri, Sat, Sun + 2 = Tuesday; Mon + 2 = Wednesday', () => {
  assert.equal(addWorkingDays('2026-12-11', 2), '2026-12-15')
  assert.equal(addWorkingDays('2026-12-12', 2), '2026-12-15')
  assert.equal(addWorkingDays('2026-12-13', 2), '2026-12-15')
  assert.equal(addWorkingDays('2026-12-07', 2), '2026-12-09')
  assert.equal(addWorkingDays('2026-12-09', 2), '2026-12-11')
  assert.equal(addWorkingDays('2026-12-07', 0), '2026-12-07')
})

test('countWorkingDays over weekends', () => {
  assert.equal(countWorkingDays('2026-12-10', '2026-12-15'), 4)
  assert.equal(countWorkingDays('2026-12-12', '2026-12-13'), 0)
  assert.equal(countWorkingDays('2026-12-14', '2026-12-30'), 13)
})

test('requestDays with half days', () => {
  assert.equal(requestDays('2026-12-14', '2026-12-14'), 1)
  assert.equal(requestDays('2026-12-14', '2026-12-14', true, false), 0.5)
  assert.equal(requestDays('2026-12-14', '2026-12-14', false, true), 0.5)
  assert.equal(requestDays('2026-12-14', '2026-12-16'), 3)
  assert.equal(requestDays('2026-12-14', '2026-12-16', true, false), 2.5)
  assert.equal(requestDays('2026-12-14', '2026-12-16', true, true), 2)
  assert.equal(requestDays('2026-12-10', '2026-12-15', true, true), 3)
})

test('overlaps and sameYear', () => {
  const r = (s, e) => ({ startDate: s, endDate: e })
  assert.ok(overlaps(r('2026-12-07', '2026-12-09'), r('2026-12-09', '2026-12-10')))
  assert.ok(!overlaps(r('2026-12-07', '2026-12-08'), r('2026-12-09', '2026-12-10')))
  assert.ok(sameYear('2026-01-01', '2026-12-31'))
  assert.ok(!sameYear('2026-12-31', '2027-01-01'))
})

test('fmtLocal uses local calendar date', () => {
  assert.equal(fmtLocal(new Date(2026, 11, 9, 23, 59)), '2026-12-09')
})
