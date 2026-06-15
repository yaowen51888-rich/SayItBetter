import { ReactNode } from 'react'

interface SettingRowProps {
  label: string
  description?: string
  children: ReactNode
}

export default function SettingRow({ label, description, children }: SettingRowProps) {
  return (
    <div className="flex items-center justify-between py-3 border-b border-hairline/50 last:border-0">
      <div className="flex flex-col gap-0.5 pr-4">
        <span className="text-body-sm font-medium text-ink">{label}</span>
        {description && <span className="text-caption text-muted">{description}</span>}
      </div>
      <div className="flex-shrink-0">{children}</div>
    </div>
  )
}
