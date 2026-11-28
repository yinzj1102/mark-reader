import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { SettingsPanel } from '../../src/features/settings/SettingsPanel'
import { DEFAULT_SETTINGS } from '../../src/core/types'

describe('SettingsPanel', () => {
  it('渲染三组设置', () => {
    render(<SettingsPanel settings={DEFAULT_SETTINGS} onChange={vi.fn()} onClose={vi.fn()} />)

    expect(screen.getByRole('dialog', { name: '阅读设置' })).toBeInTheDocument()
    expect(screen.getByText('主题')).toBeInTheDocument()
    expect(screen.getByText('字号')).toBeInTheDocument()
    expect(screen.getByText('行距')).toBeInTheDocument()
  })

  it('标出当前生效的选项', () => {
    render(<SettingsPanel settings={DEFAULT_SETTINGS} onChange={vi.fn()} onClose={vi.fn()} />)

    expect(screen.getByRole('button', { name: '浅色' })).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByRole('button', { name: '深色' })).toHaveAttribute('aria-pressed', 'false')
    expect(screen.getByRole('button', { name: '中' })).toHaveAttribute('aria-pressed', 'true')
  })

  it('切换主题回传补丁', () => {
    const onChange = vi.fn()
    render(<SettingsPanel settings={DEFAULT_SETTINGS} onChange={onChange} onClose={vi.fn()} />)

    fireEvent.click(screen.getByRole('button', { name: '深色' }))
    expect(onChange).toHaveBeenCalledWith({ theme: 'dark' })
  })

  it('调整字号回传补丁', () => {
    const onChange = vi.fn()
    render(<SettingsPanel settings={DEFAULT_SETTINGS} onChange={onChange} onClose={vi.fn()} />)

    fireEvent.click(screen.getByRole('button', { name: '大' }))
    expect(onChange).toHaveBeenCalledWith({ fontSize: 20 })
  })

  it('调整行距回传补丁', () => {
    const onChange = vi.fn()
    render(<SettingsPanel settings={DEFAULT_SETTINGS} onChange={onChange} onClose={vi.fn()} />)

    fireEvent.click(screen.getByRole('button', { name: '松' }))
    expect(onChange).toHaveBeenCalledWith({ lineHeight: 2 })
  })

  it('点遮罩关闭', () => {
    const onClose = vi.fn()
    const { container } = render(
      <SettingsPanel settings={DEFAULT_SETTINGS} onChange={vi.fn()} onClose={onClose} />,
    )

    fireEvent.click(container.querySelector('.settings__backdrop') as Element)
    expect(onClose).toHaveBeenCalledTimes(1)
  })
})
