import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'

const mocks = vi.hoisted(() => ({
  api: {
    list: vi.fn(),
    get: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    saveItems: vi.fn(),
    submit: vi.fn(),
  },
}))

vi.mock('@/api/orders', () => ({ ordersApi: mocks.api }))

import { useOrderStore } from './order'

beforeEach(() => {
  setActivePinia(createPinia())
  Object.values(mocks.api).forEach((fn) => fn.mockReset())
})

describe('order store', () => {
  it('fetches order list and total', async () => {
    mocks.api.list.mockResolvedValue({ items: [{ order_id: 1 }], total: 1 })
    const store = useOrderStore()
    await store.fetchOrders({ status: 'draft' })
    expect(mocks.api.list).toHaveBeenCalledWith({ status: 'draft' })
    expect(store.orders).toEqual([{ order_id: 1 }])
    expect(store.total).toBe(1)
  })

  it('fetches and updates current order', async () => {
    mocks.api.get.mockResolvedValue({ order_id: 1, status: 'draft' })
    mocks.api.update.mockResolvedValue({ order_id: 1, status: 'draft', name: '新名字' })
    const store = useOrderStore()
    await store.fetchOrder(1)
    expect(store.currentOrder.name).toBeUndefined()
    await store.updateOrder(1, { name: '新名字' })
    expect(store.currentOrder.name).toBe('新名字')
  })

  it('creates order and prepends it', async () => {
    mocks.api.create.mockResolvedValue({ order_id: 2 })
    const store = useOrderStore()
    const data = await store.createOrder(1, '采购单', '备注')
    expect(mocks.api.create).toHaveBeenCalledWith(1, '采购单', '备注')
    expect(data).toEqual({ order_id: 2 })
    expect(store.orders[0]).toEqual({ order_id: 2 })
  })

  it('saves items and submits order', async () => {
    mocks.api.saveItems.mockResolvedValue({ ok: true })
    mocks.api.submit.mockResolvedValue({ status: 'pending_approval' })
    const store = useOrderStore()
    store.currentOrder = { order_id: 3, status: 'draft' }

    await store.saveItems(3, [{ species: '桂花' }])
    expect(mocks.api.saveItems).toHaveBeenCalledWith(3, [{ species: '桂花' }])

    const data = await store.submitOrder(3)
    expect(data.status).toBe('pending_approval')
    expect(store.currentOrder.status).toBe('pending_approval')
  })

  it('resets state', () => {
    const store = useOrderStore()
    store.orders = [{ order_id: 1 }]
    store.currentOrder = { order_id: 1 }
    store.total = 1
    store.reset()
    expect(store.orders).toEqual([])
    expect(store.currentOrder).toBe(null)
    expect(store.total).toBe(0)
  })
})
