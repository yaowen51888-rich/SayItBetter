import { create } from 'zustand'
import { HistoryEntry } from '../shared/types'
import { dbStorage, StoreName } from '../services/cache/storage'

interface HistoryState {
  entries: HistoryEntry[]
  isLoading: boolean
}

interface HistoryActions {
  loadHistory: () => Promise<void>
  addEntry: (entry: HistoryEntry) => Promise<void>
  removeEntry: (id: string) => Promise<void>
  clearHistory: () => Promise<void>
}

export const useHistoryStore = create<HistoryState & HistoryActions>((set) => ({
  entries: [],
  isLoading: false,

  loadHistory: async () => {
    set({ isLoading: true })
    try {
      const items = await dbStorage.getAll<HistoryEntry>(StoreName.HISTORY)
      const sorted = items.sort((a, b) => b.timestamp - a.timestamp)
      set({ entries: sorted })
    } catch (error) {
      console.error('Failed to load history:', error)
    } finally {
      set({ isLoading: false })
    }
  },

  addEntry: async (entry) => {
    await dbStorage.set(StoreName.HISTORY, entry.id, entry)
    set((state) => ({
      entries: [entry, ...state.entries].sort((a, b) => b.timestamp - a.timestamp),
    }))
  },

  removeEntry: async (id) => {
    await dbStorage.delete(StoreName.HISTORY, id)
    set((state) => ({
      entries: state.entries.filter((e) => e.id !== id),
    }))
  },

  clearHistory: async () => {
    await dbStorage.clear(StoreName.HISTORY)
    set({ entries: [] })
  },
}))
