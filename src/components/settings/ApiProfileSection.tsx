import { useState } from 'react'
import SectionCard from './SectionCard'
import ModelSelect from './ModelSelect'
import { useSettingsStore, isValidAIProvider } from '../../stores/settingsStore'
import { AI_PROVIDERS } from '../../shared/constants'
import { fetchModels, supportsModelFetching } from '../../services/models'
import type { ApiProfile, AIProvider } from '../../shared/types'

export default function ApiProfileSection() {
  const { apiProfiles, activeProfileId, addProfile, updateProfile, removeProfile, setActiveProfile } =
    useSettingsStore()

  const [showForm, setShowForm] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [editData, setEditData] = useState<Partial<ApiProfile>>({})
  const [newProfile, setNewProfile] = useState<Partial<ApiProfile>>({
    provider: 'deepseek',
    model: AI_PROVIDERS.deepseek.model,
  })

  // 运行时拉取的模型列表与错误，均按 provider 隔离，避免不同厂商下拉互相串数据
  const [fetchedModels, setFetchedModels] = useState<Record<string, string[]>>({})
  const [fetchingModels, setFetchingModels] = useState(false)
  const [fetchError, setFetchError] = useState<Record<string, string | null>>({})

  const activeProfile = apiProfiles.find((p) => p.id === activeProfileId)

  const handleFetchModels = async (
    provider: AIProvider,
    apiKey: string,
    customApiUrl?: string
  ) => {
    if (!apiKey?.trim()) return
    setFetchingModels(true)
    setFetchError((prev) => ({ ...prev, [provider]: null }))
    try {
      const list = await fetchModels(provider, apiKey, customApiUrl)
      setFetchedModels((prev) => ({ ...prev, [provider]: list }))
      if (list.length === 0) {
        setFetchError((prev) => ({ ...prev, [provider]: '未获取到模型，可手填或检查 API Key' }))
      }
    } catch (e) {
      setFetchedModels((prev) => ({ ...prev, [provider]: [] }))
      setFetchError((prev) => ({
        ...prev,
        [provider]: e instanceof Error ? e.message : '获取模型失败',
      }))
    } finally {
      setFetchingModels(false)
    }
  }

  /**
   * 渲染模型字段：ModelSelect 兼顾「下拉选预设」与「手填新模型」
   * 支持 /models 端点的厂商附带「获取」按钮
   */
  const renderModelField = (
    provider: AIProvider,
    value: string,
    onChange: (v: string) => void,
    apiKey: string,
    customApiUrl: string | undefined,
    variant: 'new' | 'edit'
  ) => {
    const staticModels = AI_PROVIDERS[provider]?.models ?? []
    const options = Array.from(new Set([...staticModels, ...(fetchedModels[provider] ?? [])]))
    const error = fetchError[provider]
    const canFetch = supportsModelFetching(provider)

    return (
      <div className="space-y-1.5">
        <div className="flex gap-2">
          <ModelSelect
            value={value}
            options={options}
            onChange={onChange}
            variant={variant}
          />
          {canFetch && (
            <button
              type="button"
              onClick={() => handleFetchModels(provider, apiKey, customApiUrl)}
              disabled={fetchingModels || !apiKey?.trim()}
              title={apiKey?.trim() ? '获取该厂商可用模型列表' : '请先填写 API Key'}
              className="flex-shrink-0 px-3 text-sm bg-surface-card rounded-lg hover:bg-surface-strong transition-colors text-ink disabled:opacity-40 disabled:cursor-not-allowed"
            >
              {fetchingModels ? '获取中' : '获取'}
            </button>
          )}
        </div>
        {error && <div className="text-caption text-error">{error}</div>}
      </div>
    )
  }

  const handleAdd = () => {
    if (!newProfile.apiKey || !newProfile.model) return
    if (newProfile.provider === 'custom' && !newProfile.customApiUrl?.trim()) return

    const provider = isValidAIProvider(newProfile.provider || '')
      ? (newProfile.provider as AIProvider)
      : 'openai'

    const profile: ApiProfile = {
      id: crypto.randomUUID(),
      provider,
      apiKey: newProfile.apiKey,
      model: newProfile.model,
      customApiUrl: newProfile.customApiUrl,
      createdAt: Date.now(),
    }

    addProfile(profile)
    if (!activeProfileId) {
      setActiveProfile(profile.id)
    }
    setShowForm(false)
    setNewProfile({ provider: 'deepseek', model: AI_PROVIDERS.deepseek.model })
  }

  const startEdit = (profile: ApiProfile) => {
    setEditingId(profile.id)
    setEditData({
      provider: profile.provider,
      model: profile.model,
      apiKey: profile.apiKey,
      customApiUrl: profile.customApiUrl,
    })
  }

  const cancelEdit = () => {
    setEditingId(null)
    setEditData({})
  }

  const saveEdit = () => {
    if (!editingId || !editData.apiKey || !editData.model) return
    if (editData.provider === 'custom' && !editData.customApiUrl?.trim()) return
    const provider = isValidAIProvider(editData.provider || '')
      ? (editData.provider as AIProvider)
      : 'openai'
    updateProfile(editingId, {
      provider,
      model: editData.model,
      apiKey: editData.apiKey,
      customApiUrl: editData.customApiUrl,
    })
    setEditingId(null)
    setEditData({})
  }

  const handleProviderChange = (
    value: string,
    setter: (p: Partial<ApiProfile>) => void,
    current: Partial<ApiProfile>
  ) => {
    const provider = isValidAIProvider(value) ? value : 'openai'
    const defaultModel = AI_PROVIDERS[provider]?.model || ''
    // fetchedModels/fetchError 按 provider 隔离，无需在此清空；切换后下拉只显示目标厂商数据
    setter({ ...current, provider, model: defaultModel })
  }

  return (
    <SectionCard
      title="API 配置"
      icon="🔑"
      action={{
        label: showForm ? '取消' : '+ 添加配置',
        onClick: () => {
          setShowForm(!showForm)
          if (showForm) setNewProfile({ provider: 'openai', model: AI_PROVIDERS.openai.model })
        },
      }}
    >
      {activeProfile && (
        <div className="mb-4 p-3 bg-surface-soft border border-ink/10 rounded-lg">
          <div className="text-caption text-muted mb-1">当前生效</div>
          <div className="text-body-sm font-medium text-ink">
            {AI_PROVIDERS[activeProfile.provider]?.displayName || activeProfile.provider}
          </div>
          <div className="text-caption text-muted">{activeProfile.model}</div>
        </div>
      )}

      {showForm && (
        <div className="p-4 mb-4 space-y-3 bg-canvas/35 rounded-md">
          <select
            value={newProfile.provider}
            onChange={(e) =>
              handleProviderChange(e.target.value, setNewProfile, newProfile)
            }
            className="custom-select w-full h-[44px] px-3.5 text-sm border border-hairline rounded-sm bg-surface cursor-pointer hover:border-muted transition-colors focus:outline-none focus:border-muted text-ink"
          >
            {Object.entries(AI_PROVIDERS).map(([key, value]) => (
              <option key={key} value={key}>
                {value.displayName}
              </option>
            ))}
          </select>
          {renderModelField(
            (newProfile.provider || 'openai') as AIProvider,
            newProfile.model || '',
            (v) => setNewProfile({ ...newProfile, model: v }),
            newProfile.apiKey || '',
            newProfile.customApiUrl,
            'new'
          )}
          <input
            type="password"
            placeholder="API Key"
            value={newProfile.apiKey || ''}
            onChange={(e) => setNewProfile({ ...newProfile, apiKey: e.target.value })}
            className="w-full px-4 py-2.5 text-sm bg-surface-soft rounded-lg hover:bg-surface-card transition-colors focus:outline-none focus:ring-2 focus:ring-ink/20 focus:bg-surface-card text-ink placeholder:text-muted-soft"
          />
          {newProfile.provider === 'custom' && (
            <input
              type="text"
              placeholder="自定义 API 端点（必填，如 https://api.example.com/v1）"
              value={newProfile.customApiUrl || ''}
              onChange={(e) => setNewProfile({ ...newProfile, customApiUrl: e.target.value })}
              className="w-full px-4 py-2.5 text-sm bg-surface-soft rounded-lg hover:bg-surface-card transition-colors focus:outline-none focus:ring-2 focus:ring-ink/20 focus:bg-surface-card text-ink placeholder:text-muted-soft"
            />
          )}
          <button
            onClick={handleAdd}
            disabled={!newProfile.apiKey || !newProfile.model || (newProfile.provider === 'custom' && !newProfile.customApiUrl?.trim())}
            className="btn-pill disabled:opacity-40 disabled:cursor-not-allowed"
          >
            保存
          </button>
        </div>
      )}

      <div className="space-y-2">
        {apiProfiles.length === 0 && !showForm && (
          <div className="py-8 text-center">
            <div className="text-body-sm text-muted mb-2">还没有 API 配置</div>
            <div className="text-caption text-muted-soft">点击右上角添加配置后开始使用</div>
          </div>
        )}

        {apiProfiles.map((profile) => {
          const isEditing = editingId === profile.id
          const providerName = AI_PROVIDERS[profile.provider]?.displayName || profile.provider

          return (
            <div
              key={profile.id}
              className={`p-4 border rounded-xl transition-colors ${
                profile.id === activeProfileId
                  ? 'border-ink bg-surface-soft'
                  : 'border-hairline hover:border-muted'
              }`}
            >
              {isEditing ? (
                <div className="space-y-3">
                  <select
                    value={editData.provider}
                    onChange={(e) =>
                      handleProviderChange(e.target.value, setEditData, editData)
                    }
                    className="custom-select w-full h-[44px] px-3.5 text-sm border border-hairline rounded-sm bg-surface cursor-pointer hover:border-muted transition-colors focus:outline-none focus:border-muted text-ink"
                  >
                    {Object.entries(AI_PROVIDERS).map(([key, value]) => (
                      <option key={key} value={key}>
                        {value.displayName}
                      </option>
                    ))}
                  </select>
                  {renderModelField(
                    (editData.provider || 'openai') as AIProvider,
                    editData.model || '',
                    (v) => setEditData({ ...editData, model: v }),
                    editData.apiKey || '',
                    editData.customApiUrl,
                    'edit'
                  )}
                  <input
                    type="password"
                    placeholder="API Key（留空则不修改）"
                    value={editData.apiKey || ''}
                    onChange={(e) => setEditData({ ...editData, apiKey: e.target.value })}
                    className="w-full px-4 py-2.5 text-sm bg-canvas border border-hairline rounded-sm hover:border-muted transition-colors focus:outline-none focus:border-muted text-ink placeholder:text-muted-soft"
                  />
                  {editData.provider === 'custom' && (
                    <input
                      type="text"
                      placeholder="自定义 API 端点（必填，如 https://api.example.com/v1）"
                      value={editData.customApiUrl || ''}
                      onChange={(e) => setEditData({ ...editData, customApiUrl: e.target.value })}
                      className="w-full px-4 py-2.5 text-sm bg-canvas border border-hairline rounded-sm hover:border-muted transition-colors focus:outline-none focus:border-muted text-ink placeholder:text-muted-soft"
                    />
                  )}
                  <div className="flex gap-2">
                    <button
                      onClick={saveEdit}
                      disabled={!editData.apiKey || !editData.model || (editData.provider === 'custom' && !editData.customApiUrl?.trim())}
                      className="btn btn-primary disabled:opacity-40 disabled:cursor-not-allowed"
                    >
                      保存
                    </button>
                    <button
                      onClick={cancelEdit}
                      className="px-4 py-2 text-sm font-medium bg-surface-card rounded-md hover:bg-surface-strong transition-colors text-ink"
                    >
                      取消
                    </button>
                  </div>
                </div>
              ) : (
                <div className="flex items-center justify-between gap-4">
                  <div className="min-w-0">
                    <div className="font-semibold text-ink truncate">{providerName}</div>
                    <div className="text-sm text-muted truncate">{profile.model}</div>
                    {profile.customApiUrl && (
                      <div className="text-caption text-muted-soft truncate">{profile.customApiUrl}</div>
                    )}
                  </div>
                  <div className="flex items-center gap-2 flex-shrink-0">
                    {profile.id !== activeProfileId && (
                      <button
                        onClick={() => setActiveProfile(profile.id)}
                        className="px-3 py-1.5 text-sm bg-surface-card rounded-lg hover:bg-surface-strong transition-colors text-ink font-medium"
                      >
                        启用
                      </button>
                    )}
                    <button
                      onClick={() => startEdit(profile)}
                      className="px-3 py-1.5 text-sm bg-surface-card rounded-lg hover:bg-surface-strong transition-colors text-ink font-medium"
                    >
                      编辑
                    </button>
                    <button
                      onClick={() => removeProfile(profile.id)}
                      className="px-3 py-1.5 text-sm text-error bg-surface-soft rounded-lg hover:bg-surface-card transition-colors"
                    >
                      删除
                    </button>
                  </div>
                </div>
              )}
            </div>
          )
        })}
      </div>
    </SectionCard>
  )
}
