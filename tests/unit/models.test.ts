import { describe, it, expect, vi, beforeEach } from 'vitest'
import { fetchModels, supportsModelFetching } from '../../src/services/models'

describe('supportsModelFetching', () => {
  it('claude / wenxin 不支持（无 /models 端点）', () => {
    expect(supportsModelFetching('claude')).toBe(false)
    expect(supportsModelFetching('wenxin')).toBe(false)
  })

  it('OpenAI 兼容厂商支持', () => {
    expect(supportsModelFetching('openai')).toBe(true)
    expect(supportsModelFetching('deepseek')).toBe(true)
    expect(supportsModelFetching('qwen')).toBe(true)
    expect(supportsModelFetching('glm')).toBe(true)
    expect(supportsModelFetching('kimi')).toBe(true)
    expect(supportsModelFetching('doubao')).toBe(true)
    expect(supportsModelFetching('custom')).toBe(true)
  })
})

describe('fetchModels', () => {
  beforeEach(() => {
    vi.restoreAllMocks()
  })

  /** 拦截 global.fetch，返回指定响应体 */
  const mockFetch = (body: unknown, ok = true, status = 200) =>
    vi.spyOn(global, 'fetch').mockResolvedValue({
      ok,
      status,
      json: async () => body,
    } as Response)

  it('claude / wenxin 返回空且不发起请求', async () => {
    const spy = mockFetch({ data: [{ id: 'x' }] })
    expect(await fetchModels('claude', 'sk-x')).toEqual([])
    expect(await fetchModels('wenxin', 'sk-x')).toEqual([])
    expect(spy).not.toHaveBeenCalled()
  })

  it('无 apiKey 返回空且不发起请求', async () => {
    const spy = mockFetch({ data: [] })
    expect(await fetchModels('openai', '')).toEqual([])
    expect(spy).not.toHaveBeenCalled()
  })

  it('解析 { data: [{ id }] } 结构', async () => {
    mockFetch({ data: [{ id: 'gpt-4o' }, { id: 'gpt-4o-mini' }] })
    expect(await fetchModels('openai', 'sk-x')).toEqual(['gpt-4o', 'gpt-4o-mini'])
  })

  it('解析 { models: [{ id }] } 结构', async () => {
    mockFetch({ models: [{ id: 'deepseek-chat' }, { id: 'deepseek-reasoner' }] })
    expect(await fetchModels('deepseek', 'sk-x')).toEqual(['deepseek-chat', 'deepseek-reasoner'])
  })

  it('解析顶层数组结构', async () => {
    mockFetch(['a', 'b', 'c'])
    expect(await fetchModels('kimi', 'sk-x')).toEqual(['a', 'b', 'c'])
  })

  it('过滤无 id / 非字符串 / 空字符串条目', async () => {
    mockFetch({ data: [{ id: 'ok' }, { name: 'no-id' }, 'str-item', null, { id: '' }] })
    expect(await fetchModels('glm', 'sk-x')).toEqual(['ok', 'str-item'])
  })

  it('HTTP 错误抛出含状态码', async () => {
    mockFetch({ error: 'unauthorized' }, false, 401)
    await expect(fetchModels('openai', 'bad-key')).rejects.toThrow('HTTP 401')
  })

  it('customApiUrl 尾斜杠不产生双斜杠', async () => {
    const spy = mockFetch({ data: [{ id: 'm' }] })
    await fetchModels('custom', 'sk-x', 'https://api.example.com/v1/')
    expect(spy.mock.calls[0][0]).toBe('https://api.example.com/v1/models')
  })

  it('customApiUrl 含 /chat/completions 正确推导', async () => {
    const spy = mockFetch({ data: [{ id: 'm' }] })
    await fetchModels('custom', 'sk-x', 'https://api.example.com/v1/chat/completions')
    expect(spy.mock.calls[0][0]).toBe('https://api.example.com/v1/models')
  })

  it('携带 Bearer 鉴权头', async () => {
    const spy = mockFetch({ data: [] })
    await fetchModels('openai', 'sk-secret')
    const init = spy.mock.calls[0][1] as RequestInit
    expect(init.headers).toEqual({ Authorization: 'Bearer sk-secret' })
  })
})
