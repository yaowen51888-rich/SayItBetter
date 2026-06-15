import { create } from 'zustand'
import type { StageName } from '../shared/types'

export const ALL_STAGES: StageName[] = ['detect', 'rewrite', 'validate', 'postprocess', 'selfcheck']

export const STAGE_LABELS: Record<StageName, string> = {
  detect: 'AI 痕迹检测',
  rewrite: '智能改写',
  validate: '质量校验',
  postprocess: '后处理优化',
  selfcheck: '自检修复',
}

type StageStatus = 'pending' | 'running' | 'completed'

interface ProgressState {
  taskId: string | null
  stages: Record<StageName, StageStatus>
  currentStage: StageName | null
  pipelineStartTime: number | null
  stageTimings: Partial<Record<StageName, number>>
}

interface ProgressActions {
  startPipeline: (taskId: string) => void
  setStageRunning: (stage: StageName) => void
  setStageCompleted: (stage: StageName, elapsed: number) => void
  reset: () => void
}

const initialStages: Record<StageName, StageStatus> = {
  detect: 'pending',
  rewrite: 'pending',
  validate: 'pending',
  postprocess: 'pending',
  selfcheck: 'pending',
}

export const useProgressStore = create<ProgressState & ProgressActions>((set) => ({
  taskId: null,
  stages: { ...initialStages },
  currentStage: null,
  pipelineStartTime: null,
  stageTimings: {},

  startPipeline: (taskId) =>
    set({
      taskId,
      stages: { ...initialStages },
      currentStage: null,
      pipelineStartTime: Date.now(),
      stageTimings: {},
    }),

  setStageRunning: (stage) =>
    set((state) => ({
      currentStage: stage,
      stages: { ...state.stages, [stage]: 'running' },
    })),

  setStageCompleted: (stage, elapsed) =>
    set((state) => ({
      stages: { ...state.stages, [stage]: 'completed' },
      stageTimings: { ...state.stageTimings, [stage]: elapsed },
    })),

  reset: () =>
    set({
      taskId: null,
      stages: { ...initialStages },
      currentStage: null,
      pipelineStartTime: null,
      stageTimings: {},
    }),
}))
