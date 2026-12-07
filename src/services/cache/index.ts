/**
 * Cache management for SayItBetter
 * Provides get/set/clear operations with TTL support
 */

import { CacheEntryV2, HumanizeInput, HumanizeResultV2 } from '../../shared/types'
import { dbStorage, StoreName } from './storage'
import { generateCacheKey, generateInputHash } from './key-generator'

const DEFAULT_TTL_DAYS = 7
const MS_PER_DAY = 24 * 60 * 60 * 1000

/**
 * Get a cached entry if it exists and is not expired
 */
export async function getCache(
  input: HumanizeInput,
  provider?: string,
  customApiUrl?: string,
): Promise<CacheEntryV2 | null> {
  const key = generateCacheKey(input, provider, customApiUrl)

  try {
    const entry = await dbStorage.get<CacheEntryV2>(StoreName.CACHE, key)

    if (!entry) {
      return null
    }

    // Check if expired
    if (entry.expiresAt < Date.now()) {
      await dbStorage.delete(StoreName.CACHE, key)
      return null
    }

    // Update hit count
    entry.hitCount++
    await dbStorage.set(StoreName.CACHE, key, entry)

    return entry
  } catch (error) {
    console.error('Cache get error:', error)
    return null
  }
}

/**
 * Save a result to cache with optional TTL
 */
export async function setCache(
  input: HumanizeInput,
  output: HumanizeResultV2,
  ttlDays: number = DEFAULT_TTL_DAYS,
  provider?: string,
  customApiUrl?: string,
): Promise<void> {
  const key = generateCacheKey(input, provider, customApiUrl)
  const inputHash = generateInputHash(input.text)
  const now = Date.now()

  const entry: CacheEntryV2 = {
    key,
    inputHash,
    input,
    output,
    createdAt: now,
    expiresAt: now + ttlDays * MS_PER_DAY,
    hitCount: 0,
  }

  try {
    await dbStorage.set(StoreName.CACHE, key, entry)
  } catch (error) {
    console.error('Cache set error:', error)
  }
}

export { DEFAULT_TTL_DAYS }

/**
 * Clear all cache entries
 */
export async function clearCache(): Promise<void> {
  try {
    await dbStorage.clear(StoreName.CACHE)
  } catch (error) {
    console.error('Cache clear error:', error)
  }
}

/**
 * Remove all expired cache entries
 * @returns number of entries removed
 */
export async function cleanExpiredCache(): Promise<number> {
  try {
    const now = Date.now()
    const entries = await dbStorage.queryByIndex<CacheEntryV2>(
      StoreName.CACHE,
      'expiresAt',
      IDBKeyRange.upperBound(now)
    )

    for (const entry of entries) {
      await dbStorage.delete(StoreName.CACHE, entry.key)
    }

    return entries.length
  } catch (error) {
    console.error('Cache clean error:', error)
    return 0
  }
}
