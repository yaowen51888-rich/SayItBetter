import { vi } from 'vitest'

// Mock IndexedDB for tests
const mockIndexedDB = {
  open: vi.fn().mockReturnValue({
    onsuccess: null as any,
    onerror: null as any,
    onupgradeneeded: null as any,
    result: {
      objectStoreNames: {
        contains: vi.fn().mockReturnValue(false),
      },
      createObjectStore: vi.fn().mockReturnValue({
        createIndex: vi.fn(),
        indexNames: {
          contains: vi.fn().mockReturnValue(false),
        },
      }),
      transaction: vi.fn().mockReturnValue({
        objectStore: vi.fn().mockReturnValue({
          get: vi.fn().mockReturnValue({
            onsuccess: null as any,
            onerror: null as any,
            result: undefined,
          }),
          put: vi.fn().mockReturnValue({
            onsuccess: null as any,
            onerror: null as any,
          }),
          delete: vi.fn().mockReturnValue({
            onsuccess: null as any,
            onerror: null as any,
          }),
          getAll: vi.fn().mockReturnValue({
            onsuccess: null as any,
            onerror: null as any,
            result: [],
          }),
          clear: vi.fn().mockReturnValue({
            onsuccess: null as any,
            onerror: null as any,
          }),
        }),
      }),
    } as any,
  }),
}

Object.defineProperty(global, 'indexedDB', {
  value: mockIndexedDB,
  writable: true,
})

// Mock crypto.randomUUID
Object.defineProperty(global, 'crypto', {
  value: {
    randomUUID: vi.fn().mockReturnValue('test-uuid-123'),
    getRandomValues: vi.fn((arr: Uint8Array) => arr),
  },
  writable: true,
})
