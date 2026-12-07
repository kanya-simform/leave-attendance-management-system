import { randomBytes } from 'node:crypto'

export const publicUser = ({ password, ...rest }) => ({ ...rest, active: rest.active !== false })

export function createAuth(db) {
  const tokens = new Map()

  const login = (req, res) => {
    const { email, password } = req.body || {}
    const user = db.get('users').find((u) => u.email.toLowerCase() === String(email || '').toLowerCase()).value()
    if (!user || user.password !== password) return res.status(401).json({ error: 'Invalid email or password' })

    if (user.active === false) return res.status(403).json({ error: 'Your account is deactivated' })
    const token = randomBytes(24).toString('hex')
    tokens.set(token, user.id)
    res.json({ token, user: publicUser(user) })
  }

  const tokenOf = (req) => (req.headers.authorization || '').replace(/^Bearer /, '')

  const logout = (req, res) => {
    tokens.delete(tokenOf(req))
    res.status(204).end()
  }

  const revokeUser = (userId) => {
    for (const [token, id] of tokens) if (id === userId) tokens.delete(token)
  }

  const authenticate = (req, res, next) => {
    const id = tokens.get(tokenOf(req))
    const user = id && db.get('users').find({ id }).value()
    if (!user || user.active === false) return res.status(401).json({ error: 'Not signed in' })
    req.user = user
    next()
  }

  return { login, logout, authenticate, revokeUser }
}
