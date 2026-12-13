import { AIProvider } from '../../shared/types'
import { AI_PROVIDERS } from '../../shared/constants'

export const DEFAULT_TIMEOUT = 120000
export const MAX_RETRIES = 2

/**
 * 模型超时倍率：慢模型需要更长超时
 * 基础超时 × 倍率 = 实际单次调用超时上限
 */
const MODEL_TIMEOUT_MULTIPLIERS: Record<string, number> = {
  openai: 1.0,
  claude: 1.2,
  qwen: 1.0,
  glm: 1.0,
  wenxin: 1.3,
  kimi: 1.0,
  deepseek: 1.0,
  doubao: 1.3,
  custom: 1.0,
}

// 默认模型直接取自 AI_PROVIDERS（单一真源，避免双份维护）
export const DEFAULT_MODELS: Record<string, string> = Object.fromEntries(
  Object.entries(AI_PROVIDERS).map(([key, value]) => [key, value.model])
)

// 代理路径必须与厂商真实上游路径对齐（/api/<provider>/<上游路径>），
// nginx 按 location 前缀剥离后原样透传，见 nginx.conf
const PROXY_PATHS: Record<string, string> = {
  openai: '/openai/v1/chat/completions',
  claude: '/anthropic/v1/messages',
  qwen: '/qwen/compatible-mode/v1/chat/completions',
  glm: '/glm/api/paas/v4/chat/completions',
  wenxin: '/wenxin/v2/chat/completions',
  kimi: '/kimi/v1/chat/completions',
  deepseek: '/deepseek/v1/chat/completions',
  doubao: '/doubao/api/v3/chat/completions',
  custom: '/custom/v1/chat/completions',
}

/**
 * 获取 AI API 的完整 URL
 * 优先使用代理路径（VITE_API_PROXY_URL），否则直连远程 API
 */
export function getApiUrl(provider: string, customApiUrl?: string): string {
  // custom 始终直连用户指定的 BaseUrl（不走代理，不读内置配置）
  if (provider === 'custom') {
    return customApiUrl?.trim() || import.meta.env.VITE_CUSTOM_API_URL || ''
  }
  const proxyBase = import.meta.env.VITE_API_PROXY_URL
  if (proxyBase) {
    const path = PROXY_PATHS[provider] || PROXY_PATHS.custom
    return `${proxyBase}${path}`
  }
  const config = AI_PROVIDERS[provider as keyof typeof AI_PROVIDERS]
  if (config?.apiUrl) {
    return config.apiUrl
  }
  return ''
}

/**
 * 构建 OpenAI 兼容格式的请求体
 */
function buildOpenAIRequestBody(model: string, prompt: string, maxTokens: number = 8000, temperature: number = 0.8): unknown {
  return {
    model,
    messages: [
      {
        role: 'system',
        content: 'You are a senior editor specialized in removing AI writing patterns. Respond with plain text only, no explanations, no markdown formatting. IMPORTANT: Never delete or omit any content. Only rephrase — the output must be at least 90% as long as the input.',
      },
      {
        role: 'user',
        content: prompt,
      },
    ],
    max_tokens: maxTokens,
    temperature,
  }
}

const CLAUDE_SYSTEM_PROMPT = 'You are a senior editor specialized in removing AI writing patterns. Respond with plain text only, no explanations, no markdown formatting. IMPORTANT: Never delete or omit any content. Only rephrase — the output must be at least 90% as long as the input.'

/**
 * 构建 Claude 格式的请求体
 */
function buildClaudeRequestBody(model: string, prompt: string, maxTokens: number = 8000, temperature: number = 0.8): unknown {
  return {
    model,
    system: CLAUDE_SYSTEM_PROMPT,
    max_tokens: maxTokens,
    temperature,
    messages: [
      {
        role: 'user',
        content: prompt,
      },
    ],
  }
}

/**
 * 判断错误是否可重试（429、5xx、网络错误）
 * 超时不在此列：见 callAIAPI 的超时分支说明
 */
function isRetryableError(error: unknown): boolean {
  if (error instanceof Error) {
    if (error.message.includes('AI API error: 429')) return true
    if (error.message.includes('AI API error: 5')) return true
    if (error.message.includes('Failed to fetch')) return true
    if (error.message.includes('NetworkError')) return true
  }
  return false
}

/**
 * 是否为用户取消导致的中止（callAIAPI 对外统一的取消错误形态）
 * 管线里的 catch 分支必须原样抛出这类错误，否则取消会被吞掉或误报成失败
 */
export function isAbortError(error: unknown): boolean {
  return error instanceof DOMException && error.name === 'AbortError'
}

/**
 * 清理 AI 输出中的 markdown 格式、引号、编号等多余内容
 */
export function cleanAIOutput(rawContent: string): string {
  let text = rawContent.trim()

  const codeBlockMatch = text.match(/^```(?:\w+)?\n?([\s\S]*?)```$/)
  if (codeBlockMatch) {
    text = codeBlockMatch[1].trim()
  }

  text = text.replace(/^(改写后的文本[：:]\s*|改写后[：:]\s*|输出[：:]\s*)/i, '')
  text = text.replace(/^\s+|\s+$/g, '')

  return text
}

export interface AIResponse {
  text: string
  tokensUsed: number
}

/**
 * 调用 AI API（支持重试 + 指数退避 + 全局截止时间感知）
 *
 * @param globalDeadline 全局截止时间戳(ms)，重试循环会遵守此上限
 * @param externalSignal 外部 AbortSignal（如用户取消），与内部超时信号合并
 */
export async function callAIAPI(
  provider: AIProvider,
  model: string,
  apiKey: string,
  prompt: string,
  timeout: number = DEFAULT_TIMEOUT,
  maxRetries: number = MAX_RETRIES,
  maxTokens?: number,
  temperature?: number,
  globalDeadline?: number,
  externalSignal?: AbortSignal,
  customApiUrl?: string
): Promise<AIResponse> {
  const apiUrl = getApiUrl(provider, customApiUrl)
  const isClaude = provider === 'claude'

  // 模型差异化超时：慢模型获得更充裕的时间
  const modelMultiplier = MODEL_TIMEOUT_MULTIPLIERS[provider] || 1.0
  let effectiveTimeout = Math.ceil(timeout * modelMultiplier)

  // 如果有全局截止时间，clamp 单次超时不超过剩余时间
  if (globalDeadline) {
    const remaining = globalDeadline - Date.now()
    if (remaining <= 5000) {
      throw new Error('处理超时，请尝试更短的文本')
    }
    // 为最终兜底保留 5s，单次调用最多用 80% 剩余时间
    effectiveTimeout = Math.min(effectiveTimeout, Math.max(remaining - 5000, 5000))
  }

  const effectiveMaxTokens = maxTokens || Math.max(8000, Math.ceil(prompt.length * 1.5))
  const effectiveTemp = temperature ?? 0.8

  const requestBody = isClaude
    ? buildClaudeRequestBody(model, prompt, effectiveMaxTokens, effectiveTemp)
    : buildOpenAIRequestBody(model, prompt, effectiveMaxTokens, effectiveTemp)

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  }

  if (isClaude) {
    headers['x-api-key'] = apiKey
    headers['anthropic-version'] = '2024-10-22'
    // 浏览器直连 Anthropic 必需的 CORS 许可头；经同源 nginx 代理时无副作用
    headers['anthropic-dangerous-direct-browser-access'] = 'true'
  } else {
    headers['Authorization'] = `Bearer ${apiKey}`
  }

  let lastError: Error | null = null

  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    // 检查外部取消
    if (externalSignal?.aborted) {
      throw new DOMException('请求已取消', 'AbortError')
    }

    // 检查全局截止时间
    if (globalDeadline) {
      const remaining = globalDeadline - Date.now()
      if (remaining <= 5000) {
        throw lastError || new Error('处理超时，请尝试更短的文本')
      }
    }

    if (attempt > 0) {
      // 指数退避，但不超过全局截止时间
      let backoff = Math.min(1000 * Math.pow(2, attempt - 1), 8000)
      if (globalDeadline) {
        const remaining = globalDeadline - Date.now()
        backoff = Math.min(backoff, Math.max(remaining - 10000, 500))
      }
      await new Promise((r) => setTimeout(r, backoff))
    }

    // 重新计算本次调用的超时（考虑全局剩余时间）
    let attemptTimeout = effectiveTimeout
    if (globalDeadline) {
      const remaining = globalDeadline - Date.now()
      attemptTimeout = Math.min(attemptTimeout, Math.max(remaining - 3000, 5000))
    }

    const controller = new AbortController()
    const timeoutId = setTimeout(() => controller.abort(new Error('Request timeout')), attemptTimeout)

    // 如果有外部信号，也监听取消
    const onExternalAbort = () => controller.abort(new Error('请求已取消'))
    externalSignal?.addEventListener('abort', onExternalAbort, { once: true })

    try {
      const response = await fetch(apiUrl, {
        method: 'POST',
        headers,
        body: JSON.stringify(requestBody),
        signal: controller.signal,
      })

      clearTimeout(timeoutId)
      externalSignal?.removeEventListener('abort', onExternalAbort)

      if (!response.ok) {
        const errorText = await response.text()
        const apiError = new Error(`AI API error: ${response.status} ${response.statusText} - ${errorText}`)
        if (isRetryableError(apiError) && attempt < maxRetries) {
          lastError = apiError
          continue
        }
        throw apiError
      }

      const data = await response.json()

      let rawContent: string
      let tokensUsed: number

      if (isClaude) {
        rawContent = data.content?.[0]?.text || ''
        tokensUsed = (data.usage?.input_tokens || 0) + (data.usage?.output_tokens || 0)
      } else {
        rawContent = data.choices?.[0]?.message?.content || ''
        tokensUsed = data.usage?.total_tokens || Math.ceil(rawContent.length / 4)
      }

      const cleanedText = cleanAIOutput(rawContent)

      return { text: cleanedText, tokensUsed }
    } catch (error) {
      clearTimeout(timeoutId)
      externalSignal?.removeEventListener('abort', onExternalAbort)

      // abort(reason) 会让 fetch 以该 reason 拒绝（不是 DOMException），所以按信号来源判断中止类型
      if (externalSignal?.aborted) {
        // 用户取消：不重试，以统一的 AbortError 形态结束
        throw new DOMException('请求已取消', 'AbortError')
      }
      if (controller.signal.aborted) {
        // 本次尝试超时。重试大概率再次超时并成倍拉长等待，直接给出可读提示
        throw new Error('请求超时，请检查网络连接或尝试更短的文本')
      }

      lastError = error instanceof Error ? error : new Error(String(error))
      if (isRetryableError(lastError) && attempt < maxRetries) {
        continue
      }
      throw lastError
    }
  }

  throw lastError || new Error('请求失败')
}
