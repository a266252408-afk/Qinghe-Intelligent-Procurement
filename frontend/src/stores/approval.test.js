import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'

const mocks = vi.hoisted(() => ({
  api: {
    list: vi.fn(),
    approve: vi.fn(),
    reject: vi.fn(),
  },
}))

vi.mock('@/api/approvals', () => ({ approvalsApi: mocks.api }))

import { useApprovalStore } from './approval'

beforeEach(() => {
  setActivePinia(createPinia())
  Object.values(mocks.api).forEach((fn) => fn.mockReset())
})

describe('approval store', () => {
  it('fetches pending approvals', async () => {
    mocks.api.list.mockResolvedValue({ items: [{ order_id: 1 }], total: 1 })
    const store = useApprovalStore()
    await store.fetchPending()
    expect(store.pendingList).toEqual([{ order_id: 1 }])
    expect(store.total).toBe(1)
  })

  it('handles list responses without envelope', async () => {
    mocks.api.list.mockResolvedValue([{ order_id: 1 }, { order_id: 2 }])
    const store = useApprovalStore()
    await store.fetchPending()
    expect(store.pendingList).toHaveLength(2)
    expect(store.total).toBe(2)
  })

  it('removes approved and rejected orders', async () => {
    mocks.api.approve.mockResolvedValue({ ok: true })
    mocks.api.reject.mockResolvedValue({ ok: true })
    const store = useApprovalStore()
    store.pendingList = [{ order_id: 1 }, { order_id: 2 }]

    await store.approve(1)
    expect(store.pendingList).toEqual([{ order_id: 2 }])

    await store.reject(2, '价格偏高')
    expect(mocks.api.reject).toHaveBeenCalledWith(2, '价格偏高')
    expect(store.pendingList).toEqual([])
  })

  it('clears pending state', () => {
    const store = useApprovalStore()
    store.pendingList = [{ order_id: 1 }]
    store.total = 1
    store.clearPending()
    expect(store.pendingList).toEqual([])
    expect(store.total).toBe(0)
  })
})
