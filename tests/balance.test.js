import { test } from 'node:test'
import assert from 'node:assert/strict'
import { total, used, remaining, summary, staysNonNegative } from '../server/balance.js'

const START = 2026
let id = 0
const rec = (over) => ({ id: ++id, userId: 3, type: 'planned', startDate: '2026-12-14', endDate: '2026-12-14', days: 1, status: 'approved', ...over })

test('a new user has 13 planned and 5 unplanned days', () => {
  const s = summary([], 3, 2026, START)
  assert.deepEqual(s.planned, { total: 13, used: 0, remaining: 13 })
  assert.deepEqual(s.unplanned, { total: 5, used: 0, remaining: 5 })
})

test('only approved requests reduce the balance', () => {
  const records = ['pending', 'rejected', 'cancelled'].map((status) => rec({ status, days: 4 }))
  assert.equal(remaining(records, 3, 2026, 'planned', START), 13)
  records.push(rec({ days: 2.5 }))
  assert.equal(used(records, 3, 2026, 'planned'), 2.5)
  assert.equal(remaining(records, 3, 2026, 'planned', START), 10.5)
  assert.equal(remaining(records, 4, 2026, 'planned', START), 13)
})

test('types are tracked separately', () => {
  const records = [rec({ type: 'unplanned', days: 2 })]
  assert.equal(remaining(records, 3, 2026, 'unplanned', START), 3)
  assert.equal(remaining(records, 3, 2026, 'planned', START), 13)
})

test('carry-over: up to 2 unused planned days, none for unplanned or the start year', () => {
  assert.equal(total([], 3, 2026, 'planned', START), 13)
  assert.equal(total([], 3, 2027, 'planned', START), 15)
  assert.equal(total([rec({ days: 12 })], 3, 2027, 'planned', START), 14)
  assert.equal(total([rec({ days: 13 })], 3, 2027, 'planned', START), 13)
  assert.equal(total([rec({ days: 11 })], 3, 2027, 'planned', START), 15)
  assert.equal(total([rec({ type: 'unplanned', days: 1 })], 3, 2027, 'unplanned', START), 5)
})

test('the 2-day cap does not compound across years', () => {
  assert.equal(total([], 3, 2028, 'planned', START), 15)
})

test('staysNonNegative checks later years for planned leave', () => {

  const next = rec({ startDate: '2027-01-04', endDate: '2027-01-22', days: 15 })
  const earlier12 = rec({ id: 900, status: 'pending', days: 12 })
  const earlier11 = rec({ id: 901, status: 'pending', days: 11 })
  assert.equal(staysNonNegative([next, earlier12], 3, earlier12, START), false)
  assert.equal(staysNonNegative([next, earlier11], 3, earlier11, START), true)
})

test('staysNonNegative: own year, other users, and unplanned', () => {
  const big = rec({ id: 902, status: 'pending', days: 14 })
  assert.equal(staysNonNegative([big], 3, big, START), false)
  const eve = rec({ id: 903, userId: 3, startDate: '2027-01-04', endDate: '2027-01-22', days: 15 })
  const other = rec({ id: 904, userId: 4, status: 'pending', days: 12 })
  assert.equal(staysNonNegative([eve, other], 4, other, START), true)
  const un = rec({ id: 905, type: 'unplanned', status: 'pending', days: 5 })
  assert.equal(staysNonNegative([un], 3, un, START), true)
  const un6 = rec({ id: 906, type: 'unplanned', status: 'pending', days: 5.5 })
  assert.equal(staysNonNegative([un6], 3, un6, START), false)
})
