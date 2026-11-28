import { fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import LibraryPage from '../../src/pages/LibraryPage'
import { listBooks } from '../../src/core/db'
import { importBookFile } from '../../src/features/library/importBook'

vi.mock('../../src/core/db', () => ({
  listBooks: vi.fn(),
  deleteBook: vi.fn(),
}))

vi.mock('../../src/features/library/importBook', () => ({
  importBookFile: vi.fn(),
  LARGE_BOOK_BYTES: 50 * 1024 * 1024,
}))

const listBooksMock = vi.mocked(listBooks)
const importMock = vi.mocked(importBookFile)

function renderPage() {
  return render(
    <MemoryRouter>
      <LibraryPage />
    </MemoryRouter>,
  )
}

function makeEpubFile(name = 'test.epub'): File {
  return new File([new Uint8Array([1, 2, 3])], name, { type: 'application/epub+zip' })
}

const sampleBook = {
  id: 'b1',
  title: '三体',
  author: '刘慈欣',
  file: new Blob(['x']),
  fileSize: 1,
  addedAt: 1,
}

beforeEach(() => {
  listBooksMock.mockReset()
  importMock.mockReset()
  listBooksMock.mockResolvedValue([])
})

describe('LibraryPage', () => {
  it('书库为空时显示空状态与导入入口', async () => {
    renderPage()

    expect(await screen.findByText('书库还是空的')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: '导入 EPUB' })).toBeInTheDocument()
  })

  it('有书时渲染封面按钮、书名与作者', async () => {
    listBooksMock.mockResolvedValue([sampleBook])
    const { container } = renderPage()

    await screen.findByRole('button', { name: '阅读《三体》' })
    expect(container.querySelector('.card__title')?.textContent).toBe('三体')
    expect(container.querySelector('.card__author')?.textContent).toBe('刘慈欣')
  })

  it('没有封面时用书名首字占位，而不是空白', async () => {
    listBooksMock.mockResolvedValue([{ ...sampleBook, title: '平凡的世界', author: '路遥' }])
    const { container } = renderPage()

    await screen.findByRole('button', { name: '阅读《平凡的世界》' })
    const placeholder = container.querySelector('.cover--placeholder')
    expect(placeholder).not.toBeNull()
    expect(placeholder?.textContent).toBe('平凡')
  })
})

describe('LibraryPage — 导入反馈', () => {
  function dropFile(container: HTMLElement, file: File) {
    const zone = container.querySelector('.dropzone')
    expect(zone).not.toBeNull()
    fireEvent.drop(zone as Element, { dataTransfer: { files: [file] } })
  }

  it('导入成功提示书名', async () => {
    importMock.mockResolvedValue({ status: 'imported', book: sampleBook })
    const { container } = renderPage()
    await screen.findByText('书库还是空的')

    dropFile(container, makeEpubFile())

    expect(await screen.findByText('已导入《三体》')).toBeInTheDocument()
  })

  it('重复导入提示已在书库', async () => {
    importMock.mockResolvedValue({ status: 'duplicate', book: sampleBook })
    const { container } = renderPage()
    await screen.findByText('书库还是空的')

    dropFile(container, makeEpubFile())

    expect(await screen.findByText('《三体》已在书库中')).toBeInTheDocument()
  })

  it('大文件提示体积与首次打开的耗时预期', async () => {
    importMock.mockResolvedValue({
      status: 'imported',
      book: { ...sampleBook, fileSize: 60 * 1024 * 1024 },
    })
    const { container } = renderPage()
    await screen.findByText('书库还是空的')

    dropFile(container, makeEpubFile('big.epub'))

    expect(await screen.findByText(/60\.0 MB.*首次打开可能需要几秒/)).toBeInTheDocument()
  })

  it('导入失败时展示可读的错误信息', async () => {
    importMock.mockRejectedValue(new Error('这不是一个有效的 EPUB 文件'))
    const { container } = renderPage()
    await screen.findByText('书库还是空的')

    dropFile(container, makeEpubFile('bad.epub'))

    expect(await screen.findByText(/bad\.epub.*有效的 EPUB/)).toBeInTheDocument()
  })
})
