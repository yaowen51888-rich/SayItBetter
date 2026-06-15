import { HumanizeInput, RewriteMode } from '../../shared/types'

export interface FidelityValidationResult {
  valid: boolean
  paragraphCountValid: boolean
  lengthRatio: number
  missingFacts: string[]
}

const DEFAULT_REWRITE_MODE: RewriteMode = 'light'

const MIN_LENGTH_RATIO_BY_MODE: Record<RewriteMode, number> = {
  light: 0.85,
  platform: 0.7,
  deep: 0.5,
}

export function getRewriteMode(input: HumanizeInput): RewriteMode {
  return input.rewriteMode ?? DEFAULT_REWRITE_MODE
}

export function validateFidelity(
  output: string,
  originalText: string,
  mode: RewriteMode = DEFAULT_REWRITE_MODE,
): FidelityValidationResult {
  const paragraphCountValid = validateParagraphBoundary(output, originalText, mode)
  const lengthRatio = originalText.length === 0 ? 1 : output.length / originalText.length
  const missingFacts = extractProtectedFacts(originalText)
    .filter((fact) => !containsFact(output, fact))

  const valid =
    paragraphCountValid &&
    lengthRatio >= MIN_LENGTH_RATIO_BY_MODE[mode] &&
    missingFacts.length === 0

  return {
    valid,
    paragraphCountValid,
    lengthRatio,
    missingFacts,
  }
}

function validateParagraphBoundary(
  output: string,
  originalText: string,
  mode: RewriteMode,
): boolean {
  if (mode === 'deep') return true

  const originalCount = countParagraphs(originalText)
  const outputCount = countParagraphs(output)

  if (originalCount <= 1) return true
  if (mode === 'light') return outputCount === originalCount

  return outputCount >= Math.ceil(originalCount * 0.7)
}

function countParagraphs(text: string): number {
  return text
    .split(/\n\s*\n/)
    .filter((paragraph) => paragraph.trim().length > 0)
    .length
}

function extractProtectedFacts(text: string): string[] {
  const patterns = [
    /https?:\/\/[^\s)]+/gi,
    /\b[A-Z][A-Za-z0-9]*(?:[A-Z][a-z0-9]+)+\b/g,
    /\b[A-Z]{2,}(?:-[A-Z0-9]+)*\b/g,
    /\b[A-Za-z]?\d+(?:\.\d+){1,}\b/g,
    /\b\d{4}-\d{1,2}-\d{1,2}\b/g,
    /\b\d+(?:\.\d+)?%/g,
    /\b\d+(?:\.\d+)?\b/g,
  ]

  const facts = new Set<string>()
  for (const pattern of patterns) {
    let match: RegExpExecArray | null
    while ((match = pattern.exec(text)) !== null) {
      facts.add(trimTrailingPunctuation(match[0]))
      if (match[0].length === 0) {
        pattern.lastIndex = match.index + 1
      }
    }
  }

  return [...facts].filter((fact) => fact.length > 0)
}

function trimTrailingPunctuation(text: string): string {
  return text.replace(/[.,;:!?，。；：！？]+$/g, '')
}

function containsFact(text: string, fact: string): boolean {
  return text.toLowerCase().includes(fact.toLowerCase())
}
