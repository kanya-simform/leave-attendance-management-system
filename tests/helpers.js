import { copyFileSync, mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createApp } from '../server/app.js'

export const SEED = { hr: ['hr@co.com', 'hr123'], manager: ['manager@co.com', 'mgr123'], eve: ['eve@co.com', 'emp123'], sam: ['sam@co.com', 'emp123'] }

export async function startApi(opts) {
  const dir = mkdtempSync(join(tmpdir(), 'att-'))
  const dbPath = join(dir, 'db.json')
  copyFileSync(new URL('./seed.fixture.json', import.meta.url), dbPath)
  const server = createApp(dbPath, opts).listen(0)
  await new Promise((r) => server.once('listening', r))
  const base = `http://localhost:${server.address().port}`

  const call = async (token, method, path, body) => {
    const r = await fetch(base + path, {
      method,
      headers: { 'Content-Type': 'application/json', ...(token && { Authorization: `Bearer ${token}` }) },
      body: body && method !== 'GET' ? JSON.stringify(body) : undefined,
    })
    const text = await r.text()
    return { status: r.status, body: text ? JSON.parse(text) : null }
  }
  const login = async (who) => (await call(null, 'POST', '/login', { email: SEED[who][0], password: SEED[who][1] })).body.token
  return { call, login, close: () => server.close() }
}

export const at = (y, m, d) => ({ now: () => new Date(y, m - 1, d, 12) })

export function makeClock(y, m, d) {
  let cur = new Date(y, m - 1, d, 12)
  return { now: () => cur, set: (yy, mm, dd) => { cur = new Date(yy, mm - 1, dd, 12) } }
}
export const planned = (startDate, endDate = startDate, extra = {}) => ({ type: 'planned', startDate, endDate, ...extra })
export const unplanned = (startDate, endDate = startDate, extra = {}) => ({ type: 'unplanned', startDate, endDate, ...extra })

export async function addUser(api, hrToken, over = {}) {
  const n = Math.random().toString(36).slice(2, 8)
  const body = { name: `User ${n}`, email: `u${n}@co.com`, password: 'pw1', role: 'employee', ...over }
  const r = await api.call(hrToken, 'POST', '/users', body)
  if (r.status !== 201) throw new Error(`addUser failed: ${r.status} ${JSON.stringify(r.body)}`)
  return { ...r.body, password: body.password }
}

export const loginAs = (api, email, password) => api.call(null, 'POST', '/login', { email, password })
