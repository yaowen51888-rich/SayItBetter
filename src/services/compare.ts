import { CompareOutcome, HumanizeInput, HumanizeResultV2 } from '../shared/types'
import { isAbortError } from './humanize/api-client'

/**
 * 并行为多个平台改写同一段文本。
 *
 * 每一路相互独立：一路失败或取消不影响其他路；结果通过 report 逐路回调，
 * 先完成的先展示，不必等最慢的一路。
 */
export async function runPlatformCompare(
  inputs: HumanizeInput[],
  rewrite: (input: HumanizeInput) => Promise<HumanizeResultV2>,
  report: (input: HumanizeInput, outcome: CompareOutcome) => void,
): Promise<void> {
  await Promise.all(
    inputs.map(async (input) => {
      try {
        report(input, { status: 'done', result: await rewrite(input) })
      } catch (error) {
        if (isAbortError(error)) {
          report(input, { status: 'cancelled' })
        } else {
          report(input, {
            status: 'failed',
            error: error instanceof Error ? error.message : '处理失败',
          })
        }
      }
    }),
  )
}
