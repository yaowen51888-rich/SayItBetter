/**
 * Cache key generators for SayItBetter
 * Provides deterministic hashing for cache lookups
 */

import { HumanizeInput } from '../../shared/types'

/**
 * Generate a cache key from humanize input
 * Hash of text+platform+tone+model+rewriteMode+authorStyle+provider+customApiUrl, base64url encoded, 32 chars
 *
 * provider/customApiUrl 必须参与键：同名模型跨厂商（或跨自定义端点）输出不同，不区分会串缓存
 * authorStyle 必须参与键：开关个人文风后，同一段文本应当重新生成而不是命中旧缓存
 */
export function generateCacheKey(
  input: HumanizeInput,
  provider?: string,
  customApiUrl?: string,
): string {
  const data = `${input.text}:${input.platform}:${input.tone ?? ''}:${input.model ?? ''}:${input.rewriteMode ?? 'light'}:${input.authorStyle ?? ''}:${provider ?? ''}:${customApiUrl ?? ''}`
  const hash = simpleHash(data)
  return base64urlEncode(hash).slice(0, 32)
}

/**
 * Generate a simpler input hash (16 chars)
 */
export function generateInputHash(text: string): string {
  const hash = simpleHash(text)
  return base64urlEncode(hash).slice(0, 16)
}

/**
 * Simple string hash function (FNV-1a inspired)
 */
function simpleHash(str: string): string {
  const encoder = new TextEncoder()
  const data = encoder.encode(str)
  let h1 = 0x811c9dc5
  let h2 = 0xcbf29ce4

  for (let i = 0; i < data.length; i++) {
    h1 ^= data[i]
    h2 ^= data[i]
    h1 = Math.imul(h1, 0x01000193)
    h2 = Math.imul(h2, 0x01000197)
  }

  // Combine into a single 64-bit hex string
  const high = (h1 >>> 0).toString(16).padStart(8, '0')
  const low = (h2 >>> 0).toString(16).padStart(8, '0')
  return high + low
}

/**
 * Base64url encode a hex string
 * Replaces + with -, / with _, removes =
 */
function base64urlEncode(hexStr: string): string {
  // Convert hex to binary string
  const binary = hexStr
    .match(/.{1,2}/g)
    ?.map((byte) => String.fromCharCode(parseInt(byte, 16)))
    .join('') ?? ''

  // Use btoa and convert to base64url
  return btoa(binary)
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=/g, '')
}
