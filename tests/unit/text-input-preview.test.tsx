import { afterEach, describe, expect, it } from 'vitest'
import { createRoot, type Root } from 'react-dom/client'
import { act } from 'react'
import TextInput from '../../src/components/TextInput'
import { useInputStore } from '../../src/stores/inputStore'

describe('Markdown 输入预览', () => {
  let root: Root | null = null

  afterEach(() => {
    root?.unmount()
    root = null
    document.body.innerHTML = ''
    useInputStore.getState().reset()
  })

  it('预览区域固定高度并在内容过长时内部滚动', async () => {
    useInputStore.getState().setText(`# 标题\n\n${'很长的正文\n\n'.repeat(80)}`)
    const container = document.createElement('div')
    document.body.appendChild(container)
    root = createRoot(container)

    await act(async () => {
      root!.render(<TextInput />)
    })

    await act(async () => {
      container.querySelectorAll('button')[1].dispatchEvent(
        new MouseEvent('click', { bubbles: true })
      )
    })

    const previewScroller = container.querySelector('.prose')?.parentElement
    expect(previewScroller?.className).toContain('h-[320px]')
    expect(previewScroller?.className).toContain('overflow-y-auto')
  })
})
