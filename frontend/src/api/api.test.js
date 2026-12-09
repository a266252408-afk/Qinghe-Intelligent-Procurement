import { beforeEach, describe, expect, it, vi } from 'vitest'

const { http } = vi.hoisted(() => ({
  http: {
    get: vi.fn(),
    post: vi.fn(),
    put: vi.fn(),
    patch: vi.fn(),
    delete: vi.fn(),
  },
}))

vi.mock('./index', () => ({ default: http }))
vi.mock('@/utils/session', () => ({ getToken: () => 'token' }))

import { approvalsApi } from './approvals'
import { authApi } from './auth'
import { knowledgeApi } from './knowledge'
import { ordersApi } from './orders'
import { projectsApi } from './projects'
import { quotesApi } from './quotes'
import { receiptsApi } from './receipts'

beforeEach(() => {
  Object.values(http).forEach((fn) => fn.mockReset())
})

describe('auth api', () => {
  it('calls auth endpoints with expected payloads', () => {
    authApi.login('alice', 'secret')
    expect(http.post).toHaveBeenLastCalledWith('/auth/login', {
      username: 'alice',
      password: 'secret',
    })

    authApi.register('alice', 'secret', 'admin', '团队')
    expect(http.post).toHaveBeenLastCalledWith('/auth/register', {
      username: 'alice',
      password: 'secret',
      account_type: 'admin',
      team_name: '团队',
    })

    authApi.me()
    expect(http.get).toHaveBeenLastCalledWith('/auth/me')

    authApi.createTeam('团队')
    expect(http.post).toHaveBeenLastCalledWith('/auth/team', { name: '团队' })

    authApi.joinTeam('ABC123')
    expect(http.post).toHaveBeenLastCalledWith('/auth/team/join', { invite_code: 'ABC123' })

    authApi.leaveTeam()
    expect(http.post).toHaveBeenLastCalledWith('/auth/team/leave')

    authApi.invitations()
    expect(http.get).toHaveBeenLastCalledWith('/auth/team/invitations')

    authApi.sendInvitation('bob')
    expect(http.post).toHaveBeenLastCalledWith('/auth/team/invitations', { username: 'bob' })

    authApi.acceptInvitation(3)
    expect(http.post).toHaveBeenLastCalledWith('/auth/team/invitations/3/accept')

    authApi.rejectInvitation(4)
    expect(http.post).toHaveBeenLastCalledWith('/auth/team/invitations/4/reject')
  })
})

describe('business apis', () => {
  it('covers approvals, projects, orders, quotes and receipts', () => {
    approvalsApi.list()
    expect(http.get).toHaveBeenLastCalledWith('/approvals')
    approvalsApi.approve(1)
    expect(http.post).toHaveBeenLastCalledWith('/approvals/1/approve')
    approvalsApi.reject(1, '理由')
    expect(http.post).toHaveBeenLastCalledWith('/approvals/1/reject', { reason: '理由' })
    approvalsApi.history(1)
    expect(http.get).toHaveBeenLastCalledWith('/approvals/1/history')

    projectsApi.list()
    expect(http.get).toHaveBeenLastCalledWith('/projects')
    projectsApi.create('项目', '备注')
    expect(http.post).toHaveBeenLastCalledWith('/projects', { name: '项目', remark: '备注' })
    projectsApi.get(2)
    expect(http.get).toHaveBeenLastCalledWith('/projects/2')
    projectsApi.update(2, { name: '新名字' })
    expect(http.patch).toHaveBeenLastCalledWith('/projects/2', { name: '新名字' })
    projectsApi.remove(2)
    expect(http.delete).toHaveBeenLastCalledWith('/projects/2')

    ordersApi.list({ status: 'draft' })
    expect(http.get).toHaveBeenLastCalledWith('/orders', { params: { status: 'draft' } })
    ordersApi.create(1, '采购单', '备注')
    expect(http.post).toHaveBeenLastCalledWith('/orders', {
      project_id: 1,
      name: '采购单',
      remark: '备注',
    })
    ordersApi.update(5, { name: '新名字' })
    expect(http.put).toHaveBeenLastCalledWith('/orders/5', { name: '新名字' })
    ordersApi.get(5)
    expect(http.get).toHaveBeenLastCalledWith('/orders/5')
    ordersApi.supplierOptions(5)
    expect(http.get).toHaveBeenLastCalledWith('/orders/5/supplier-options')
    ordersApi.supplierOrders({ page: 1 })
    expect(http.get).toHaveBeenLastCalledWith('/orders/supplier-orders', { params: { page: 1 } })
    ordersApi.removeSupplierOrder(9)
    expect(http.delete).toHaveBeenLastCalledWith('/orders/supplier-orders/9')
    ordersApi.supplierOrderDownload(9, 'csv', 2)
    expect(http.get).toHaveBeenLastCalledWith('/orders/supplier-orders/9/download', {
      params: { file_format: 'csv', item_id: 2 },
      responseType: 'blob',
    })
    ordersApi.remove(5)
    expect(http.delete).toHaveBeenLastCalledWith('/orders/5')
    ordersApi.saveItems(5, [{ species: '桂花' }])
    expect(http.put).toHaveBeenLastCalledWith('/orders/5/items', [{ species: '桂花' }])
    ordersApi.submit(5)
    expect(http.post).toHaveBeenLastCalledWith('/orders/5/submit')
    ordersApi.receive(5)
    expect(http.post).toHaveBeenLastCalledWith('/orders/5/receive')
    ordersApi.inquiryTemplates()
    expect(http.get).toHaveBeenLastCalledWith('/orders/inquiry/templates')
    ordersApi.generateInquiry(5, 'default')
    expect(http.post).toHaveBeenLastCalledWith('/orders/5/inquiry', {
      order_id: 5,
      template_id: 'default',
    })
    ordersApi.downloadInquiry(5)
    expect(http.get).toHaveBeenLastCalledWith('/orders/5/inquiry/download', {
      responseType: 'blob',
    })
    ordersApi.compare(5, [])
    expect(http.post).toHaveBeenLastCalledWith('/orders/5/compare', { order_id: 5, quotes: [] })

    quotesApi.parse(5, new File(['x'], 'quote.xlsx'))
    expect(http.post).toHaveBeenLastCalledWith('/quotes/parse', expect.any(FormData), {
      headers: { 'Content-Type': 'multipart/form-data' },
    })
    quotesApi.create({ order_id: 5 })
    expect(http.post).toHaveBeenLastCalledWith('/quotes', { order_id: 5 })
    quotesApi.list({ order_id: 5 })
    expect(http.get).toHaveBeenLastCalledWith('/quotes', { params: { order_id: 5 } })
    quotesApi.remove(6)
    expect(http.delete).toHaveBeenLastCalledWith('/quotes/6')

    receiptsApi.list()
    expect(http.get).toHaveBeenLastCalledWith('/receipts')
    receiptsApi.get(7)
    expect(http.get).toHaveBeenLastCalledWith('/receipts/7')
    receiptsApi.remove(7)
    expect(http.delete).toHaveBeenLastCalledWith('/receipts/7')
    receiptsApi.update(7, { received_at: '2026-01-01' })
    expect(http.patch).toHaveBeenLastCalledWith('/receipts/7', { received_at: '2026-01-01' })
    receiptsApi.confirm(7)
    expect(http.post).toHaveBeenLastCalledWith('/receipts/7/confirm')
  })

  it('covers knowledge apis except upload', () => {
    knowledgeApi.search('桂花')
    expect(http.get).toHaveBeenLastCalledWith('/knowledge/search', { params: { q: '桂花' } })
    knowledgeApi.history({ page: 1 })
    expect(http.get).toHaveBeenLastCalledWith('/knowledge/history', { params: { page: 1 } })
    knowledgeApi.listIndustryDocs()
    expect(http.get).toHaveBeenLastCalledWith('/knowledge/industry/documents')
    knowledgeApi.extract('文本')
    expect(http.post).toHaveBeenLastCalledWith('/knowledge/extract', null, {
      params: { text: '文本' },
    })
    knowledgeApi.save({ text: '文本' })
    expect(http.post).toHaveBeenLastCalledWith('/knowledge/save', { text: '文本' })
    knowledgeApi.createSession(1, '新对话')
    expect(http.post).toHaveBeenLastCalledWith('/knowledge/sessions', {
      project_id: 1,
      title: '新对话',
    })
    knowledgeApi.getMessages(2)
    expect(http.get).toHaveBeenLastCalledWith('/knowledge/sessions/2/messages')
    knowledgeApi.listSessions(1)
    expect(http.get).toHaveBeenLastCalledWith('/knowledge/sessions', {
      params: { project_id: 1 },
    })
    knowledgeApi.deleteSession(2)
    expect(http.delete).toHaveBeenLastCalledWith('/knowledge/sessions/2')
  })
})

describe('knowledge upload', () => {
  function stubXhr({ status = 200, body = { code: 0, data: { ok: true } } } = {}) {
    class FakeXhr {
      constructor() {
        this.upload = {}
        this.headers = {}
      }
      open(method, url) {
        this.method = method
        this.url = url
      }
      setRequestHeader(key, value) {
        this.headers[key] = value
      }
      send() {
        this.status = status
        this.responseText = JSON.stringify(body)
        this.upload.onprogress?.({ loaded: 5, total: 10 })
        this.upload.onload?.()
        this.onload?.()
      }
    }
    vi.stubGlobal('XMLHttpRequest', FakeXhr)
  }

  it('resolves parsed data on success', async () => {
    stubXhr()
    const progress = vi.fn()
    const result = await knowledgeApi.uploadIndustry(new FormData(), progress)
    expect(result).toEqual({ ok: true })
    expect(progress).toHaveBeenCalled()
  })

  it('rejects with server message on failure', async () => {
    stubXhr({ status: 500, body: { code: 500, msg: '上传失败' } })
    await expect(knowledgeApi.uploadIndustry(new FormData())).rejects.toThrow('上传失败')
  })

  it('rejects malformed responses', async () => {
    stubXhr({ status: 200, body: null })
    await expect(knowledgeApi.uploadIndustry(new FormData())).rejects.toThrow('上传失败')
  })
})
