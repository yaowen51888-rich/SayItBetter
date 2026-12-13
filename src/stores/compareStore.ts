import { create } from 'zustand'
import type { PlatformKey } from '../shared/constants'
import type { CompareLeg, CompareOutcome } from '../shared/types'

interface CompareState {
  /** 本次对比的原始输入；某一路被「选用」后，结果面板用它做原文对比 */
  sourceText: string
  /** legs 非空即表示当前展示的是一次对比运行 */
  legs: CompareLeg[]
}

interface CompareActions {
  start: (platforms: PlatformKey[], sourceText: string) => void
  apply: (platform: PlatformKey, outcome: CompareOutcome) => void
  reset: () => void
}

const initialState: CompareState = { sourceText: '', legs: [] }

export const useCompareStore = create<CompareState & CompareActions>((set) => ({
  ...initialState,

  start: (platforms, sourceText) =>
    set({
      sourceText,
      legs: platforms.map((platform) => ({ platform, status: 'running' })),
    }),

  apply: (platform, outcome) =>
    set((state) => ({
      legs: state.legs.map((leg) =>
        leg.platform === platform ? { ...leg, ...outcome } : leg,
      ),
    })),

  reset: () => set(initialState),
}))
