import { create } from 'zustand'
import { MAX_COMPARE_PLATFORMS, PlatformKey } from '../shared/constants'
import { RewriteMode } from '../shared/types'

interface InputState {
  text: string
  platform: PlatformKey
  tone: string
  rewriteMode: RewriteMode
  /** 多平台对比选件区是否展开（纯界面状态） */
  compareOpen: boolean
  /** 主平台之外额外参与对比的平台。不包含主平台，变更主平台时自动剔除重复项 */
  comparePlatforms: PlatformKey[]
}

interface InputActions {
  setText: (text: string) => void
  setPlatform: (platform: PlatformKey) => void
  setTone: (tone: string) => void
  setRewriteMode: (rewriteMode: RewriteMode) => void
  setCompareOpen: (open: boolean) => void
  toggleComparePlatform: (platform: PlatformKey) => void
  reset: () => void
}

const initialState: InputState = {
  text: '',
  platform: 'twitter',
  tone: '',
  rewriteMode: 'light',
  compareOpen: false,
  comparePlatforms: [],
}

export const useInputStore = create<InputState & InputActions>((set) => ({
  ...initialState,

  setText: (text) => set({ text }),
  setPlatform: (platform) =>
    set((state) => ({
      platform,
      // 新主平台不再作为「额外对比平台」重复出现
      comparePlatforms: state.comparePlatforms.filter((p) => p !== platform),
    })),
  setTone: (tone) => set({ tone }),
  setRewriteMode: (rewriteMode) => set({ rewriteMode }),
  setCompareOpen: (compareOpen) => set({ compareOpen }),

  toggleComparePlatform: (platform) =>
    set((state) => {
      if (state.comparePlatforms.includes(platform)) {
        return { comparePlatforms: state.comparePlatforms.filter((p) => p !== platform) }
      }
      // 主平台本身始终参与；总数（含主平台）不超过上限
      if (state.platform === platform || state.comparePlatforms.length >= MAX_COMPARE_PLATFORMS - 1) {
        return state
      }
      return { comparePlatforms: [...state.comparePlatforms, platform] }
    }),

  reset: () => set(initialState),
}))
