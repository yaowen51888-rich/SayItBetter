import { create } from 'zustand'

export type Page = 'home' | 'settings' | 'history'

interface AppState {
  currentPage: Page
  isLoading: boolean
  error: string | null
  highlightEntryId: string | null
}

interface AppActions {
  setPage: (page: Page) => void
  setLoading: (loading: boolean) => void
  setError: (error: string | null) => void
  setHighlightEntryId: (id: string | null) => void
}

export const useAppStore = create<AppState & AppActions>((set) => ({
  currentPage: 'home',
  isLoading: false,
  error: null,
  highlightEntryId: null,

  setPage: (page) => set({ currentPage: page }),
  setLoading: (loading) => set({ isLoading: loading }),
  setError: (error) => set({ error }),
  setHighlightEntryId: (id) => set({ highlightEntryId: id }),
}))
