import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import ReaderPage from '../../src/pages/ReaderPage'
import { getBook } from '../../src/core/db'
import { createReaderEngine, type ReaderEngine } from '../../src/features/reader/engine'

vi.mock('../../src/core/db', () => ({
  getBook: vi.fn(),
}))

// 引擎在 ReaderPage 里是动态 import 的，vi.mock 同样会拦截
vi.mock('../../src/features/reader/engine', () => ({
  createReaderEngine: vi.fn(),
}))

const getBookMock = vi.mocked(getBook)
const createEngineMock = vi.mocked(createReaderEngine)

interface EngineSpies {
  engine: ReaderEngine
  open: ReturnType<typeof vi.fn>
  next: ReturnType<typeof vi.fn>
  prev: ReturnType<typeof vi.fn>
  destroy: ReturnType<typeof vi.fn>
}

function installEngine(overrides: { open?: () => Promise<{ toc: []; title: string }> } = {}): EngineSpies {
  const open = vi.fn(overrides.open ?? (async () => ({ toc: [] as [], title: '三体' })))
  const next = vi.fn(async () => {})
  const prev = vi.fn(async () => {})
  const destroy = vi.fn()
  const engine = {
    open,
    display: vi.fn(),
    next,
    prev,
    applySettings: vi.fn(),
    currentLocation: () => null,
    onLocationChange: vi.fn(() => () => {}),
    destroy,
  } as unknown as ReaderEngine

  createEngineMock.mockReturnValue(engine)
  return { engine, open, next, prev, destroy }
}

function renderReader(bookId = 'b1') {
  return render(
    <MemoryRouter initialEntries={[`/read/${bookId}`]}>
      <Routes>
        <Route path="/read/:bookId" element={<ReaderPage />} />
      </Routes>
    </MemoryRouter>,
  )
}

const book = {
  id: 'b1',
  title: '三体',
  author: '刘慈欣',
  file: new Blob(['x']),
  fileSize: 1,
  addedAt: 1,
}

beforeEach(() => {
  getBookMock.mockReset()
  createEngineMock.mockReset()
  getBookMock.mockResolvedValue(book)
})

describe('ReaderPage', () => {
  it('打开后显示书名并提供翻页按钮', async () => {
    installEngine()
    renderReader()

    expect(await screen.findByRole('button', { name: '下一页' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: '上一页' })).toBeInTheDocument()
    expect(screen.getByText('三体')).toBeInTheDocument()
  })

  it('点击右侧翻页区调用 engine.next', async () => {
    const { next } = installEngine()
    renderReader()

    fireEvent.click(await screen.findByRole('button', { name: '下一页' }))
    await waitFor(() => expect(next).toHaveBeenCalledTimes(1))
  })

  it('方向键可以前后翻页', async () => {
    const { next, prev } = installEngine()
    renderReader()

    await screen.findByRole('button', { name: '下一页' })
    fireEvent.keyDown(window, { key: 'ArrowRight' })
    fireEvent.keyDown(window, { key: 'ArrowLeft' })

    await waitFor(() => expect(next).toHaveBeenCalledTimes(1))
    expect(prev).toHaveBeenCalledTimes(1)
  })

  it('书不存在时给出提示，且不创建渲染引擎', async () => {
    getBookMock.mockResolvedValue(undefined)
    renderReader('missing')

    expect(await screen.findByText(/这本书不在书库里/)).toBeInTheDocument()
    expect(createEngineMock).not.toHaveBeenCalled()
  })

  it('打开失败时显示可读的错误，而不是空白', async () => {
    installEngine({
      open: async () => {
        throw new Error('不是有效的 EPUB')
      },
    })
    renderReader()

    expect(await screen.findByText('不是有效的 EPUB')).toBeInTheDocument()
  })

  it('卸载时销毁引擎，避免 iframe 与监听器泄漏', async () => {
    const { destroy } = installEngine()
    const { unmount } = renderReader()

    await screen.findByRole('button', { name: '下一页' })
    unmount()

    expect(destroy).toHaveBeenCalled()
  })
})
