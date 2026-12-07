import { test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import { startApi } from './helpers.js'

let api
before(async () => { api = await startApi() })
after(() => api.close())

test('hr sees all attendance and all users', async () => {
  for (const who of ['eve', 'sam', 'manager', 'hr']) await api.call(await api.login(who), 'POST', '/attendance/check-in')
  const hr = await api.login('hr')
  assert.equal((await api.call(hr, 'GET', '/attendance')).body.length, 4)
  const users = (await api.call(hr, 'GET', '/users')).body
  assert.equal(users.length, 4)
  assert.ok(users.every((u) => !('password' in u)))
})

test('raw json-server routes and writes are forbidden for every role', async () => {
  for (const who of ['eve', 'manager', 'hr']) {
    const t = await api.login(who)
    for (const [m, p] of [['GET', '/db'], ['PATCH', '/attendance/1'], ['PUT', '/users/1'], ['DELETE', '/users/1'], ['POST', '/attendance']]) {
      assert.equal((await api.call(t, m, p, {})).status, 403, `${who} ${m} ${p}`)
    }
  }
})

test('unauthenticated raw routes -> 401', async () => {
  assert.equal((await api.call(null, 'GET', '/db')).status, 401)
  assert.equal((await api.call(null, 'DELETE', '/users/1')).status, 401)
})

test('FR-212 users cannot be deleted by any role, and stay listed after the attempts', async () => {
  for (const who of ['hr', 'manager', 'eve']) {
    const t = await api.login(who)
    for (const [m, p] of [['DELETE', '/users/3'], ['PUT', '/users/3'], ['DELETE', '/users']]) {
      assert.equal((await api.call(t, m, p, {})).status, 403, `${who} ${m} ${p}`)
    }
  }
  const hr = await api.login('hr')
  assert.ok((await api.call(hr, 'GET', '/users')).body.some((u) => u.id === 3))
})
