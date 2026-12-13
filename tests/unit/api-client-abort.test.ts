import { afterEach, describe, expect, it, vi } from 'vitest'
import { callAIAPI } from '../../src/services/humanize/api-client'

/**
 * 模拟 fetch：挂起直到 signal 被中止，并以中止原因拒绝
 * 与浏览器行为一致——abort(reason) 会让 fetch 以该 reason 拒绝，而不是 DOMException
 */
function installHangingFetch() {
  const fetchMock = vi.fn(
    (_url: string, init: RequestInit) =>
      new Promise((_resolve, reject) => {
        init.signal?.addEventListener('abort', () =>
          reject(init.signal?.reason ?? new DOMException('aborted', 'AbortError')),
        )
      }),
  )
  vi.stubGlobal('fetch', fetchMock)
  return fetchMock
}

describe('callAIAPI 中止语义', () => {
  afterEach(() => {
    vi.useRealTimers()
    vi.unstubAllGlobals()
  })

  it('用户取消时以 AbortError 结束', async () => {
    installHangingFetch()
    const controller = new AbortController()

    const promise = callAIAPI(
      'openai', 'test-model', 'key', 'prompt', 5000, 2,
      undefined, undefined, undefined, controller.signal,
    )
    controller.abort()

    await expect(promise).rejects.toMatchObject({ name: 'AbortError' })
  })

  it('单次尝试超时后给出可读提示，且不重试', async () => {
    vi.useFakeTimers()
    const fetchMock = installHangingFetch()

    const settled = callAIAPI('openai', 'test-model', 'key', 'prompt', 1000, 2).then(
      () => 'resolved',
      (error: unknown) => error,
    )

    // 留足 3 次尝试 + 退避的时间：仍然只应调用 1 次
    await vi.advanceTimersByTimeAsync(8000)

    expect(await settled).toBeInstanceOf(Error)
    expect((await settled as Error).message).toContain('请求超时')
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })

  it('可重试的错误（429）会退避后重试', async () => {
    vi.useFakeTimers()
    const fetchMock = vi.fn(async () => new Response('rate limited', { status: 429 }))
    vi.stubGlobal('fetch', fetchMock)

    const settled = callAIAPI('openai', 'test-model', 'key', 'prompt', 1000, 2).then(
      () => 'resolved',
      (error: unknown) => error,
    )
    await vi.advanceTimersByTimeAsync(5000)

    expect(fetchMock).toHaveBeenCalledTimes(3)
    expect(((await settled) as Error).message).toContain('AI API error: 429')
  })
})
