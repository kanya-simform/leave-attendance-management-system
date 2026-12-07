import { test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import { startApi } from './helpers.js'

let api
before(async () => { api = await startApi() })
after(() => api.close())

const good = { name: 'New Person', email: 'new@co.com', password: 'pw1', role: 'employee', managerId: 2 }

test('hr can add a user; response has no password; new user can log in', async () => {
  const hr = await api.login('hr')
  const r = await api.call(hr, 'POST', '/users', good)
  assert.equal(r.status, 201)
  assert.equal('password' in r.body, false)
  assert.equal(r.body.managerId, 2)
  const l = await api.call(null, 'POST', '/login', { email: good.email, password: good.password })
  assert.equal(l.status, 200)
})

test('employee and manager are refused', async () => {
  for (const who of ['eve', 'manager']) {
    const t = await api.login(who)
    assert.equal((await api.call(t, 'POST', '/users', { ...good, email: `${who}x@co.com` })).status, 403)
  }
})

test('duplicate email (case-insensitive) -> 409', async () => {
  const hr = await api.login('hr')
  assert.equal((await api.call(hr, 'POST', '/users', { ...good, email: 'EVE@co.com' })).status, 409)
})

test('invalid input -> 400', async () => {
  const hr = await api.login('hr')
  const bad = [
    { ...good, email: 'a@co.com', name: '' },
    { ...good, email: 'b@co.com', password: undefined },
    { ...good, email: 'c@co.com', role: 'admin' },
    { ...good, email: 'd@co.com', managerId: 3 },
    { ...good, email: 'e@co.com', managerId: 999 },
  ]
  for (const b of bad) assert.equal((await api.call(hr, 'POST', '/users', b)).status, 400)
})
