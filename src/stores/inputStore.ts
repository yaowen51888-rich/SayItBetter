import { create } from 'zustand'
import { PlatformKey } from '../shared/constants'
import { RewriteMode } from '../shared/types'

interface InputState {
  text: string
  platform: PlatformKey
  tone: string
  rewriteMode: RewriteMode
}

interface InputActions {
  setText: (text: string) => void
  setPlatform: (platform: PlatformKey) => void
  setTone: (tone: string) => void
  setRewriteMode: (rewriteMode: RewriteMode) => void
  reset: () => void
}

const initialState: InputState = {
  text: '',
  platform: 'twitter',
  tone: '',
  rewriteMode: 'light',
}

export const useInputStore = create<InputState & InputActions>((set) => ({
  ...initialState,

  setText: (text) => set({ text }),
  setPlatform: (platform) => set({ platform }),
  setTone: (tone) => set({ tone }),
  setRewriteMode: (rewriteMode) => set({ rewriteMode }),
  reset: () => set(initialState),
}))
