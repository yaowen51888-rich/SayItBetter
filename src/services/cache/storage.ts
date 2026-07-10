/**
 * IndexedDB wrapper for SayItBetter web app
 * Provides cache and history persistence in the browser
 */

const DB_NAME = 'SayItBetterDB'
const DB_VERSION = 3

export enum StoreName {
  CACHE = 'cache',
  HISTORY = 'history',
  TASKS = 'tasks',
  FEEDBACK = 'feedback',
}

interface StoreConfig {
  name: StoreName
  keyPath: string
  indexes: Array<{ name: string; keyPath: string; options?: IDBIndexParameters }>
}

const STORE_CONFIGS: StoreConfig[] = [
  {
    name: StoreName.CACHE,
    keyPath: 'key',
    indexes: [
      { name: 'expiresAt', keyPath: 'expiresAt' },
      { name: 'inputHash', keyPath: 'inputHash' },
    ],
  },
  {
    name: StoreName.HISTORY,
    keyPath: 'id',
    indexes: [{ name: 'timestamp', keyPath: 'timestamp' }],
  },
  {
    name: StoreName.TASKS,
    keyPath: 'taskId',
    indexes: [
      { name: 'status', keyPath: 'status' },
      { name: 'startedAt', keyPath: 'startedAt' },
    ],
  },
  {
    name: StoreName.FEEDBACK,
    keyPath: 'id',
    indexes: [{ name: 'ts', keyPath: 'ts' }],
  },
]

class IndexedDBStorage {
  private db: IDBDatabase | null = null
  private initPromise: Promise<void> | null = null

  async init(): Promise<void> {
    if (this.db) return
    if (this.initPromise) return this.initPromise

    this.initPromise = this.doInit()
    return this.initPromise
  }

  private async doInit(): Promise<void> {
    return new Promise((resolve, reject) => {
      const request = indexedDB.open(DB_NAME, DB_VERSION)

      request.onerror = () => {
        reject(new Error(`Failed to open IndexedDB: ${request.error?.message}`))
      }

      request.onsuccess = () => {
        const db = request.result
        db.onclose = () => {
          if (this.db === db) {
            this.db = null
            this.initPromise = null
          }
        }
        this.db = db
        resolve()
      }

      request.onupgradeneeded = (event) => {
        const db = (event.target as IDBOpenDBRequest).result

        for (const config of STORE_CONFIGS) {
          let store: IDBObjectStore
          if (!db.objectStoreNames.contains(config.name)) {
            store = db.createObjectStore(config.name, { keyPath: config.keyPath })
          } else {
            store = (event.target as IDBOpenDBRequest).transaction!.objectStore(config.name)
          }

          for (const idx of config.indexes) {
            if (!store.indexNames.contains(idx.name)) {
              store.createIndex(idx.name, idx.keyPath, idx.options)
            }
          }
        }
      }
    })
  }

  private async ensureDB(): Promise<IDBDatabase> {
    await this.init()
    if (!this.db) {
      throw new Error('IndexedDB not initialized')
    }
    return this.db
  }

  private async transaction<T>(
    storeName: StoreName,
    mode: IDBTransactionMode,
    callback: (store: IDBObjectStore) => IDBRequest<T>
  ): Promise<T> {
    const db = await this.ensureDB()
    return new Promise((resolve, reject) => {
      const tx = db.transaction(storeName, mode)
      const store = tx.objectStore(storeName)
      const request = callback(store)

      request.onerror = () => {
        reject(new Error(`IndexedDB operation failed: ${request.error?.message}`))
      }

      tx.oncomplete = () => {
        resolve(request.result)
      }

      tx.onerror = () => {
        reject(new Error(`Transaction failed: ${tx.error?.message}`))
      }
    })
  }

  async get<T>(storeName: StoreName, key: string): Promise<T | undefined> {
    return this.transaction(storeName, 'readonly', (store) => store.get(key))
  }

  async set<T>(storeName: StoreName, _key: string, value: T): Promise<void> {
    await this.transaction(storeName, 'readwrite', (store) => store.put(value))
  }

  async delete(storeName: StoreName, key: string): Promise<void> {
    await this.transaction(storeName, 'readwrite', (store) => store.delete(key))
  }

  async getAll<T>(storeName: StoreName): Promise<T[]> {
    return this.transaction(storeName, 'readonly', (store) => store.getAll())
  }

  async clear(storeName: StoreName): Promise<void> {
    await this.transaction(storeName, 'readwrite', (store) => store.clear())
  }

  async queryByIndex<T>(
    storeName: StoreName,
    indexName: string,
    range?: IDBKeyRange
  ): Promise<T[]> {
    return this.transaction(storeName, 'readonly', (store) => {
      const index = store.index(indexName)
      return range ? index.getAll(range) : index.getAll()
    })
  }
}

export const dbStorage = new IndexedDBStorage()
