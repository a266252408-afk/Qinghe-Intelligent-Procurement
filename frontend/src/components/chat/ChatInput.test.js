import { beforeEach, describe, expect, it, vi } from 'vitest'
import { shallowMount } from '@vue/test-utils'

const mocks = vi.hoisted(() => ({
  store: {
    isStreaming: false,
    pendingRouteConfirm: null,
    currentSessionId: 1,
    sendMessage: vi.fn(),
  },
  uploadChatFile: vi.fn(),
}))

vi.mock('@/stores/chat', () => ({ useChatStore: () => mocks.store }))
vi.mock('@/api/chat', () => ({ uploadChatFile: mocks.uploadChatFile }))

import ChatInput from './ChatInput.vue'

beforeEach(() => {
  mocks.store.isStreaming = false
  mocks.store.pendingRouteConfirm = null
  mocks.store.currentSessionId = 1
  mocks.store.sendMessage.mockReset()
  mocks.uploadChatFile.mockReset()
})

function mountInput() {
  return shallowMount(ChatInput)
}

describe('ChatInput', () => {
  it('sends trimmed text', async () => {
    const wrapper = mountInput()
    wrapper.vm.inputText = '  你好  '
    await wrapper.vm.handleSend()
    expect(mocks.store.sendMessage).toHaveBeenCalledWith('你好', null)
    expect(wrapper.vm.inputText).toBe('')
  })

  it('does nothing for empty input', async () => {
    const wrapper = mountInput()
    await wrapper.vm.handleSend()
    expect(mocks.store.sendMessage).not.toHaveBeenCalled()
  })

  it('warns when no session is selected', async () => {
    mocks.store.currentSessionId = null
    const wrapper = mountInput()
    wrapper.vm.inputText = '你好'
    await wrapper.vm.handleSend()
    expect(mocks.store.sendMessage).not.toHaveBeenCalled()
  })

  it('uploads attachment before sending', async () => {
    mocks.uploadChatFile.mockResolvedValue({
      path: '1/list/a.xlsx',
      original_name: 'a.xlsx',
      upload_id: 7,
    })
    const wrapper = mountInput()
    wrapper.vm.inputText = '解析清单'
    wrapper.vm.attachedFile = { name: 'a.xlsx' }
    await wrapper.vm.handleSend()
    expect(mocks.uploadChatFile).toHaveBeenCalledWith({ name: 'a.xlsx' }, 'list')
    expect(mocks.store.sendMessage).toHaveBeenCalledWith('解析清单', {
      file_id: '1/list/a.xlsx',
      file_type: 'list',
      file_name: 'a.xlsx',
      upload_id: 7,
    })
  })

  it('manages slash command menu', () => {
    const wrapper = mountInput()
    wrapper.vm.inputText = '/比'
    wrapper.vm.checkSlashCommand()
    expect(wrapper.vm.showSlashMenu).toBe(true)
    expect(wrapper.vm.filteredCommands.map((item) => item.value)).toContain('/比价')

    wrapper.vm.insertCommand({ value: '/比价' })
    expect(wrapper.vm.inputText).toBe('/比价 ')
    expect(wrapper.vm.showSlashMenu).toBe(false)
  })

  it('accepts file selection without auto upload', () => {
    const wrapper = mountInput()
    expect(wrapper.vm.handleFileSelect({ name: 'a.xlsx' })).toBe(false)
    expect(wrapper.vm.attachedFile).toEqual({ name: 'a.xlsx' })
  })
})
