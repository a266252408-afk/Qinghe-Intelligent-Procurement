import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('@/utils/session', () => ({ getToken: () => 'token' }))

import { streamChat, uploadChatFile } from './chat'

function sseResponse(chunks) {
  const encoder = new TextEncoder()
  const stream = new ReadableStream({
    start(controller) {
      chunks.forEach((chunk) => controller.enqueue(encoder.encode(chunk)))
      controller.close()
    },
  })
  return { ok: true, body: stream }
}

beforeEach(() => {
  vi.stubGlobal('fetch', vi.fn())
  vi.stubGlobal('sessionStorage', {
    getItem: () => 'token',
    setItem: () => {},
    removeItem: () => {},
  })
})

afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

describe('streamChat', () => {
  it('parses SSE frames and stops on done', async () => {
    fetch.mockResolvedValue(sseResponse(['data: {"delta":"你好"}\n\n', 'data: {"done":true}\n\n']))
    const onChunk = vi.fn()
    const onError = vi.fn()
    await streamChat({ message: 'hi' }, onChunk, onError)
    expect(onChunk).toHaveBeenCalledWith({ delta: '你好' })
    expect(onChunk).toHaveBeenLastCalledWith({ done: true })
    expect(onError).not.toHaveBeenCalled()
  })

  it('reports HTTP errors', async () => {
    fetch.mockResolvedValue({ ok: false, status: 500 })
    const onError = vi.fn()
    await streamChat({}, vi.fn(), onError)
    expect(onError).toHaveBeenCalled()
  })

  it('reports network errors', async () => {
    fetch.mockRejectedValue(new Error('offline'))
    const onError = vi.fn()
    await streamChat({}, vi.fn(), onError)
    expect(onError).toHaveBeenCalledWith(new Error('offline'))
  })

  it('reports unexpected end without done frame', async () => {
    fetch.mockResolvedValue(sseResponse(['data: {"delta":"x"}\n\n']))
    const onError = vi.fn()
    await streamChat({}, vi.fn(), onError)
    expect(onError).toHaveBeenCalledWith(new Error('对话连接意外结束'))
  })

  it('ignores malformed frames', async () => {
    fetch.mockResolvedValue(sseResponse(['data: not-json\n\n', 'data: {"done":true}\n\n']))
    const onChunk = vi.fn()
    const onError = vi.fn()
    await streamChat({}, onChunk, onError)
    expect(onChunk).toHaveBeenCalledWith({ done: true })
    expect(onError).not.toHaveBeenCalled()
  })
})

describe('uploadChatFile', () => {
  it('returns data on success', async () => {
    fetch.mockResolvedValue({
      ok: true,
      json: async () => ({ code: 0, data: { file_id: 'f1' } }),
    })
    await expect(uploadChatFile(new File(['x'], 'a.txt'), 'list')).resolves.toEqual({
      file_id: 'f1',
    })
  })

  it('throws server message on failure', async () => {
    fetch.mockResolvedValue({
      ok: false,
      json: async () => ({ code: 415, msg: '格式不支持' }),
    })
    await expect(uploadChatFile(new File(['x'], 'a.exe'), 'list')).rejects.toThrow('格式不支持')
  })
})
