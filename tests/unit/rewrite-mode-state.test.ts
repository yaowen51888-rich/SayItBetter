import { afterEach, describe, expect, it } from 'vitest'
import { useInputStore } from '../../src/stores/inputStore'
import { useSettingsStore } from '../../src/stores/settingsStore'

describe('Rewrite Mode State', () => {
  afterEach(() => {
    useInputStore.getState().reset()
    useSettingsStore.getState().resetAllSettings()
  })

  it('defaults input rewrite mode to light and allows updates', () => {
    expect(useInputStore.getState().rewriteMode).toBe('light')

    useInputStore.getState().setRewriteMode('deep')

    expect(useInputStore.getState().rewriteMode).toBe('deep')
  })

  it('stores default rewrite mode in generation preferences', () => {
    expect(useSettingsStore.getState().defaultRewriteMode).toBe('light')

    useSettingsStore.getState().setDefaultRewriteMode('platform')

    expect(useSettingsStore.getState().defaultRewriteMode).toBe('platform')
  })

  it('exports default rewrite mode with settings', () => {
    useSettingsStore.getState().setDefaultRewriteMode('deep')

    const exported = JSON.parse(useSettingsStore.getState().exportSettings())

    expect(exported.settings.defaultRewriteMode).toBe('deep')
  })
})
