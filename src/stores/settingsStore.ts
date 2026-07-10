import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { ApiProfile, AIProvider, RewriteMode } from '../shared/types'
import { PlatformKey } from '../shared/constants'

export type ThemeMode = 'light'
export type Language = 'zh-CN'

export const SETTINGS_VERSION = 1

export interface SettingsState {
  // === API 配置 ===
  apiProfiles: ApiProfile[]
  activeProfileId: string

  // === 生成偏好 ===
  enableHumanize: boolean
  humanizeModel: string
  defaultTone: string
  defaultPlatform: PlatformKey
  defaultRewriteMode: RewriteMode
  showTokenCount: boolean
  autoSave: boolean

  // === 外观与语言 ===
  theme: ThemeMode
  language: Language
  sidebarCollapsed: boolean

  // === 反馈数据（opt-in） ===
  feedbackCollection: boolean

  // === 版本 ===
  settingsVersion: number
}

export const DEFAULT_SETTINGS_OBJECT: SettingsState = {
  apiProfiles: [],
  activeProfileId: '',
  enableHumanize: true,
  humanizeModel: '',
  defaultTone: '',
  defaultPlatform: 'twitter',
  defaultRewriteMode: 'light',
  showTokenCount: true,
  autoSave: false,
  theme: 'light',
  language: 'zh-CN',
  sidebarCollapsed: false,
  feedbackCollection: false,
  settingsVersion: SETTINGS_VERSION,
}

interface SettingsActions {
  // API 配置
  setApiProfiles: (profiles: ApiProfile[]) => void
  addProfile: (profile: ApiProfile) => void
  updateProfile: (id: string, updates: Partial<Omit<ApiProfile, 'id' | 'createdAt'>>) => void
  removeProfile: (id: string) => void
  setActiveProfile: (id: string) => void

  // 生成偏好
  setEnableHumanize: (enable: boolean) => void
  setHumanizeModel: (model: string) => void
  setDefaultTone: (tone: string) => void
  setDefaultPlatform: (platform: PlatformKey) => void
  setDefaultRewriteMode: (rewriteMode: RewriteMode) => void
  setShowTokenCount: (show: boolean) => void
  setAutoSave: (autoSave: boolean) => void

  // 外观与语言
  setTheme: (theme: ThemeMode) => void
  setLanguage: (language: Language) => void
  setSidebarCollapsed: (collapsed: boolean) => void

  // 反馈数据
  setFeedbackCollection: (enabled: boolean) => void

  // 数据操作
  exportSettings: (options?: { includeApiKeys?: boolean }) => string
  importSettings: (json: string) => boolean
  resetAllSettings: () => void
}

const migrateSettings = (persisted: unknown): Partial<SettingsState> => {
  if (typeof persisted !== 'object' || persisted === null) return {}
  return persisted as Partial<SettingsState>
}

export const useSettingsStore = create<SettingsState & SettingsActions>()(
  persist(
    (set, get) => ({
      ...DEFAULT_SETTINGS_OBJECT,

      setApiProfiles: (apiProfiles) => set({ apiProfiles }),

      addProfile: (profile) =>
        set((state) => ({
          apiProfiles: [...state.apiProfiles, profile],
        })),

      updateProfile: (id, updates) =>
        set((state) => ({
          apiProfiles: state.apiProfiles.map((p) =>
            p.id === id ? { ...p, ...updates } : p
          ),
        })),

      removeProfile: (id) =>
        set((state) => {
          const filtered = state.apiProfiles.filter((p) => p.id !== id)
          const updates: Partial<SettingsState> = { apiProfiles: filtered }

          if (state.activeProfileId === id) {
            updates.activeProfileId = filtered.length > 0 ? filtered[0].id : ''
          }

          return updates as SettingsState
        }),

      setActiveProfile: (activeProfileId) => set({ activeProfileId }),

      setEnableHumanize: (enableHumanize) => set({ enableHumanize }),
      setHumanizeModel: (humanizeModel) => set({ humanizeModel }),
      setDefaultTone: (defaultTone) => set({ defaultTone }),
      setDefaultPlatform: (defaultPlatform) => set({ defaultPlatform }),
      setDefaultRewriteMode: (defaultRewriteMode) => set({ defaultRewriteMode }),
      setShowTokenCount: (showTokenCount) => set({ showTokenCount }),
      setAutoSave: (autoSave) => set({ autoSave }),

      setTheme: (theme) => set({ theme }),
      setLanguage: (language) => set({ language }),
      setSidebarCollapsed: (sidebarCollapsed) => set({ sidebarCollapsed }),

      setFeedbackCollection: (feedbackCollection) => set({ feedbackCollection }),

      exportSettings: (options = {}) => {
        const state = get()
        const { includeApiKeys = false } = options

        const exportData = {
          version: state.settingsVersion,
          exportedAt: Date.now(),
          settings: {
            apiProfiles: state.apiProfiles.map((p) => ({
              ...p,
              apiKey: includeApiKeys ? p.apiKey : '[REDACTED]',
            })),
            activeProfileId: state.activeProfileId,
            enableHumanize: state.enableHumanize,
            humanizeModel: state.humanizeModel,
            defaultTone: state.defaultTone,
            defaultPlatform: state.defaultPlatform,
            defaultRewriteMode: state.defaultRewriteMode,
            showTokenCount: state.showTokenCount,
            autoSave: state.autoSave,
            theme: state.theme,
            language: state.language,
            sidebarCollapsed: state.sidebarCollapsed,
            feedbackCollection: state.feedbackCollection,
          },
        }

        return JSON.stringify(exportData, null, 2)
      },

      importSettings: (json) => {
        try {
          const data = JSON.parse(json)

          if (!data.version || data.version > SETTINGS_VERSION) {
            return false
          }

          const importedSettings: Partial<SettingsState> = data.settings || {}

          // 导入时如果 API Key 是脱敏占位符，保持当前 key 不变
          const currentProfiles = get().apiProfiles
          const importedProfiles = importedSettings.apiProfiles?.map((p: ApiProfile) => {
            if (p.apiKey === '[REDACTED]') {
              const existing = currentProfiles.find((ep) => ep.id === p.id)
              return existing ? { ...p, apiKey: existing.apiKey } : p
            }
            return p
          })

          set({
            ...importedSettings,
            ...(importedProfiles ? { apiProfiles: importedProfiles } : {}),
            settingsVersion: SETTINGS_VERSION,
          })

          return true
        } catch {
          return false
        }
      },

      resetAllSettings: () => {
        set({
          ...DEFAULT_SETTINGS_OBJECT,
          // 保留 API 配置，避免用户误操作后丢失 key
          apiProfiles: get().apiProfiles,
          activeProfileId: get().activeProfileId,
        })
      },
    }),
    {
      name: 'sayitbetter-settings',
      merge: (persisted, current) => ({
        ...current,
        ...migrateSettings(persisted),
        settingsVersion: SETTINGS_VERSION,
      }),
    }
  )
)

// 辅助函数：判断 provider 是否为有效值
export const isValidAIProvider = (provider: string): provider is AIProvider => {
  return [
    'openai',
    'claude',
    'qwen',
    'glm',
    'wenxin',
    'kimi',
    'deepseek',
    'doubao',
    'custom',
  ].includes(provider)
}
