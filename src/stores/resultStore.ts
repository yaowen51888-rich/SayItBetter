import { create } from 'zustand'
import { HumanizeResultV2 } from '../shared/types'

interface ResultState {
  result: HumanizeResultV2 | null
  originalText: string
  showAuditReport: boolean
  showDiff: boolean
}

interface ResultActions {
  setResult: (result: HumanizeResultV2 | null, originalText?: string) => void
  setShowAuditReport: (show: boolean) => void
  setShowDiff: (show: boolean) => void
  reset: () => void
}

const initialState: ResultState = {
  result: null,
  originalText: '',
  showAuditReport: false,
  showDiff: false,
}

export const useResultStore = create<ResultState & ResultActions>((set) => ({
  ...initialState,

  setResult: (result, originalText) =>
    set((state) => ({
      result,
      originalText: originalText !== undefined ? originalText : state.originalText,
    })),
  setShowAuditReport: (showAuditReport) => set({ showAuditReport }),
  setShowDiff: (showDiff) => set({ showDiff }),
  reset: () => set(initialState),
}))
