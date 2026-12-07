import { test, after } from 'node:test'
import assert from 'node:assert/strict'
import { startApi, at, makeClock, planned, unplanned } from './helpers.js'

const WED = at(2026, 12, 9)
const apis = []
const start = async (clock) => { const a = await startApi(clock); apis.push(a); return a }
after(() => apis.forEach((a) => a.close()))
const post = (api, t, body) => api.call(t, 'POST', '/leave', body)
const decide = (api, t, id, action = 'approve') => api.call(t, 'POST', `/leave/${id}/${action}`, {})
const balance = async (api, t, year = '') => (await api.call(t, 'GET', `/leave/balance${year ? `?year=${year}` : ''}`)).body

test('own balance starts at 13 planned / 5 unplanned and changes only on approval', async () => {
  const api = await start(WED), [e, m] = [await api.login('eve'), await api.login('manager')]
  assert.deepEqual(await balance(api, e), { year: 2026, planned: { total: 13, used: 0, remaining: 13 }, unplanned: { total: 5, used: 0, remaining: 5 } })
  const p = (await post(api, e, planned('2026-12-14', '2026-12-16'))).body
  const u = (await post(api, e, unplanned('2026-12-09'))).body
  assert.equal((await balance(api, e)).planned.remaining, 13)
  await decide(api, m, p.id); await decide(api, m, u.id)
  const b = await balance(api, e)
  assert.deepEqual(b.planned, { total: 13, used: 3, remaining: 10 })
  assert.deepEqual(b.unplanned, { total: 5, used: 1, remaining: 4 })

  assert.equal((await balance(api, m)).planned.remaining, 13)
})

test('visibility: HR has no balance of their own; only HR lists everyone', async () => {
  const api = await start(WED), [e, m, hr] = [await api.login('eve'), await api.login('manager'), await api.login('hr')]
  assert.equal((await api.call(hr, 'GET', '/leave/balance')).status, 403)
  for (const t of [e, m]) assert.equal((await api.call(t, 'GET', '/leave/balances')).status, 403)
  assert.equal((await api.call(null, 'GET', '/leave/balances')).status, 401)
  const all = await api.call(hr, 'GET', '/leave/balances')
  assert.equal(all.status, 200)
  assert.deepEqual(all.body.map((x) => x.name).sort(), ['Eve Employee', 'Mark Manager', 'Sam Employee'])
  assert.ok(all.body.every((x) => x.year === 2026 && x.planned.remaining === 13 && x.unplanned.remaining === 5 && !('password' in x)))

  assert.equal((await api.call(e, 'GET', '/leave/balance?userId=4')).body.planned.remaining, 13)
})

test('year parameter is validated', async () => {
  const api = await start(WED), [e, hr] = [await api.login('eve'), await api.login('hr')]
  for (const y of ['abc', '1999', '2101', '20261']) {
    assert.equal((await api.call(e, 'GET', `/leave/balance?year=${y}`)).status, 400, y)
    assert.equal((await api.call(hr, 'GET', `/leave/balances?year=${y}`)).status, 400, y)
  }
  assert.equal((await api.call(e, 'GET', '/leave/balance?year=2027')).body.year, 2027)
})

test('cancel approved leave: requester only, before it starts, balance restored', async () => {
  const api = await start(WED), [e, s, m] = [await api.login('eve'), await api.login('sam'), await api.login('manager')]
  const r = (await post(api, e, planned('2026-12-14', '2026-12-16'))).body
  await decide(api, m, r.id)
  assert.equal((await balance(api, e)).planned.remaining, 10)
  assert.equal((await api.call(s, 'POST', `/leave/${r.id}/cancel`)).status, 403)
  assert.equal((await api.call(m, 'POST', `/leave/${r.id}/cancel`)).status, 403)
  const c = await api.call(e, 'POST', `/leave/${r.id}/cancel`)
  assert.equal(c.status, 200); assert.equal(c.body.status, 'cancelled')
  assert.equal((await balance(api, e)).planned.remaining, 13)
  assert.equal((await api.call(e, 'POST', `/leave/${r.id}/cancel`)).status, 409)
})

test('approved leave that has started cannot be cancelled', async () => {
  const clock = makeClock(2026, 12, 9)
  const api = await start(clock), [e, m] = [await api.login('eve'), await api.login('manager')]
  const today = (await post(api, e, unplanned('2026-12-09'))).body
  await decide(api, m, today.id)
  assert.equal((await api.call(e, 'POST', `/leave/${today.id}/cancel`)).status, 409)
  const later = (await post(api, e, planned('2026-12-14', '2026-12-16'))).body
  await decide(api, m, later.id)
  clock.set(2026, 12, 14)
  assert.equal((await api.call(e, 'POST', `/leave/${later.id}/cancel`)).status, 409)
  assert.equal((await balance(api, e)).unplanned.remaining, 4)
})

test('carry-over into the next year: up to 2 planned days, never unplanned', async () => {
  const clock = makeClock(2026, 12, 9)
  const api = await start(clock), [e, s, m] = [await api.login('eve'), await api.login('sam'), await api.login('manager')]
  await decide(api, m, (await post(api, e, planned('2026-12-14', '2026-12-16'))).body.id)
  await decide(api, m, (await post(api, s, planned('2026-12-14', '2026-12-29'))).body.id)
  await decide(api, m, (await post(api, s, unplanned('2026-12-09'))).body.id)
  clock.set(2027, 1, 5)
  const eve = await balance(api, e)
  assert.equal(eve.year, 2027)
  assert.deepEqual(eve.planned, { total: 15, used: 0, remaining: 15 })
  const sam = await balance(api, s)
  assert.deepEqual(sam.planned, { total: 14, used: 0, remaining: 14 })
  assert.deepEqual(sam.unplanned, { total: 5, used: 0, remaining: 5 })
  assert.deepEqual((await balance(api, e, 2026)).planned, { total: 13, used: 3, remaining: 10 })
})
