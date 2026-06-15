import { useEffect, useState } from 'react'
import { useProgressStore, ALL_STAGES, STAGE_LABELS } from '../stores/progressStore'

function formatDuration(ms: number): string {
  const seconds = Math.round(ms / 1000 * 10) / 10
  return seconds < 1 ? '<0.1s' : `${seconds}s`
}

export default function PipelineProgress({ onCancel }: { onCancel: () => void }) {
  const { stages, stageTimings, pipelineStartTime } = useProgressStore()
  const [, setNow] = useState(Date.now())

  // 每 200ms 刷新计时器
  useEffect(() => {
    if (!pipelineStartTime) return
    const timer = setInterval(() => setNow(Date.now()), 200)
    return () => clearInterval(timer)
  }, [pipelineStartTime])

  return (
    <div className="pipeline-progress">
      {ALL_STAGES.map((stage) => {
        const status = stages[stage]
        const isRunning = status === 'running'
        const isCompleted = status === 'completed'

        return (
          <div key={stage} className={`stage-item stage-${status}`}>
            <span className="stage-icon">
              {isCompleted && (
                <svg className="icon-check" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                  <polyline points="20 6 9 17 4 12" />
                </svg>
              )}
              {isRunning && (
                <div className="icon-spinner" />
              )}
              {!isRunning && !isCompleted && (
                <div className="icon-pending" />
              )}
            </span>
            <span className="stage-label">{STAGE_LABELS[stage]}</span>
            <span className="stage-time">
              {isCompleted && stageTimings[stage] != null && formatDuration(stageTimings[stage])}
              {isRunning && pipelineStartTime && '...'}
            </span>
          </div>
        )
      })}
      <div className="stage-cancel">
        <button onClick={onCancel} className="btn-cancel-pipeline">
          取消处理
        </button>
      </div>
    </div>
  )
}
