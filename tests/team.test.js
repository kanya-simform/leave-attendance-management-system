import { test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import { startApi, SEED } from './helpers.js'

let api
before(async () => { api = await startApi() })
after(() => api.close())

test('manager sees own + direct reports, not other employees', async () => {
  const hr = await api.login('hr')
  const other = await api.call(hr, 'POST', '/users', { name: 'Olive Other', email: 'olive@co.com', password: 'pw', role: 'employee' })
  assert.equal(other.status, 201)
  for (const who of ['eve', 'sam', 'manager']) await api.call(await api.login(who), 'POST', '/attendance/check-in')
  const olive = (await api.call(null, 'POST', '/login', { email: 'olive@co.com', password: 'pw' })).body.token
  await api.call(olive, 'POST', '/attendance/check-in')

  const m = await api.login('manager')
  const ids = new Set((await api.call(m, 'GET', '/attendance')).body.map((r) => r.userId))
  assert.deepEqual([...ids].sort(), [2, 3, 4])
  const users = (await api.call(m, 'GET', '/users')).body
  assert.deepEqual(users.map((u) => u.id).sort(), [2, 3, 4])
  assert.ok(users.every((u) => !('password' in u)))
})

test('employee cannot see anyone else', async () => {
  const eve = await api.login('eve')
  assert.deepEqual((await api.call(eve, 'GET', '/users')).body.map((u) => u.id), [3])
  assert.ok((await api.call(eve, 'GET', '/attendance')).body.every((r) => r.userId === 3))
})
