import type { AIProvider } from '../shared/types'
import { getApiUrl } from './humanize/api-client'

/**
 * 不支持 /models 端点的厂商（自有 API 格式，无 OpenAI 兼容的模型列表接口）
 * UI 对这些厂商隐藏「拉取模型」按钮，回退到静态清单 + 手填
 */
const MODELS_UNSUPPORTED: ReadonlySet<string> = new Set(['claude', 'wenxin'])

/**
 * 从 chat completions URL 推导 models 列表 URL
 * 规则：去掉末尾的 /chat/completions 或 /messages，再清理残余尾斜杠，拼接 /models
 * 同时适用于直连与 nginx 代理两种模式（代理路径同样以 /chat/completions 结尾）
 */
function deriveModelsUrl(provider: AIProvider, customApiUrl?: string): string | null {
  if (MODELS_UNSUPPORTED.has(provider)) return null
  const chatUrl = getApiUrl(provider, customApiUrl)
  if (!chatUrl) return null
  const base = chatUrl.replace(/\/(?:chat\/completions|messages)$/, '').replace(/\/+$/, '')
  return `${base}/models`
}

/**
 * 调用厂商 /models 端点拉取该 API Key 实际可用的模型列表
 * 仅对 OpenAI 兼容厂商生效；claude/wenxin 返回空（UI 回退到静态清单）
 *
 * @throws 网络/HTTP/超时错误时抛出，调用方负责捕获并提示
 */
export async function fetchModels(
  provider: AIProvider,
  apiKey: string,
  customApiUrl?: string
): Promise<string[]> {
  const url = deriveModelsUrl(provider, customApiUrl)
  if (!url || !apiKey.trim()) return []

  const controller = new AbortController()
  const timeoutId = setTimeout(() => controller.abort(), 10000)

  try {
    const res = await fetch(url, {
      headers: { Authorization: `Bearer ${apiKey}` },
      signal: controller.signal,
    })
    if (!res.ok) {
      throw new Error(`获取模型失败（HTTP ${res.status}）`)
    }
    const data = await res.json()

    // 兼容几种常见结构：{ data: [...] } / { models: [...] } / 顶层数组
    const raw: unknown[] = Array.isArray((data as { data?: unknown })?.data)
      ? (data as { data: unknown[] }).data
      : Array.isArray((data as { models?: unknown })?.models)
        ? (data as { models: unknown[] }).models
        : Array.isArray(data)
          ? (data as unknown[])
          : []

    return raw
      .map((m) => (typeof m === 'string' ? m : (m as { id?: string })?.id))
      .filter((x): x is string => typeof x === 'string' && x.length > 0)
  } catch (e) {
    // 超时（abort）转友好提示，其余错误透传
    if (e instanceof Error && e.name === 'AbortError') {
      throw new Error('获取模型超时，请检查网络或稍后重试')
    }
    throw e
  } finally {
    clearTimeout(timeoutId)
  }
}

/**
 * 判断指定厂商是否支持运行时拉取模型列表（用于 UI 决定是否显示「拉取」按钮）
 */
export function supportsModelFetching(provider: AIProvider): boolean {
  return !MODELS_UNSUPPORTED.has(provider)
}
