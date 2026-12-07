import { test, after } from 'node:test'
import assert from 'node:assert/strict'
import { startApi, at, planned } from './helpers.js'

const WED = at(2026, 12, 9)
const apis = []
const start = async (clock) => { const a = await startApi(clock); apis.push(a); return a }
after(() => apis.forEach((a) => a.close()))
const post = (api, t, body) => api.call(t, 'POST', '/leave', body)
const decide = (api, t, id, action, body = {}) => api.call(t, 'POST', `/leave/${id}/${action}`, body)
const logins = (api, ...who) => Promise.all(who.map((w) => api.login(w)))
const newUser = async (api, hr, name, email, role, managerId) => {
  const r = await api.call(hr, 'POST', '/users', { name, email, password: 'pw', role, managerId })
  assert.equal(r.status, 201)
  return { id: r.body.id, token: (await api.call(null, 'POST', '/login', { email, password: 'pw' })).body.token }
}

test('manager decides a report; decision details are recorded and visible to the requester', async () => {
  const api = await start(WED), [e, m] = await logins(api, 'eve', 'manager')
  const r = (await post(api, e, planned('2026-12-16'))).body
  const ok = await decide(api, m, r.id, 'approve', { comment: 'enjoy' })
  assert.equal(ok.status, 200)
  assert.equal(ok.body.status, 'approved')
  assert.equal(ok.body.decidedBy, 2)
  assert.equal(ok.body.decisionComment, 'enjoy')
  assert.match(ok.body.decidedAt, /^2026-12-09T/)
  const seen = (await api.call(e, 'GET', '/leave')).body.find((x) => x.id === r.id)
  assert.equal(seen.status, 'approved'); assert.equal(seen.decisionComment, 'enjoy'); assert.equal(seen.decidedBy, 2)
})

test('HR decides anyone (reject with comment), including a manager request', async () => {
  const api = await start(WED), [s, m, hr] = await logins(api, 'sam', 'manager', 'hr')
  const r1 = (await post(api, s, planned('2026-12-16'))).body
  const r2 = (await post(api, m, planned('2026-12-16'))).body
  const rej = await decide(api, hr, r1.id, 'reject', { comment: 'busy' })
  assert.equal(rej.body.status, 'rejected'); assert.equal(rej.body.decisionComment, 'busy')
  assert.equal((await decide(api, hr, r2.id, 'approve')).body.status, 'approved')

  assert.equal((await post(api, s, planned('2026-12-16'))).status, 201)
})

test('refusals: own request, non-report, employee, unknown id, long comment', async () => {
  const api = await start(WED), [e, s, m, hr] = await logins(api, 'eve', 'sam', 'manager', 'hr')
  const mia = await newUser(api, hr, 'Mia Manager', 'mia@co.com', 'manager')
  const r1 = (await post(api, e, planned('2026-12-16'))).body
  const own = (await post(api, m, planned('2026-12-16'))).body
  assert.equal((await decide(api, s, r1.id, 'approve')).status, 403)
  assert.equal((await decide(api, e, r1.id, 'approve')).status, 403)
  assert.equal((await decide(api, e, r1.id, 'reject')).status, 403)
  assert.equal((await decide(api, mia.token, r1.id, 'approve')).status, 403)
  assert.equal((await decide(api, m, own.id, 'approve')).status, 403)
  assert.equal((await decide(api, m, own.id, 'reject')).status, 403)
  assert.equal((await decide(api, m, 999, 'approve')).status, 404)
  assert.equal((await decide(api, m, r1.id, 'approve', { comment: 'x'.repeat(201) })).status, 400)
  assert.equal((await api.call(e, 'GET', '/leave')).body.find((x) => x.id === r1.id).status, 'pending')
})

test('only pending requests can be decided', async () => {
  const api = await start(WED), [e, m] = await logins(api, 'eve', 'manager')
  const [a, b, c] = [(await post(api, e, planned('2026-12-16'))).body, (await post(api, e, planned('2026-12-18'))).body, (await post(api, e, planned('2026-12-21'))).body]
  await decide(api, m, a.id, 'approve'); await decide(api, m, b.id, 'reject'); await api.call(e, 'POST', `/leave/${c.id}/cancel`)
  for (const id of [a.id, b.id, c.id]) {
    assert.equal((await decide(api, m, id, 'approve')).status, 409, `approve ${id}`)
    assert.equal((await decide(api, m, id, 'reject')).status, 409, `reject ${id}`)
  }
})

test('manager with their own manager: that manager and HR decide, others cannot', async () => {
  const api = await start(WED), [hr, mark] = await logins(api, 'hr', 'manager')
  const mia = await newUser(api, hr, 'Mia Manager', 'mia@co.com', 'manager')
  const max = await newUser(api, hr, 'Max Manager', 'max@co.com', 'manager', mia.id)
  const r = (await post(api, max.token, planned('2026-12-16'))).body
  assert.ok((await api.call(mia.token, 'GET', '/leave')).body.some((x) => x.id === r.id))
  assert.ok(!(await api.call(mark, 'GET', '/leave')).body.some((x) => x.id === r.id))
  assert.equal((await decide(api, mark, r.id, 'approve')).status, 403)
  assert.equal((await decide(api, mia.token, r.id, 'approve')).status, 200)

  const own = (await post(api, mark, planned('2026-12-23'))).body
  assert.equal((await decide(api, mia.token, own.id, 'approve')).status, 403)
  assert.equal((await decide(api, hr, own.id, 'approve')).status, 200)
})

test('list scopes: employee own, manager own + reports, HR all', async () => {
  const api = await start(WED), [e, s, m, hr] = await logins(api, 'eve', 'sam', 'manager', 'hr')
  const olive = await newUser(api, hr, 'Olive Other', 'olive@co.com', 'employee')
  for (const t of [e, s, m, olive.token]) await post(api, t, planned('2026-12-16'))
  const owners = async (t) => [...new Set((await api.call(t, 'GET', '/leave')).body.map((x) => x.userId))].sort((a, b) => a - b)
  assert.deepEqual(await owners(e), [3])
  assert.deepEqual(await owners(m), [2, 3, 4])
  assert.deepEqual(await owners(hr), [2, 3, 4, olive.id])
})

test('approval deducts days; pending and rejected requests do not', async () => {

  const api = await start(WED), [e, m] = await logins(api, 'eve', 'manager')
  const a = (await post(api, e, planned('2026-12-14', '2026-12-16'))).body
  const b = (await post(api, e, planned('2026-12-17', '2026-12-17', { startHalf: true }))).body
  const rej = (await post(api, e, planned('2026-12-18', '2026-12-18'))).body

  assert.equal((await post(api, e, planned('2026-12-21', '2026-12-31'))).status, 201)
  await api.call(e, 'POST', `/leave/${(await api.call(e, 'GET', '/leave')).body[0].id}/cancel`)
  await decide(api, m, a.id, 'approve'); await decide(api, m, b.id, 'approve'); await decide(api, m, rej.id, 'reject')

  assert.equal((await post(api, e, planned('2026-12-18', '2026-12-31'))).status, 409)
  assert.equal((await post(api, e, planned('2026-12-18', '2026-12-31', { startHalf: true }))).status, 201)
})

test('approval over the balance is refused (409) and the request stays pending', async () => {
  const api = await start(WED), [e, m] = await logins(api, 'eve', 'manager')

  const first = await post(api, e, planned('2026-12-14', '2026-12-23'))
  const second = await post(api, e, planned('2026-12-24', '2026-12-31'))
  assert.equal(first.status, 201); assert.equal(first.body.days, 8)
  assert.equal(second.status, 201); assert.equal(second.body.days, 6)
  assert.equal((await decide(api, m, first.body.id, 'approve')).status, 200)
  const refused = await decide(api, m, second.body.id, 'approve')
  assert.equal(refused.status, 409)
  assert.match(refused.body.error, /below zero/i)
  assert.equal((await api.call(e, 'GET', '/leave')).body.find((x) => x.id === second.body.id).status, 'pending')

  assert.equal((await decide(api, m, second.body.id, 'reject')).status, 200)
})

test('later-year check: earlier-year approval that would shrink next year\'s carry-over is refused', async () => {
  const api = await start(WED), [e, m] = await logins(api, 'eve', 'manager')

  const next = await post(api, e, planned('2027-01-04', '2027-01-22'))
  assert.equal(next.status, 201); assert.equal(next.body.days, 15)
  assert.equal((await decide(api, m, next.body.id, 'approve')).status, 200)

  const twelve = await post(api, e, planned('2026-12-14', '2026-12-29'))
  assert.equal(twelve.status, 201); assert.equal(twelve.body.days, 12)
  const refused = await decide(api, m, twelve.body.id, 'approve')
  assert.equal(refused.status, 409)
  assert.match(refused.body.error, /later year|below zero/i)
  assert.equal((await api.call(e, 'GET', '/leave')).body.find((x) => x.id === twelve.body.id).status, 'pending')

  await api.call(e, 'POST', `/leave/${twelve.body.id}/cancel`)
  const eleven = await post(api, e, planned('2026-12-14', '2026-12-28'))
  assert.equal(eleven.body.days, 11)
  assert.equal((await decide(api, m, eleven.body.id, 'approve')).status, 200)
})

test('unauthenticated and raw routes', async () => {
  const api = await start(WED), e = await api.login('eve')
  assert.equal((await api.call(null, 'GET', '/leave')).status, 401)
  assert.equal((await api.call(null, 'POST', '/leave/1/approve')).status, 401)
  for (const [m, p] of [['PATCH', '/leave/1'], ['PUT', '/leave/1'], ['DELETE', '/leave/1']]) assert.equal((await api.call(e, m, p, {})).status, 403, `${m} ${p}`)
})
