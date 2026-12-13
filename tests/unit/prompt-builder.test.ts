import { describe, it, expect } from 'vitest'
import { buildChunkPrompt, buildFocusedPrompt, buildIterationPrompt } from '../../src/services/humanize/prompt-builder'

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

  describe('作者文风', () => {
    const authorStyle = '- 口头禅和语气词：常用「真的」\n- 标点习惯：不用感叹号'

    it('未设置样本时不出现文风段', () => {
      const prompt = buildFocusedPrompt({ text: 'Original draft.', platform: 'linkedin' }, [])

      expect(prompt).not.toContain('作者文风')
    })

    it('把文风约束放在语气要求之后，并写明优先级低于平台规则、语气和改写强度', () => {
      const prompt = buildFocusedPrompt({ text: 'Original draft.', platform: 'linkedin', authorStyle }, [])

      expect(prompt).toContain('## 作者文风')
      expect(prompt).toContain('在满足平台规则、语气要求和改写强度的前提下尽量保持')
      expect(prompt).toContain('- 口头禅和语气词：常用「真的」')
      expect(prompt).toContain('- 标点习惯：不用感叹号')
      expect(prompt.indexOf('## 语气要求')).toBeLessThan(prompt.indexOf('## 作者文风'))
      expect(prompt.indexOf('## 作者文风')).toBeLessThan(prompt.indexOf('## 改写强度'))
    })

    it('迭代轮和分块轮也带上文风，避免多轮改写后漂回通用腔', () => {
      const iteration = buildIterationPrompt('当前文本', [], 1, 'linkedin', 'light', authorStyle)
      const chunk = buildChunkPrompt(
        { text: '片段', platform: 'linkedin', authorStyle },
        '片段',
        '',
        '',
      )

      expect(iteration).toContain('## 作者文风')
      expect(iteration).toContain('常用「真的」')
      expect(chunk).toContain('## 作者文风')
      expect(chunk).toContain('常用「真的」')
    })
  })
})
