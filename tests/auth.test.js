import { test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import { startApi, SEED } from './helpers.js'

let api
before(async () => { api = await startApi() })
after(() => api.close())

test('valid login returns token and user without password', async () => {
  const r = await api.call(null, 'POST', '/login', { email: SEED.eve[0], password: SEED.eve[1] })
  assert.equal(r.status, 200)
  assert.ok(r.body.token)
  assert.equal(r.body.user.role, 'employee')
  assert.equal('password' in r.body.user, false)
})

test('wrong password -> 401; missing token -> 401', async () => {
  assert.equal((await api.call(null, 'POST', '/login', { email: SEED.eve[0], password: 'nope' })).status, 401)
  assert.equal((await api.call(null, 'GET', '/attendance')).status, 401)
  assert.equal((await api.call('bogus', 'GET', '/me')).status, 401)
})

test('/me has no password; logout revokes token', async () => {
  const t = await api.login('eve')
  const me = await api.call(t, 'GET', '/me')
  assert.equal(me.status, 200)
  assert.equal('password' in me.body, false)
  assert.equal((await api.call(t, 'POST', '/logout')).status, 204)
  assert.equal((await api.call(t, 'GET', '/me')).status, 401)
})
