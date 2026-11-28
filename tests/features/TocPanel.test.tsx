import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { TocPanel } from '../../src/features/reader/TocPanel'
import type { TocItem } from '../../src/core/types'

const toc: TocItem[] = [
  {
    label: '第一章 开始',
    href: 'text/ch1.xhtml',
    children: [{ label: '1.1 小节', href: 'text/ch1.xhtml#sec1' }],
  },
  { label: '第二章 继续', href: 'text/ch2.xhtml' },
]

describe('TocPanel', () => {
  it('渲染目录标题与嵌套层级', () => {
    render(<TocPanel toc={toc} onSelect={vi.fn()} onClose={vi.fn()} />)

    expect(screen.getByRole('dialog', { name: '目录' })).toBeInTheDocument()
    expect(screen.getByText('第一章 开始')).toBeInTheDocument()
    expect(screen.getByText('1.1 小节')).toBeInTheDocument()
    expect(screen.getByText('第二章 继续')).toBeInTheDocument()
  })

  it('点击条目回传 href', () => {
    const onSelect = vi.fn()
    render(<TocPanel toc={toc} onSelect={onSelect} onClose={vi.fn()} />)

    fireEvent.click(screen.getByText('第二章 继续'))
    expect(onSelect).toHaveBeenCalledWith('text/ch2.xhtml')
  })

  it('高亮当前章节', () => {
    render(
      <TocPanel toc={toc} currentLabel="1.1 小节" onSelect={vi.fn()} onClose={vi.fn()} />,
    )
    expect(screen.getByText('1.1 小节')).toHaveClass('toc__item--active')
    expect(screen.getByText('第二章 继续')).not.toHaveClass('toc__item--active')
  })

  it('按 Esc 关闭', () => {
    const onClose = vi.fn()
    render(<TocPanel toc={toc} onSelect={vi.fn()} onClose={onClose} />)

    fireEvent.keyDown(window, { key: 'Escape' })
    expect(onClose).toHaveBeenCalledTimes(1)
  })

  it('点遮罩关闭', () => {
    const onClose = vi.fn()
    const { container } = render(<TocPanel toc={toc} onSelect={vi.fn()} onClose={onClose} />)

    const backdrop = container.querySelector('.toc__backdrop')
    expect(backdrop).not.toBeNull()
    fireEvent.click(backdrop as Element)
    expect(onClose).toHaveBeenCalledTimes(1)
  })

  it('没有目录时给出说明而不是空白', () => {
    render(<TocPanel toc={[]} onSelect={vi.fn()} onClose={vi.fn()} />)
    expect(screen.getByText('这本书没有提供目录')).toBeInTheDocument()
  })
})
