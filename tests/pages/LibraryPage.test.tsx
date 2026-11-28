import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import LibraryPage from '../../src/pages/LibraryPage'
import { listBooks } from '../../src/core/db'

vi.mock('../../src/core/db', () => ({
  listBooks: vi.fn(),
  deleteBook: vi.fn(),
}))

vi.mock('../../src/features/library/importBook', () => ({
  importBookFile: vi.fn(),
}))

const listBooksMock = vi.mocked(listBooks)

function renderPage() {
  return render(
    <MemoryRouter>
      <LibraryPage />
    </MemoryRouter>,
  )
}

beforeEach(() => {
  listBooksMock.mockReset()
})

describe('LibraryPage', () => {
  it('书库为空时显示空状态与导入入口', async () => {
    listBooksMock.mockResolvedValue([])
    renderPage()

    expect(await screen.findByText('书库还是空的')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: '导入 EPUB' })).toBeInTheDocument()
  })

  it('有书时渲染封面按钮、书名与作者', async () => {
    listBooksMock.mockResolvedValue([
      {
        id: 'b1',
        title: '三体',
        author: '刘慈欣',
        file: new Blob(['x']),
        fileSize: 1,
        addedAt: 1,
      },
    ])
    const { container } = renderPage()

    await screen.findByRole('button', { name: '阅读《三体》' })
    expect(container.querySelector('.card__title')?.textContent).toBe('三体')
    expect(container.querySelector('.card__author')?.textContent).toBe('刘慈欣')
  })

  it('没有封面时用书名首字占位，而不是空白', async () => {
    listBooksMock.mockResolvedValue([
      {
        id: 'b2',
        title: '平凡的世界',
        author: '路遥',
        file: new Blob(['x']),
        fileSize: 1,
        addedAt: 1,
      },
    ])
    const { container } = renderPage()

    await screen.findByRole('button', { name: '阅读《平凡的世界》' })
    const placeholder = container.querySelector('.cover--placeholder')
    expect(placeholder).not.toBeNull()
    expect(placeholder?.textContent).toBe('平凡')
  })
})
