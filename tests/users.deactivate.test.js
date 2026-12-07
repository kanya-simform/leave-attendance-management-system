import { test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import { startApi, addUser, loginAs, at, planned } from './helpers.js'

let api
before(async () => { api = await startApi(at(2026, 12, 7)) })
after(() => api.close())

const deactivate = (t, id) => api.call(t, 'POST', `/users/${id}/deactivate`)
const reactivate = (t, id) => api.call(t, 'POST', `/users/${id}/reactivate`)

test('FR-207 hr deactivates and reactivates; repeating is a no-op success', async () => {
  const hr = await api.login('hr')
  const u = await addUser(api, hr)
  assert.equal(u.active, true)
  const d = await deactivate(hr, u.id)
  assert.equal(d.status, 200)
  assert.equal(d.body.active, false)
  assert.equal('password' in d.body, false)
  assert.equal((await deactivate(hr, u.id)).status, 200)
  const r = await reactivate(hr, u.id)
  assert.equal(r.status, 200)
  assert.equal(r.body.active, true)
  assert.equal((await reactivate(hr, u.id)).status, 200)
  assert.equal((await deactivate(hr, 9999)).status, 404)
})

test('FR-208 employee and manager cannot deactivate or reactivate anyone', async () => {
  for (const who of ['eve', 'manager']) {
    const t = await api.login(who)
    assert.equal((await deactivate(t, 4)).status, 403, `${who} deactivate`)
    assert.equal((await reactivate(t, 4)).status, 403, `${who} reactivate`)
    assert.equal((await deactivate(t, SELF[who])).status, 403, `${who} deactivate self`)
  }
  assert.equal((await deactivate(null, 4)).status, 401)
})
const SELF = { eve: 3, manager: 2 }

test('FR-209 a deactivated user cannot log in (403 with the right password, 401 with a wrong one)', async () => {
  const hr = await api.login('hr')
  const u = await addUser(api, hr)
  await deactivate(hr, u.id)
  const ok = await loginAs(api, u.email, u.password)
  assert.equal(ok.status, 403)
  assert.match(ok.body.error, /deactivated/i)
  assert.equal('token' in ok.body, false)
  assert.equal((await loginAs(api, u.email, 'wrong')).status, 401)
})

test('FR-210 every open session of the user ends immediately', async () => {
  const hr = await api.login('hr')
  const u = await addUser(api, hr)
  const t1 = (await loginAs(api, u.email, u.password)).body.token
  const t2 = (await loginAs(api, u.email, u.password)).body.token
  assert.equal((await api.call(t1, 'GET', '/me')).status, 200)
  await deactivate(hr, u.id)
  for (const t of [t1, t2]) {
    assert.equal((await api.call(t, 'GET', '/me')).status, 401)
    assert.equal((await api.call(t, 'POST', '/attendance/check-in')).status, 401)
    assert.equal((await api.call(t, 'POST', '/leave', planned('2026-12-14'))).status, 401)
  }

  assert.equal((await api.call(hr, 'GET', '/me')).status, 200)
})

test('FR-211 reactivation restores login with the same credentials, not the old tokens; history is intact (FR-212, SC-204)', async () => {
  const hr = await api.login('hr')
  const u = await addUser(api, hr, { managerId: 2 })
  const old = (await loginAs(api, u.email, u.password)).body.token
  await api.call(old, 'POST', '/attendance/check-in')
  const leaveId = (await api.call(old, 'POST', '/leave', planned('2026-12-14'))).body.id
  assert.ok(leaveId)
  await deactivate(hr, u.id)
  await reactivate(hr, u.id)
  assert.equal((await api.call(old, 'GET', '/me')).status, 401)
  const fresh = await loginAs(api, u.email, u.password)
  assert.equal(fresh.status, 200)
  const t = fresh.body.token
  assert.equal((await api.call(t, 'GET', '/attendance')).body.length, 1)
  assert.equal((await api.call(t, 'GET', '/leave')).body.length, 1)
})

test('FR-217 hr still sees a deactivated user in users, attendance and balances, marked inactive', async () => {
  const hr = await api.login('hr')
  const u = await addUser(api, hr, { managerId: 2 })
  const t = (await loginAs(api, u.email, u.password)).body.token
  await api.call(t, 'POST', '/attendance/check-in')
  await deactivate(hr, u.id)
  const users = (await api.call(hr, 'GET', '/users')).body
  assert.equal(users.find((x) => x.id === u.id).active, false)
  assert.ok((await api.call(hr, 'GET', '/attendance')).body.some((r) => r.userId === u.id))
  const bal = (await api.call(hr, 'GET', '/leave/balances')).body.find((r) => r.userId === u.id)
  assert.equal(bal.active, false)
  assert.equal((await api.call(hr, 'GET', '/leave/balances')).body.find((r) => r.userId === 3).active, true)
})

test('FR-213/FR-214 hr cannot deactivate self; a second hr can be deactivated while another stays active', async () => {
  const hr = await api.login('hr')
  assert.equal((await deactivate(hr, 1)).status, 409)
  const hr2 = await addUser(api, hr, { role: 'hr' })
  assert.equal((await deactivate(hr, hr2.id)).status, 200)
  assert.equal((await api.call(hr, 'GET', '/me')).status, 200)
  await reactivate(hr, hr2.id)

  const t2 = (await loginAs(api, hr2.email, hr2.password)).body.token
  assert.equal((await deactivate(t2, hr2.id)).status, 409)
})
