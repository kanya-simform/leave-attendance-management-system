import { test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import { startApi, at, planned, addUser, loginAs } from './helpers.js'

let api
before(async () => { api = await startApi(at(2026, 12, 7)) })
after(() => api.close())

const patch = (token, id, body) => api.call(token, 'PATCH', `/users/${id}`, body)

test('FR-201 hr edits name, email, role and manager; response has no password', async () => {
  const hr = await api.login('hr')
  const u = await addUser(api, hr)
  const r = await patch(hr, u.id, { name: 'Renamed', email: 'renamed@co.com', role: 'manager', managerId: 2 })
  assert.equal(r.status, 200)
  assert.deepEqual([r.body.name, r.body.email, r.body.role, r.body.managerId], ['Renamed', 'renamed@co.com', 'manager', 2])
  assert.equal('password' in r.body, false)
  const list = (await api.call(hr, 'GET', '/users')).body.find((x) => x.id === u.id)
  assert.equal(list.name, 'Renamed')
})

test('FR-202 employee and manager are refused, including on themselves', async () => {
  for (const [who, own] of [['eve', 3], ['manager', 2]]) {
    const t = await api.login(who)
    assert.equal((await patch(t, 4, { name: 'Hacked' })).status, 403, `${who} edits other`)
    assert.equal((await patch(t, own, { name: 'Hacked' })).status, 403, `${who} edits self`)
  }
  assert.equal((await patch(null, 4, { name: 'x' })).status, 401)
})

test('FR-203 duplicate email (any letter case) is 409; re-sending own email is fine', async () => {
  const hr = await api.login('hr')
  const u = await addUser(api, hr)
  assert.equal((await patch(hr, u.id, { email: 'EVE@co.com' })).status, 409)
  assert.equal((await patch(hr, u.id, { email: u.email.toUpperCase() })).status, 200)
})

test('FR-204 invalid name, email or role -> 400', async () => {
  const hr = await api.login('hr')
  const u = await addUser(api, hr)
  for (const bad of [{ name: '' }, { name: '   ' }, { email: 'not-an-email' }, { email: '' }, { role: 'admin' }]) {
    assert.equal((await patch(hr, u.id, bad)).status, 400, JSON.stringify(bad))
  }
})

test('FR-205 manager must be an active manager; hr cannot have one; string ids are accepted', async () => {
  const hr = await api.login('hr')
  const u = await addUser(api, hr)
  for (const managerId of [3, 1, u.id, 999]) assert.equal((await patch(hr, u.id, { managerId })).status, 400, `managerId ${managerId}`)
  assert.equal((await patch(hr, u.id, { managerId: '2' })).body.managerId, 2)
  assert.equal((await patch(hr, u.id, { managerId: null })).body.managerId, null)
  const h = await patch(hr, u.id, { role: 'hr', managerId: 2 })
  assert.equal(h.status, 400)
})

test('FR-205 changing role to hr clears the manager', async () => {
  const hr = await api.login('hr')
  const u = await addUser(api, hr, { managerId: 2 })
  const r = await patch(hr, u.id, { role: 'hr' })
  assert.equal(r.status, 200)
  assert.equal(r.body.managerId, null)
})

test('FR-206 an invalid field changes nothing', async () => {
  const hr = await api.login('hr')
  const u = await addUser(api, hr)
  assert.equal((await patch(hr, u.id, { name: 'Partly', email: 'bad' })).status, 400)
  const after = (await api.call(hr, 'GET', '/users')).body.find((x) => x.id === u.id)
  assert.equal(after.name, u.name)
  assert.equal(after.email, u.email)
})

test('edge cases: no-op edit succeeds; employee -> manager works; unknown id is 404; password and active are not editable', async () => {
  const hr = await api.login('hr')
  const u = await addUser(api, hr, { managerId: 2 })
  const same = await patch(hr, u.id, { name: u.name })
  assert.equal(same.status, 200)
  assert.equal(same.body.managerId, 2)
  const up = await patch(hr, u.id, { role: 'manager' })
  assert.equal(up.status, 200)
  assert.equal(up.body.role, 'manager')
  assert.equal((await patch(hr, 9999, { name: 'x' })).status, 404)
  const sneaky = await patch(hr, u.id, { password: 'changed', active: false })
  assert.equal(sneaky.status, 200)
  assert.equal(sneaky.body.active, true)
  assert.equal((await loginAs(api, u.email, u.password)).status, 200)
})

test('FR-214 hr cannot change their own role but can edit their own name', async () => {
  const hr = await api.login('hr')
  assert.equal((await patch(hr, 1, { role: 'employee' })).status, 409)
  assert.equal((await patch(hr, 1, { name: 'Hannah H.' })).status, 200)
})

test('FR-216 changing a manager moves visibility and approval to the new manager', async () => {
  const hr = await api.login('hr')
  const m2 = await addUser(api, hr, { role: 'manager' })
  const m2t = (await loginAs(api, m2.email, m2.password)).body.token
  const m1 = await api.login('manager')
  const sam = await api.login('sam')
  await api.call(sam, 'POST', '/attendance/check-in')
  const reqId = (await api.call(sam, 'POST', '/leave', planned('2026-12-14'))).body.id
  assert.ok(reqId)
  assert.ok((await api.call(m1, 'GET', '/attendance')).body.some((r) => r.userId === 4))
  assert.equal((await api.call(m2t, 'GET', '/attendance')).body.some((r) => r.userId === 4), false)

  assert.equal((await patch(hr, 4, { managerId: m2.id })).status, 200)

  assert.equal((await api.call(m1, 'GET', '/attendance')).body.some((r) => r.userId === 4), false)
  assert.ok((await api.call(m2t, 'GET', '/attendance')).body.some((r) => r.userId === 4))
  assert.equal((await api.call(m1, 'POST', `/leave/${reqId}/approve`, {})).status, 403)
  assert.equal((await api.call(m2t, 'POST', `/leave/${reqId}/approve`, {})).status, 200)
})
