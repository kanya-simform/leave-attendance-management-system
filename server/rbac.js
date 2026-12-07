export const ROLES = ['employee', 'manager', 'hr']

export function visibleUserIds(user, db) {
  if (user.role === 'hr') return null
  const ids = [user.id]
  if (user.role === 'manager') {
    db.get('users').filter({ managerId: user.id }).value().forEach((u) => ids.push(u.id))
  }
  return ids
}

export const inScope = (scope, userId) => scope === null || scope.includes(userId)

export const canAddUsers = (user) => user.role === 'hr'

export const canManageUsers = (user) => user.role === 'hr'

export const isActive = (user) => user.active !== false

export function canDecideLeave(user, request, db) {
  if (request.userId === user.id) return false
  if (user.role === 'hr') return true
  if (user.role !== 'manager') return false
  const requester = db.get('users').find({ id: request.userId }).value()
  return requester?.managerId === user.id
}
