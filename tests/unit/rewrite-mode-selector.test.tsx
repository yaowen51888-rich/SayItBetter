import { afterEach, describe, expect, it } from 'vitest'
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import RewriteModeSelector from '../../src/components/RewriteModeSelector'
import { useInputStore } from '../../src/stores/inputStore'

describe('RewriteModeSelector', () => {
  let root: Root | null = null

  afterEach(() => {
    root?.unmount()
    root = null
    document.body.innerHTML = ''
    useInputStore.getState().reset()
  })

  it('updates rewrite mode from the selector', async () => {
    const container = document.createElement('div')
    document.body.appendChild(container)
    root = createRoot(container)

    await act(async () => {
      root!.render(<RewriteModeSelector />)
    })

    const select = container.querySelector('select') as HTMLSelectElement
    select.value = 'platform'
    await act(async () => {
      select.dispatchEvent(new Event('change', { bubbles: true }))
    })

    expect(useInputStore.getState().rewriteMode).toBe('platform')
  })

  it('offers the deep rewrite option', async () => {
    const container = document.createElement('div')
    document.body.appendChild(container)
    root = createRoot(container)

    await act(async () => {
      root!.render(<RewriteModeSelector />)
    })

    const select = container.querySelector('select') as HTMLSelectElement
    const options = Array.from(select.options).map((o) => o.value)
    expect(options).toContain('deep')
  })
})
