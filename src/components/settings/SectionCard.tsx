import { ReactNode } from 'react'

interface SectionCardProps {
  title: string
  icon?: ReactNode
  children: ReactNode
  action?: {
    label: string
    onClick: () => void
    disabled?: boolean
  }
}

export default function SectionCard({ title, icon, children, action }: SectionCardProps) {
  return (
    <section className="bg-surface border border-hairline rounded-xl shadow-soft overflow-hidden">
      <div className="flex items-center justify-between px-6 py-4 border-b border-hairline bg-canvas/35">
        <div className="flex items-center gap-2.5">
          {icon && <span className="text-lg">{icon}</span>}
          <h2 className="text-title-md text-ink">{title}</h2>
        </div>
        {action && (
          <button
            onClick={action.onClick}
            disabled={action.disabled}
            className="btn-pill disabled:opacity-40 disabled:cursor-not-allowed"
          >
            {action.label}
          </button>
        )}
      </div>
      <div className="p-6">{children}</div>
    </section>
  )
}
