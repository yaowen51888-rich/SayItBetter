import { create } from 'zustand'
import { HumanizeResultV2 } from '../shared/types'

interface ResultState {
  result: HumanizeResultV2 | null
  originalText: string
  showAuditReport: boolean
  showDiff: boolean
  feedback: 'positive' | 'negative' | null
}

interface ResultActions {
  setResult: (result: HumanizeResultV2 | null, originalText?: string) => void
  setShowAuditReport: (show: boolean) => void
  setShowDiff: (show: boolean) => void
  setFeedback: (feedback: 'positive' | 'negative' | null) => void
  reset: () => void
}

const initialState: ResultState = {
  result: null,
  originalText: '',
  showAuditReport: false,
  showDiff: false,
  feedback: null,
}

export const useResultStore = create<ResultState & ResultActions>((set) => ({
  ...initialState,

  setResult: (result, originalText) =>
    set((state) => ({
      result,
      originalText: originalText !== undefined ? originalText : state.originalText,
      feedback: result ? state.feedback : null,
    })),
  setShowAuditReport: (showAuditReport) => set({ showAuditReport }),
  setShowDiff: (showDiff) => set({ showDiff }),
  setFeedback: (feedback) => set({ feedback }),
  reset: () => set(initialState),
}))
