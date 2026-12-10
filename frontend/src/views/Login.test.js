import { beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, shallowMount } from '@vue/test-utils'

const mocks = vi.hoisted(() => ({
  auth: {
    token: '',
    hasTeam: false,
    username: '',
    invitations: [],
    refresh: vi.fn(),
    fetchInvitations: vi.fn(),
    logout: vi.fn(),
    login: vi.fn(),
    register: vi.fn(),
    acceptInvitation: vi.fn(),
    rejectInvitation: vi.fn(),
  },
  push: vi.fn(),
  message: { info: vi.fn(), success: vi.fn(), warning: vi.fn() },
}))

vi.mock('@/stores/auth', () => ({ useAuthStore: () => mocks.auth }))
vi.mock('vue-router', () => ({ useRouter: () => ({ push: mocks.push }) }))
vi.mock('element-plus', () => ({ ElMessage: mocks.message }))

import Login from './Login.vue'

function resetAuth() {
  mocks.auth.token = ''
  mocks.auth.hasTeam = false
  mocks.auth.username = ''
  mocks.auth.invitations = []
  Object.values(mocks.auth).forEach((value) => {
    if (typeof value?.mockReset === 'function') value.mockReset()
  })
  mocks.push.mockReset()
  Object.values(mocks.message).forEach((fn) => fn.mockReset())
}

beforeEach(() => {
  resetAuth()
})

describe('Login waiting-for-invitation state', () => {
  it('shows the waiting panel instead of the auth forms after refresh', async () => {
    mocks.auth.token = 'cached-token'
    mocks.auth.username = 'yyjj'
    mocks.auth.refresh.mockResolvedValue({ user_id: 3, team_id: null })
    mocks.auth.fetchInvitations.mockResolvedValue([])

    const wrapper = shallowMount(Login)
    await flushPromises()

    expect(wrapper.text()).toContain('等待团队邀请')
    expect(wrapper.text()).toContain('yyjj')
    expect(wrapper.find('.auth-tabs').exists()).toBe(false)
    expect(wrapper.find('.auth-stage').exists()).toBe(false)
    expect(wrapper.find('.invite-footer').exists()).toBe(true)
    wrapper.unmount()
  })

  it('polls invitations and reports newly arrived invitations', async () => {
    vi.useFakeTimers()
    mocks.auth.token = 'cached-token'
    mocks.auth.refresh.mockResolvedValue({ user_id: 3, team_id: null })
    mocks.auth.fetchInvitations.mockResolvedValueOnce([]).mockImplementation(async () => {
      mocks.auth.invitations = [{ invitation_id: 1 }]
      return mocks.auth.invitations
    })

    const wrapper = shallowMount(Login)
    await flushPromises()
    expect(mocks.auth.fetchInvitations).toHaveBeenCalledTimes(1)

    await vi.advanceTimersByTimeAsync(10000)
    await flushPromises()

    expect(mocks.auth.fetchInvitations).toHaveBeenLastCalledWith({ silent: true })
    expect(mocks.message.success).toHaveBeenCalledWith('收到新的团队邀请')
    wrapper.unmount()
    vi.useRealTimers()
  })

  it('leaves the waiting state when switching account', async () => {
    mocks.auth.token = 'cached-token'
    mocks.auth.refresh.mockResolvedValue({ user_id: 3, team_id: null })
    mocks.auth.fetchInvitations.mockResolvedValue([])

    const wrapper = shallowMount(Login)
    await flushPromises()

    wrapper.vm.switchAccount()
    await flushPromises()

    expect(mocks.auth.logout).toHaveBeenCalled()
    expect(wrapper.find('.auth-tabs').exists()).toBe(true)
    expect(wrapper.text()).not.toContain('等待团队邀请')
    wrapper.unmount()
  })
})
