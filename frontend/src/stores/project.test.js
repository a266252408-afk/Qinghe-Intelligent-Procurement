import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'

const mocks = vi.hoisted(() => ({
  api: { list: vi.fn() },
}))

vi.mock('@/api/projects', () => ({ projectsApi: mocks.api }))

import { useProjectStore } from './project'

beforeEach(() => {
  setActivePinia(createPinia())
  mocks.api.list.mockReset()
})

describe('project store', () => {
  it('loads projects from an envelope response', async () => {
    mocks.api.list.mockResolvedValue({ items: [{ project_id: 1, name: '滨河二期' }] })
    const store = useProjectStore()
    await store.load()
    expect(store.projects).toEqual([{ project_id: 1, name: '滨河二期' }])
    expect(store.loaded).toBe(true)
    expect(store.loading).toBe(false)
  })

  it('accepts a bare array and caches the result', async () => {
    mocks.api.list.mockResolvedValue([{ project_id: 2, name: '口袋公园' }])
    const store = useProjectStore()
    await store.load()
    await store.load()
    expect(mocks.api.list).toHaveBeenCalledTimes(1)
    expect(store.projects).toHaveLength(1)
    await store.load(true)
    expect(mocks.api.list).toHaveBeenCalledTimes(2)
  })

  it('selects and resolves the current project', async () => {
    mocks.api.list.mockResolvedValue([{ project_id: 2, name: '口袋公园' }])
    const store = useProjectStore()
    await store.load()
    store.select(2)
    expect(store.selectedProject).toEqual({ project_id: 2, name: '口袋公园' })
    store.select(null)
    expect(store.selectedProject).toBe(null)
  })

  it('upserts and removes projects', () => {
    const store = useProjectStore()
    store.projects = [{ project_id: 1, name: '旧项目' }]
    store.upsert({ project_id: 1, name: '新项目' })
    store.upsert({ project_id: 2, name: '第二个' })
    expect(store.projects).toEqual([
      { project_id: 2, name: '第二个' },
      { project_id: 1, name: '新项目' },
    ])
    store.select(2)
    store.remove(2)
    expect(store.selectedProjectId).toBe(null)
    expect(store.projects).toHaveLength(1)
  })

  it('resets state', () => {
    const store = useProjectStore()
    store.projects = [{ project_id: 1 }]
    store.selectedProjectId = 1
    store.loaded = true
    store.reset()
    expect(store.projects).toEqual([])
    expect(store.selectedProjectId).toBe(null)
    expect(store.loaded).toBe(false)
  })
})
