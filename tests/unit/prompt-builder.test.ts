import { describe, it, expect } from 'vitest'
import { buildFocusedPrompt } from '../../src/services/humanize/prompt-builder'

describe('Prompt Builder', () => {
  it('adds conservative fidelity rules for light rewrite mode', () => {
    const prompt = buildFocusedPrompt({
      text: 'Original draft.',
      platform: 'linkedin',
      rewriteMode: 'light',
    }, [])

    expect(prompt).toContain('不调整段落顺序')
    expect(prompt).toContain('不新增事实')
    expect(prompt).toContain('不删除具体信息')
  })

  it('allows structure changes only in deep rewrite mode', () => {
    const prompt = buildFocusedPrompt({
      text: 'Original draft.',
      platform: 'linkedin',
      rewriteMode: 'deep',
    }, [])

    expect(prompt).toContain('可以调整结构')
    expect(prompt).toContain('可以重写开头和结尾')
  })
})
