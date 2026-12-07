import { test, after } from 'node:test'
import assert from 'node:assert/strict'
import { startApi, at, planned, unplanned } from './helpers.js'

const MON = at(2026, 12, 7), WED = at(2026, 12, 9), FRI = at(2026, 12, 11), SAT = at(2026, 12, 12)
const apis = []
const start = async (clock) => { const a = await startApi(clock); apis.push(a); return a }
after(() => apis.forEach((a) => a.close()))
const post = (api, t, body) => api.call(t, 'POST', '/leave', body)

test('employee and manager can raise; HR cannot', async () => {
  const api = await start(WED)
  for (const who of ['eve', 'manager']) {
    const r = await post(api, await api.login(who), unplanned('2026-12-09', '2026-12-10'))
    assert.equal(r.status, 201)
    assert.equal(r.body.status, 'pending')
    assert.equal(r.body.days, 2)
  }
  assert.equal((await post(api, await api.login('hr'), unplanned('2026-12-09'))).status, 403)
})

test('planned notice: Wed -> Fri earliest, Thu refused', async () => {
  const api = await start(WED), t = await api.login('eve')
  for (const d of ['2026-12-08', '2026-12-09', '2026-12-10']) assert.equal((await post(api, t, planned(d))).status, 400, d)
  assert.equal((await post(api, t, planned('2026-12-11'))).status, 201)
})

test('planned notice raised Mon: Tue refused, Wed accepted', async () => {
  const api = await start(MON), t = await api.login('eve')
  assert.equal((await post(api, t, planned('2026-12-08'))).status, 400)
  assert.equal((await post(api, t, planned('2026-12-09'))).status, 201)
})

test('planned notice raised Fri or Sat: Mon refused, Tue accepted', async () => {
  for (const clock of [FRI, SAT]) {
    const api = await start(clock), t = await api.login('eve')
    assert.equal((await post(api, t, planned('2026-12-14'))).status, 400)
    assert.equal((await post(api, t, planned('2026-12-15'))).status, 201)
  }
})

test('unplanned must start today on a working day', async () => {
  const api = await start(WED), t = await api.login('eve')
  assert.equal((await post(api, t, unplanned('2026-12-10'))).status, 400)
  assert.equal((await post(api, t, unplanned('2026-12-08'))).status, 400)
  assert.equal((await post(api, t, unplanned('2026-12-09'))).status, 201)
  const weekend = await start(SAT)
  assert.equal((await post(weekend, await weekend.login('eve'), unplanned('2026-12-12'))).status, 400)
})

test('invalid input -> 400', async () => {
  const api = await start(WED), t = await api.login('eve')
  const bad = [
    planned('2026-12-16', '2026-12-15'),
    planned('2026-12-19', '2026-12-20'),
    planned('2026-02-30'), planned('nope'), { startDate: '2026-12-16', endDate: '2026-12-16' },
    { ...planned('2026-12-16'), type: 'sick' },
    planned('2026-12-16', '2026-12-16', { reason: 'x'.repeat(201) }),
    planned('2026-12-30', '2027-01-04'),
    planned('2026-12-16', '2026-12-16', { startHalf: 'yes' }),
  ]
  for (const b of bad) assert.equal((await post(api, t, b)).status, 400, JSON.stringify(b))
  assert.equal((await post(api, t, planned('2026-12-17', '2026-12-22'))).body.days, 4)
})

test('half days', async () => {
  const api = await start(WED), t = await api.login('eve')
  assert.equal((await post(api, t, planned('2026-12-14', '2026-12-14', { startHalf: true }))).body.days, 0.5)
  assert.equal((await post(api, t, planned('2026-12-15', '2026-12-15', { endHalf: true }))).body.days, 0.5)
  assert.equal((await post(api, t, planned('2026-12-16', '2026-12-16', { startHalf: true, endHalf: true }))).status, 400)
  assert.equal((await post(api, t, planned('2026-12-17', '2026-12-18', { startHalf: true, endHalf: true }))).body.days, 1)
  assert.equal((await post(api, t, planned('2026-12-21', '2026-12-23', { startHalf: true }))).body.days, 2.5)
  assert.equal((await post(api, t, planned('2026-12-24', '2026-12-26', { endHalf: true }))).status, 400)
})

test('overlap is refused; cancelled requests do not block (rejected: see leave.decide.test.js)', async () => {
  const api = await start(WED), e = await api.login('eve')
  const a = await post(api, e, planned('2026-12-16', '2026-12-17'))
  assert.equal(a.status, 201)
  assert.equal((await post(api, e, planned('2026-12-17', '2026-12-18'))).status, 409)
  const adj = await post(api, e, planned('2026-12-18'))
  assert.equal(adj.status, 201)
  assert.equal((await api.call(e, 'POST', `/leave/${a.body.id}/cancel`)).status, 200)
  assert.equal((await post(api, e, planned('2026-12-16', '2026-12-17'))).status, 201)
  assert.equal((await api.call(e, 'POST', `/leave/${adj.body.id}/cancel`)).status, 200)
  assert.equal((await post(api, e, planned('2026-12-18'))).status, 201)
})

test('balance: exactly the remaining balance is accepted, more is refused', async () => {
  const api = await start(WED), t = await api.login('eve')

  assert.equal((await post(api, t, planned('2026-12-14', '2026-12-31'))).status, 409)
  assert.equal((await post(api, t, planned('2026-12-14', '2026-12-31', { startHalf: true }))).status, 409)
  const ok = await post(api, t, planned('2026-12-14', '2026-12-31', { startHalf: true, endHalf: true }))
  assert.equal(ok.status, 201)
  assert.equal(ok.body.days, 13)

  assert.equal((await post(api, t, planned('2026-12-14'))).status, 409)

  const u = await start(WED), ut = await u.login('sam')
  assert.match((await post(u, ut, unplanned('2026-12-09', '2026-12-16'))).body.error, /unplanned/i)
  assert.equal((await post(u, ut, unplanned('2026-12-09', '2026-12-15'))).status, 201)
})

test('cancel pending: owner only, pending only, 404 for unknown', async () => {
  const api = await start(WED), e = await api.login('eve'), s = await api.login('sam')
  const r = await post(api, e, planned('2026-12-16'))
  assert.equal((await api.call(s, 'POST', `/leave/${r.body.id}/cancel`)).status, 403)
  const c = await api.call(e, 'POST', `/leave/${r.body.id}/cancel`)
  assert.equal(c.status, 200)
  assert.equal(c.body.status, 'cancelled')
  assert.equal((await api.call(e, 'POST', `/leave/${r.body.id}/cancel`)).status, 409)
  assert.equal((await api.call(e, 'POST', '/leave/999/cancel')).status, 404)
})

test('server-set fields ignore client values; list is own requests, newest first', async () => {
  const api = await start(WED), e = await api.login('eve'), s = await api.login('sam')
  const r = await post(api, e, { ...planned('2026-12-16'), userId: 4, status: 'approved', createdAt: 'x', days: 99, decidedBy: 2 })
  assert.equal(r.body.userId, 3)
  assert.equal(r.body.status, 'pending')
  assert.equal(r.body.days, 1)
  assert.equal(r.body.decidedBy, null)
  assert.match(r.body.createdAt, /^2026-12-09T/)
  await post(api, e, planned('2026-12-18'))
  await post(api, s, planned('2026-12-16'))
  const list = (await api.call(e, 'GET', '/leave')).body
  assert.equal(list.length, 2)
  assert.ok(list.every((x) => x.userId === 3 && x.requesterName === 'Eve Employee'))
  assert.ok(list[0].id > list[1].id)
})
