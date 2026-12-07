import { test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import { startApi } from './helpers.js'

let api
before(async () => { api = await startApi() })
after(() => api.close())

for (const who of ['eve', 'manager', 'hr']) {
  test(`${who} can check in then out; repeats are rejected`, async () => {
    const t = await api.login(who)
    assert.equal((await api.call(t, 'POST', '/attendance/check-out')).status, 409)
    const inn = await api.call(t, 'POST', '/attendance/check-in')
    assert.equal(inn.status, 201)
    assert.equal(inn.body.checkOut, null)
    assert.equal((await api.call(t, 'POST', '/attendance/check-in')).status, 409)
    const out = await api.call(t, 'POST', '/attendance/check-out')
    assert.equal(out.status, 200)
    assert.ok(out.body.checkOut)
    assert.equal((await api.call(t, 'POST', '/attendance/check-out')).status, 409)
  })
}

test('employee sees only own rows; clients cannot check in for others', async () => {
  const eve = await api.login('eve'), sam = await api.login('sam')
  await api.call(sam, 'POST', '/attendance/check-in')
  const sent = await api.call(eve, 'POST', '/attendance/check-in', { userId: 4 })
  assert.equal(sent.status, 409)
  const rows = (await api.call(eve, 'GET', '/attendance')).body
  assert.ok(rows.length >= 1)
  assert.ok(rows.every((r) => r.userId === 3))
  const sorted = [...rows].sort((a, b) => b.date.localeCompare(a.date))
  assert.deepEqual(rows.map((r) => r.id), sorted.map((r) => r.id))
})
