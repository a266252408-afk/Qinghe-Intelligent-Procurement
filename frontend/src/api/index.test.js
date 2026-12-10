import { beforeEach, describe, expect, it, vi } from 'vitest'

const mocks = vi.hoisted(() => {
  const session = { token: 'token', removed: 0 }
  const handlers = {}
  const instance = {
    interceptors: {
      request: {
        use: (fn) => {
          handlers.request = fn
        },
      },
      response: {
        use: (ok, error) => {
          handlers.ok = ok
          handlers.error = error
        },
      },
    },
  }
  return {
    session,
    handlers,
    instance,
    create: vi.fn(() => instance),
    errorMessage: vi.fn(),
  }
})

vi.mock('axios', () => ({ default: { create: mocks.create } }))
vi.mock('element-plus', () => ({ ElMessage: { error: mocks.errorMessage } }))
vi.mock('@/utils/session', () => ({
  getToken: () => mocks.session.token,
  removeToken: () => {
    mocks.session.removed += 1
  },
}))

import http from './index'

beforeEach(() => {
  mocks.session.token = 'token'
  mocks.session.removed = 0
  mocks.errorMessage.mockReset()
  vi.stubGlobal('window', { location: { href: '' } })
})

describe('http client', () => {
  it('creates axios instance with api base url', () => {
    expect(mocks.create).toHaveBeenCalledWith({ baseURL: '/api', timeout: 30000 })
    expect(http).toBe(mocks.instance)
  })

  it('injects bearer token into requests', () => {
    const config = { headers: {} }
    const result = mocks.handlers.request(config)
    expect(result.headers.Authorization).toBe('Bearer token')

    mocks.session.token = ''
    const anonymous = { headers: {} }
    mocks.handlers.request(anonymous)
    expect(anonymous.headers.Authorization).toBeUndefined()
  })

  it('unwraps successful responses', () => {
    expect(mocks.handlers.ok({ config: {}, data: { code: 0, data: { value: 1 } } })).toEqual({
      value: 1,
    })
    expect(mocks.handlers.ok({ config: { responseType: 'blob' }, data: 'blob-data' })).toBe(
      'blob-data',
    )
  })

  it('rejects business errors and shows message', async () => {
    await expect(
      mocks.handlers.ok({ config: {}, data: { code: 500, msg: '业务失败' } }),
    ).rejects.toThrow('业务失败')
    expect(mocks.errorMessage).toHaveBeenCalledWith('业务失败')
  })

  it('clears token and redirects on 401', async () => {
    await expect(mocks.handlers.error({ response: { status: 401 } })).rejects.toBeDefined()
    expect(mocks.session.removed).toBe(1)
    expect(window.location.href).toBe('/login')
  })

  it('shows server message on other errors', async () => {
    await expect(
      mocks.handlers.error({ response: { status: 500, data: { msg: '服务器错误' } } }),
    ).rejects.toBeDefined()
    expect(mocks.errorMessage).toHaveBeenCalledWith('服务器错误')
  })

  it('suppresses messages for silent requests', async () => {
    await expect(
      mocks.handlers.ok({ config: { silent: true }, data: { code: 500, msg: '业务失败' } }),
    ).rejects.toThrow('业务失败')
    await expect(
      mocks.handlers.error({
        config: { silent: true },
        response: { status: 500, data: { msg: '服务器错误' } },
      }),
    ).rejects.toBeDefined()
    expect(mocks.errorMessage).not.toHaveBeenCalled()
  })
})
