import { describe, it, expect } from 'vitest'
import { generateAuditReport } from '../../src/services/humanize/audit-report'

describe('Audit Report', () => {
  it('should generate report with correct structure', () => {
    const originalText = 'As an AI language model, I can help you leverage this tool.'
    const humanizedText = 'I can help you use this tool.'
    const report = generateAuditReport({ originalText, humanizedText, platform: 'twitter' })

    expect(report.issuesFound.length).toBeGreaterThan(0)
    expect(report.rewriteSummary).toContain('检测到')
    expect(report.rewriteSummary).toContain('已修复')
    expect(report.secondPassResult.confidence).toBeGreaterThanOrEqual(0)
    expect(report.secondPassResult.confidence).toBeLessThanOrEqual(100)
  })

  it('should mark fixed issues correctly', () => {
    const originalText = 'As an AI language model, I can help.'
    const humanizedText = 'I can help.'
    const report = generateAuditReport({ originalText, humanizedText, platform: 'twitter' })

    const chatbotIssue = report.issuesFound.find((i) => i.original.toLowerCase().includes('ai'))
    expect(chatbotIssue?.wasFixed).toBe(true)
  })

  it('should calculate confidence correctly for clean text', () => {
    const originalText = '今天天气不错，我去公园散步。'
    const humanizedText = '今天天气很好，我去公园走了走。'
    const report = generateAuditReport({ originalText, humanizedText, platform: 'twitter' })

    expect(report.secondPassResult.confidence).toBe(100)
    expect(report.secondPassResult.remainingIssues).toBe(0)
  })

  it('should calculate confidence correctly for problematic text', () => {
    const originalText = 'As an AI language model, I can certainly help.'
    const humanizedText = 'As an AI language model, I can certainly help.'
    const report = generateAuditReport({ originalText, humanizedText, platform: 'twitter' })

    expect(report.secondPassResult.confidence).toBeLessThan(100)
    expect(report.secondPassResult.remainingIssues).toBeGreaterThan(0)
  })

  it('should report fidelity changes for paragraph and fact loss', () => {
    const originalText = [
      'We launched v2.3 on 2026-06-13.',
      'Details are at https://example.com/report.',
    ].join('\n\n')
    const humanizedText = 'We launched the new version recently. Details are in the report.'

    const report = generateAuditReport({
      originalText,
      humanizedText,
      platform: 'linkedin',
      rewriteMode: 'light',
    })

    expect(report.fidelity.rewriteMode).toBe('light')
    expect(report.fidelity.paragraphs.original).toBe(2)
    expect(report.fidelity.paragraphs.output).toBe(1)
    expect(report.fidelity.paragraphs.changed).toBe(true)
    expect(report.fidelity.missingFacts).toEqual(expect.arrayContaining(['v2.3', '2026-06-13', 'https://example.com/report']))
  })

  it('should report fallback reason when pipeline used a fallback result', () => {
    const report = generateAuditReport({
      originalText: 'Original text with 42 users.',
      humanizedText: 'Original text with 42 users.',
      platform: 'linkedin',
      rewriteMode: 'light',
      fallbackReason: 'fidelity-check-failed',
    })

    expect(report.fidelity.wasFallback).toBe(true)
    expect(report.fidelity.fallbackReason).toBe('fidelity-check-failed')
  })

  it('should not drop confidence to 0 on strict platforms with few issues', () => {
    const originalText = '首先，A。其次，B。最后，C。'
    const humanizedText = '首先，A。其次，B。最后，C。'
    const report = generateAuditReport({ originalText, humanizedText, platform: 'twitter' })

    expect(report.secondPassResult.confidence).toBeGreaterThan(0)
    expect(report.secondPassResult.confidence).toBeLessThanOrEqual(100)
  })

  it('should not mark issue as fixed when patternId still exists with different text', () => {
    const originalText = '此外，这个方法很有效。'
    const humanizedText = '另外，这个方法很有效。'
    const report = generateAuditReport({ originalText, humanizedText, platform: 'twitter' })

    const connectorIssue = report.issuesFound.find((i) => i.original.includes('此外'))
    expect(connectorIssue?.wasFixed).toBe(false)
  })

  it('should report new issues introduced in secondPass', () => {
    const originalText = '今天天气不错。'
    const humanizedText = '今天天气不错。此外，温度适宜。'
    const report = generateAuditReport({ originalText, humanizedText, platform: 'twitter' })

    expect(report.newIssues.length).toBeGreaterThan(0)
    expect(report.newIssues.some((i) => i.matchedText.includes('此外'))).toBe(true)
  })

  it('should count new issues in remainingIssues (aligned with confidence)', () => {
    const originalText = '今天天气不错。'
    const humanizedText = '今天天气不错。此外，温度适宜。'
    const report = generateAuditReport({ originalText, humanizedText, platform: 'twitter' })

    // firstPass 无问题，但 secondPass 新增 ai-connector-words → remainingIssues 应包含它
    expect(report.secondPassResult.remainingIssues).toBeGreaterThanOrEqual(1)
  })

  it('should include voice quality scores', () => {
    const originalText = '首先，A。其次，B。最后，C。'
    const humanizedText = 'A。B。C。'
    const report = generateAuditReport({ originalText, humanizedText, platform: 'twitter' })

    expect(report.voiceQuality).toBeDefined()
    expect(report.voiceQuality.rhythm).toBeGreaterThanOrEqual(0)
    expect(report.voiceQuality.rhythm).toBeLessThanOrEqual(100)
    expect(report.voiceQuality.directness).toBeGreaterThanOrEqual(0)
    expect(report.voiceQuality.authenticity).toBeGreaterThanOrEqual(0)
    expect(report.voiceQuality.conciseness).toBeGreaterThanOrEqual(0)
  })

  it('should count issues introduced by the rewrite, not just unfixed originals', () => {
    // 原文无 AI 痕迹；改写文引入 chatbot disclaimer —— 属于"新引入"而非"未修复"
    const originalText = '今天天气不错，我去公园散步。'
    const humanizedText = 'As an AI language model, I can help you leverage this tool.'

    const report = generateAuditReport({ originalText, humanizedText, platform: 'twitter' })

    expect(report.secondPassResult.introducedIssues).toBeGreaterThan(0)
    expect(report.secondPassResult.remainingIssues).toBe(report.secondPassResult.introducedIssues)
    expect(report.secondPassResult.confidence).toBeLessThan(100)
  })

  it('should report zero introduced issues when rewrite stays clean', () => {
    const originalText = 'As an AI language model, I can help you leverage this tool.'
    const humanizedText = 'I can help you use this tool.'

    const report = generateAuditReport({ originalText, humanizedText, platform: 'twitter' })

    expect(report.secondPassResult.introducedIssues).toBe(0)
    expect(report.secondPassResult.remainingIssues).toBe(0)
    expect(report.secondPassResult.confidence).toBe(100)
  })
})
