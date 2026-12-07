import { test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import { startApi, addUser, loginAs, at, planned } from './helpers.js'

let api
before(async () => { api = await startApi(at(2026, 12, 7)) })
after(() => api.close())

const deactivate = (t, id) => api.call(t, 'POST', `/users/${id}/deactivate`)
const reactivate = (t, id) => api.call(t, 'POST', `/users/${id}/reactivate`)
const patch = (t, id, body) => api.call(t, 'PATCH', `/users/${id}`, body)
const managerOf = async (hr, id) => (await api.call(hr, 'GET', '/users')).body.find((u) => u.id === id).managerId
const tok = async (u) => (await loginAs(api, u.email, u.password)).body.token

async function team(hr) {
  const m = await addUser(api, hr, { role: 'manager' })
  const a = await addUser(api, hr, { managerId: m.id })
  const b = await addUser(api, hr, { managerId: m.id })
  await deactivate(hr, b.id)
  return { m, a, b }
}

test('FR-215 deactivating a manager succeeds and clears the manager of every report, active or deactivated; HR then decides their leave', async () => {
  const hr = await api.login('hr')
  const { m, a, b } = await team(hr)
  const mt = await tok(m)
  const at_ = await tok(a)
  const reqId = (await api.call(at_, 'POST', '/leave', planned('2026-12-14'))).body.id
  assert.equal((await api.call(mt, 'GET', '/leave')).body.some((r) => r.id === reqId), true)

  const d = await deactivate(hr, m.id)
  assert.equal(d.status, 200)
  assert.equal(await managerOf(hr, a.id), null)
  assert.equal(await managerOf(hr, b.id), null)
  assert.equal((await api.call(mt, 'GET', '/me')).status, 401)
  const approved = await api.call(hr, 'POST', `/leave/${reqId}/approve`, {})
  assert.equal(approved.status, 200)
  assert.equal(approved.body.status, 'approved')
})

test('FR-215 demoting a manager clears their reports; the former manager no longer sees them or decides their leave', async () => {
  const hr = await api.login('hr')
  const { m, a } = await team(hr)
  const mt = await tok(m)
  const at_ = await tok(a)
  await api.call(at_, 'POST', '/attendance/check-in')
  const reqId = (await api.call(at_, 'POST', '/leave', planned('2026-12-14'))).body.id
  assert.ok((await api.call(mt, 'GET', '/attendance')).body.some((r) => r.userId === a.id))

  assert.equal((await patch(hr, m.id, { role: 'employee' })).status, 200)
  assert.equal(await managerOf(hr, a.id), null)
  assert.equal((await api.call(mt, 'GET', '/attendance')).body.some((r) => r.userId === a.id), false)
  assert.equal((await api.call(mt, 'GET', '/leave')).body.some((r) => r.id === reqId), false)
  assert.equal((await api.call(mt, 'POST', `/leave/${reqId}/approve`, {})).status, 403)
  assert.equal((await api.call(hr, 'POST', `/leave/${reqId}/approve`, {})).status, 200)
})

test('FR-221 reactivating or re-promoting the manager restores no reports', async () => {
  const hr = await api.login('hr')
  const { m, a } = await team(hr)
  await deactivate(hr, m.id)
  assert.equal((await reactivate(hr, m.id)).status, 200)
  assert.equal(await managerOf(hr, a.id), null)
  const d = await addUser(api, hr, { role: 'manager' })
  const e = await addUser(api, hr, { managerId: d.id })
  await patch(hr, d.id, { role: 'employee' })
  await patch(hr, d.id, { role: 'manager' })
  assert.equal(await managerOf(hr, e.id), null)
})

test('FR-221 reactivating a deactivated report never fails because of their manager', async () => {
  const hr = await api.login('hr')
  const { m, b } = await team(hr)
  await deactivate(hr, m.id)
  const r = await reactivate(hr, b.id)
  assert.equal(r.status, 200)
  assert.equal(r.body.managerId, null)
  assert.equal((await loginAs(api, b.email, b.password)).status, 200)
})

test('deactivating a manager with no reports, or a plain employee, clears nobody else', async () => {
  const hr = await api.login('hr')
  const { m, a } = await team(hr)
  const other = await addUser(api, hr, { managerId: 2 })
  await deactivate(hr, a.id)
  assert.equal(await managerOf(hr, other.id), 2)
  assert.equal(await managerOf(hr, a.id), m.id)
})

test('FR-213/FR-214 the only active hr cannot be deactivated or demoted', async () => {
  const hr = await api.login('hr')
  const hr2 = await addUser(api, hr, { role: 'hr' })
  const t2 = await tok(hr2)
  assert.equal((await deactivate(hr, hr2.id)).status, 200)
  assert.equal((await deactivate(hr, 1)).status, 409)
  assert.equal((await patch(hr, 1, { role: 'manager' })).status, 409)
  assert.equal((await api.call(t2, 'GET', '/me')).status, 401)
})

test('FR-218 a deactivated manager cannot be assigned on create or edit', async () => {
  const hr = await api.login('hr')
  const m = await addUser(api, hr, { role: 'manager' })
  await deactivate(hr, m.id)
  const c = await api.call(hr, 'POST', '/users', { name: 'X', email: 'x-deact@co.com', password: 'pw', role: 'employee', managerId: m.id })
  assert.equal(c.status, 400)
  const e = await addUser(api, hr)
  assert.equal((await patch(hr, e.id, { managerId: m.id })).status, 400)
  await reactivate(hr, m.id)
  assert.equal((await patch(hr, e.id, { managerId: m.id })).status, 200)
})
