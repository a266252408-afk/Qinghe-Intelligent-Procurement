import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'

const mocks = vi.hoisted(() => {
  const api = {
    login: vi.fn(),
    register: vi.fn(),
    me: vi.fn(),
    createTeam: vi.fn(),
    joinTeam: vi.fn(),
    leaveTeam: vi.fn(),
    members: vi.fn(),
    invitations: vi.fn(),
    sendInvitation: vi.fn(),
    acceptInvitation: vi.fn(),
    rejectInvitation: vi.fn(),
  }
  return {
    api,
    session: { token: '', saved: [], removed: 0, claims: null },
  }
})

vi.mock('@/api/auth', () => ({ authApi: mocks.api }))
vi.mock('@/utils/session', () => ({
  getToken: () => mocks.session.token,
  setToken: (token) => mocks.session.saved.push(token),
  removeToken: () => {
    mocks.session.removed += 1
  },
  parseToken: () => mocks.session.claims,
}))

import { useAuthStore } from './auth'

beforeEach(() => {
  setActivePinia(createPinia())
  Object.values(mocks.api).forEach((fn) => fn.mockReset())
  mocks.session.token = ''
  mocks.session.saved = []
  mocks.session.removed = 0
  mocks.session.claims = null
})

describe('auth store', () => {
  it('logs in and saves token', async () => {
    mocks.api.login.mockResolvedValue({ access_token: 'token-1' })
    mocks.session.claims = { user_id: 1, team_id: 2 }
    const store = useAuthStore()
    await store.login('alice', 'secret')
    expect(mocks.api.login).toHaveBeenCalledWith('alice', 'secret')
    expect(store.token).toBe('token-1')
    expect(mocks.session.saved).toEqual(['token-1'])
  })

  it('registers purchaser without team', async () => {
    mocks.api.register.mockResolvedValue({ access_token: 'token-2' })
    const store = useAuthStore()
    await store.register('bob', 'secret', 'purchaser', '')
    expect(mocks.api.register).toHaveBeenCalledWith('bob', 'secret', 'purchaser', undefined)
    expect(mocks.session.saved).toEqual(['token-2'])
  })

  it('refreshes user info and logs out on identity mismatch', async () => {
    mocks.session.token = 'token-1'
    mocks.session.claims = { user_id: 1 }
    mocks.api.me.mockResolvedValue({ user_id: 2 })
    const store = useAuthStore()
    await expect(store.refresh()).rejects.toThrow('认证身份不一致')
    expect(mocks.session.removed).toBe(1)
  })

  it('loads user info when identity matches', async () => {
    mocks.session.token = 'token-1'
    mocks.session.claims = { user_id: 1 }
    mocks.api.me.mockResolvedValue({ user_id: 1, team_id: 2, team_name: '团队' })
    const store = useAuthStore()
    const info = await store.refresh()
    expect(info.team_name).toBe('团队')
    expect(store.teamName).toBe('团队')
  })

  it('accepts invitation and refreshes token/user info', async () => {
    mocks.session.token = 'token-1'
    mocks.session.claims = { user_id: 1, team_id: 2 }
    mocks.api.acceptInvitation.mockResolvedValue({ access_token: 'token-2' })
    mocks.api.me.mockResolvedValue({ user_id: 1, team_id: 2 })
    const store = useAuthStore()
    await store.acceptInvitation(3)
    expect(mocks.api.acceptInvitation).toHaveBeenCalledWith(3)
    expect(store.token).toBe('token-2')
    expect(store.invitations).toEqual([])
  })

  it('manages invitations', async () => {
    mocks.api.invitations.mockResolvedValue([{ invitation_id: 1 }, { invitation_id: 2 }])
    mocks.api.sendInvitation.mockResolvedValue({ invitation_id: 3 })
    mocks.api.rejectInvitation.mockResolvedValue({})
    const store = useAuthStore()

    await store.fetchInvitations({ silent: true })
    expect(mocks.api.invitations).toHaveBeenCalledWith({ silent: true })
    expect(store.invitations).toHaveLength(2)

    await store.sendInvitation('carol')
    expect(mocks.api.sendInvitation).toHaveBeenCalledWith('carol')

    store.invitations = [{ invitation_id: 1 }, { invitation_id: 2 }]
    await store.rejectInvitation(1)
    expect(store.invitations).toEqual([{ invitation_id: 2 }])
  })

  it('creates, joins and leaves team with new tokens', async () => {
    mocks.api.createTeam.mockResolvedValue({ access_token: 'team-token' })
    mocks.api.joinTeam.mockResolvedValue({ access_token: 'join-token' })
    mocks.api.leaveTeam.mockResolvedValue({ access_token: 'leave-token' })
    const store = useAuthStore()

    await store.createTeam('团队')
    await store.joinTeam('ABC123')
    await store.leaveTeam()

    expect(mocks.session.saved).toEqual(['team-token', 'join-token', 'leave-token'])
  })

  it('fetches team members and clears them on logout', async () => {
    mocks.session.token = 'token-1'
    mocks.api.members.mockResolvedValue([
      { user_id: 1, username: 'alice', role: 'owner' },
      { user_id: 2, username: 'bob', role: 'member' },
    ])
    const store = useAuthStore()

    await store.fetchTeamMembers()
    expect(mocks.api.members).toHaveBeenCalled()
    expect(store.teamMembers).toHaveLength(2)

    store.logout()
    expect(store.teamMembers).toEqual([])
  })

  it('logout clears token and user state', () => {
    mocks.session.token = 'token-1'
    const store = useAuthStore()
    store.userInfo = { user_id: 1 }
    store.invitations = [{ invitation_id: 1 }]
    store.teamMembers = [{ user_id: 1 }]
    store.logout()
    expect(store.token).toBe('')
    expect(store.userInfo).toBe(null)
    expect(store.invitations).toEqual([])
    expect(store.teamMembers).toEqual([])
    expect(mocks.session.removed).toBe(1)
  })
})
