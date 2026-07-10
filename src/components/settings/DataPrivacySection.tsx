import { useRef, useState } from 'react'
import SectionCard from './SectionCard'
import SettingRow from './SettingRow'
import ConfirmDialog from './ConfirmDialog'
import Toggle from './Toggle'
import { useSettingsStore } from '../../stores/settingsStore'
import { useHistoryStore } from '../../stores/historyStore'
import { dbStorage, StoreName } from '../../services/cache/storage'
import { getAllFeedback } from '../../services/feedback'

export default function DataPrivacySection() {
  const { exportSettings, importSettings, resetAllSettings, feedbackCollection, setFeedbackCollection } = useSettingsStore()
  const { clearHistory } = useHistoryStore()

  const fileInputRef = useRef<HTMLInputElement>(null)
  const [dialog, setDialog] = useState<{
    isOpen: boolean
    title: string
    message: string
    confirmLabel: string
    danger: boolean
    onConfirm: () => void
  } | null>(null)
  const [importError, setImportError] = useState<string | null>(null)
  const [feedbackExportError, setFeedbackExportError] = useState<string | null>(null)
  const [exportingFeedback, setExportingFeedback] = useState(false)

  const openConfirm = (
    title: string,
    message: string,
    confirmLabel: string,
    danger: boolean,
    onConfirm: () => void
  ) => {
    setDialog({ isOpen: true, title, message, confirmLabel, danger, onConfirm })
  }

  const closeDialog = () => setDialog(null)

  const handleClearHistory = () => {
    openConfirm(
      '清空历史记录',
      '此操作不可撤销，所有历史记录将被删除。',
      '清空',
      true,
      () => {
        clearHistory()
        closeDialog()
      }
    )
  }

  const handleClearCache = () => {
    openConfirm(
      '清空本地缓存',
      '缓存被清空后，重复内容将重新生成。是否继续？',
      '清空',
      true,
      () => {
        dbStorage.clear(StoreName.CACHE)
        closeDialog()
      }
    )
  }

  const handleExportFeedback = async () => {
    setExportingFeedback(true)
    setFeedbackExportError(null)
    try {
      const records = await getAllFeedback()
      const blob = new Blob([JSON.stringify(records, null, 2)], { type: 'application/json' })
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `sayitbetter-feedback-${new Date().toISOString().slice(0, 10)}.json`
      document.body.appendChild(a)
      a.click()
      document.body.removeChild(a)
      URL.revokeObjectURL(url)
    } catch {
      setFeedbackExportError('导出失败：无法读取反馈数据')
    } finally {
      setExportingFeedback(false)
    }
  }

  const handleExport = () => {
    const json = exportSettings()
    const blob = new Blob([json], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `sayitbetter-settings-${new Date().toISOString().slice(0, 10)}.json`
    document.body.appendChild(a)
    a.click()
    document.body.removeChild(a)
    URL.revokeObjectURL(url)
  }

  const handleImportClick = () => {
    setImportError(null)
    fileInputRef.current?.click()
  }

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return

    try {
      const text = await file.text()
      const success = importSettings(text)
      if (!success) {
        setImportError('导入失败：文件格式不正确或版本不兼容')
      } else {
        setImportError(null)
      }
    } catch {
      setImportError('导入失败：无法读取文件')
    } finally {
      if (fileInputRef.current) {
        fileInputRef.current.value = ''
      }
    }
  }

  const handleReset = () => {
    openConfirm(
      '重置所有设置',
      '所有设置将恢复为默认值，但 API 配置会被保留。是否继续？',
      '重置',
      true,
      () => {
        resetAllSettings()
        closeDialog()
      }
    )
  }

  return (
    <SectionCard title="数据与隐私" icon="🛡️">
      <SettingRow
        label="帮助改进去痕质量"
        description="匿名记录改写反馈（仅统计特征，不含原文），用于优化检测规则。完全本地，不会上传。"
      >
        <Toggle checked={feedbackCollection} onChange={setFeedbackCollection} ariaLabel="反馈数据收集" />
      </SettingRow>

      <SettingRow
        label="导出反馈数据"
        description="导出已收集的匿名反馈记录（JSON），用于离线分析"
      >
        <div className="flex flex-col items-end gap-2">
          <button
            onClick={handleExportFeedback}
            disabled={exportingFeedback}
            className="px-3 py-1.5 text-sm bg-surface-card rounded-lg hover:bg-surface-strong transition-colors text-ink font-medium disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {exportingFeedback ? '导出中...' : '导出'}
          </button>
          {feedbackExportError && (
            <span className="text-caption text-error">{feedbackExportError}</span>
          )}
        </div>
      </SettingRow>

      <SettingRow
        label="清空历史记录"
        description="删除所有已保存的处理记录"
      >
        <button
          onClick={handleClearHistory}
          className="px-3 py-1.5 text-sm text-error bg-surface-soft rounded-lg hover:bg-surface-card transition-colors font-medium"
        >
          清空
        </button>
      </SettingRow>

      <SettingRow
        label="清空本地缓存"
        description="清除人性化处理产生的本地缓存"
      >
        <button
          onClick={handleClearCache}
          className="px-3 py-1.5 text-sm text-error bg-surface-soft rounded-lg hover:bg-surface-card transition-colors font-medium"
        >
          清空
        </button>
      </SettingRow>

      <SettingRow
        label="导出设置"
        description="将当前设置导出为 JSON 文件备份"
      >
        <button
          onClick={handleExport}
          className="px-3 py-1.5 text-sm bg-surface-card rounded-lg hover:bg-surface-strong transition-colors text-ink font-medium"
        >
          导出
        </button>
      </SettingRow>

      <SettingRow
        label="导入设置"
        description="从 JSON 文件恢复设置"
      >
        <div className="flex flex-col items-end gap-2">
          <button
            onClick={handleImportClick}
            className="px-3 py-1.5 text-sm bg-surface-card rounded-lg hover:bg-surface-strong transition-colors text-ink font-medium"
          >
            导入
          </button>
          {importError && (
            <span className="text-caption text-error">{importError}</span>
          )}
        </div>
      </SettingRow>

      <input
        ref={fileInputRef}
        type="file"
        accept=".json,application/json"
        onChange={handleFileChange}
        className="hidden"
      />

      <SettingRow
        label="重置所有设置"
        description="恢复默认值，保留 API 配置"
      >
        <button
          onClick={handleReset}
          className="px-3 py-1.5 text-sm text-error bg-surface-soft rounded-lg hover:bg-surface-card transition-colors font-medium"
        >
          重置
        </button>
      </SettingRow>

      {dialog && (
        <ConfirmDialog
          isOpen={dialog.isOpen}
          title={dialog.title}
          message={dialog.message}
          confirmLabel={dialog.confirmLabel}
          danger={dialog.danger}
          onConfirm={dialog.onConfirm}
          onCancel={closeDialog}
        />
      )}
    </SectionCard>
  )
}
