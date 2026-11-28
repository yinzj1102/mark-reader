import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import ReaderPage from '../../src/pages/ReaderPage'
import { getBook, getProgress, getSettings, putProgress } from '../../src/core/db'
import { DEFAULT_SETTINGS, type ReaderLocation, type TocItem } from '../../src/core/types'
import { createReaderEngine, type ReaderEngine } from '../../src/features/reader/engine'
import { useSettingsStore } from '../../src/features/settings/useSettingsStore'

vi.mock('../../src/core/db', () => ({
  getBook: vi.fn(),
  getProgress: vi.fn(),
  getSettings: vi.fn(),
  putProgress: vi.fn(),
  putSettings: vi.fn(),
}))

// 引擎在 ReaderPage 里是动态 import 的，vi.mock 同样会拦截
vi.mock('../../src/features/reader/engine', () => ({
  createReaderEngine: vi.fn(),
}))

const getBookMock = vi.mocked(getBook)
const getProgressMock = vi.mocked(getProgress)
const getSettingsMock = vi.mocked(getSettings)
const putProgressMock = vi.mocked(putProgress)
const createEngineMock = vi.mocked(createReaderEngine)

const book = {
  id: 'b1',
  title: '三体',
  author: '刘慈欣',
  file: new Blob(['x']),
  fileSize: 1,
  addedAt: 1,
}

const toc: TocItem[] = [
  { label: '第一章 开始', href: 'text/ch1.xhtml' },
  { label: '第二章 继续', href: 'text/ch2.xhtml' },
]

interface EngineOptions {
  toc?: TocItem[]
  title?: string
  resumed?: boolean
  openError?: Error
}

interface EngineSpies {
  open: ReturnType<typeof vi.fn>
  next: ReturnType<typeof vi.fn>
  prev: ReturnType<typeof vi.fn>
  display: ReturnType<typeof vi.fn>
  applySettings: ReturnType<typeof vi.fn>
  destroy: ReturnType<typeof vi.fn>
  emitLocation: (location: ReaderLocation) => void
  emitSwipe: (direction: 'next' | 'prev') => void
}

function installEngine(options: EngineOptions = {}): EngineSpies {
  let emitter: ((location: ReaderLocation) => void) | null = null
  let swipeEmitter: ((direction: 'next' | 'prev') => void) | null = null

  const open = vi.fn(async () => {
    if (options.openError) throw options.openError
    return {
      toc: options.toc ?? [],
      title: options.title ?? '三体',
      resumed: options.resumed ?? true,
    }
  })
  const next = vi.fn(async () => {})
  const prev = vi.fn(async () => {})
  const display = vi.fn(async () => {})
  const applySettings = vi.fn()
  const destroy = vi.fn()

  const engine = {
    open,
    display,
    next,
    prev,
    applySettings,
    currentLocation: () => null,
    onLocationChange: vi.fn((callback: (location: ReaderLocation) => void) => {
      emitter = callback
      return () => {
        emitter = null
      }
    }),
    onSwipe: vi.fn((callback: (direction: 'next' | 'prev') => void) => {
      swipeEmitter = callback
      return () => {
        swipeEmitter = null
      }
    }),
    destroy,
  } as unknown as ReaderEngine

  createEngineMock.mockReturnValue(engine)

  return {
    open,
    next,
    prev,
    display,
    applySettings,
    destroy,
    emitLocation: (location) => emitter?.(location),
    emitSwipe: (direction) => swipeEmitter?.(direction),
  }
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

beforeEach(() => {
  getBookMock.mockReset()
  getProgressMock.mockReset()
  getSettingsMock.mockReset()
  putProgressMock.mockReset()
  createEngineMock.mockReset()

  getBookMock.mockResolvedValue(book)
  getProgressMock.mockResolvedValue(undefined)
  getSettingsMock.mockResolvedValue(DEFAULT_SETTINGS)
  putProgressMock.mockResolvedValue(undefined)
  useSettingsStore.setState({ settings: DEFAULT_SETTINGS, loaded: false })
  delete document.documentElement.dataset.theme
})

describe('ReaderPage — 打开与翻页', () => {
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

  it('内容区左右滑动也能翻页', async () => {
    const { next, prev, emitSwipe } = installEngine()
    renderReader()

    await screen.findByRole('button', { name: '下一页' })
    emitSwipe('next')
    emitSwipe('prev')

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
    installEngine({ openError: new Error('不是有效的 EPUB') })
    renderReader()

    expect(await screen.findByText('不是有效的 EPUB')).toBeInTheDocument()
  })
})

describe('ReaderPage — 位置记忆', () => {
  it('打开时把上次的 CFI 交给引擎', async () => {
    getProgressMock.mockResolvedValue({
      bookId: 'b1',
      cfi: 'epubcfi(/6/4!/4/2/2)',
      percentage: 0.42,
      updatedAt: 1,
    })
    const { open } = installEngine()
    renderReader()

    await screen.findByRole('button', { name: '下一页' })
    expect(open).toHaveBeenCalledWith(
      expect.anything(),
      expect.anything(),
      expect.objectContaining({ initialCfi: 'epubcfi(/6/4!/4/2/2)' }),
    )
  })

  it('位置失效时提示已跳到开头', async () => {
    getProgressMock.mockResolvedValue({
      bookId: 'b1',
      cfi: 'epubcfi(/6/4!/4/2/2)',
      percentage: 0.42,
      updatedAt: 1,
    })
    installEngine({ resumed: false })
    renderReader()

    expect(await screen.findByText(/上次的阅读位置已失效/)).toBeInTheDocument()
  })

  it('首次打开（无历史）不提示', async () => {
    installEngine()
    renderReader()

    await screen.findByRole('button', { name: '下一页' })
    expect(screen.queryByText(/上次的阅读位置已失效/)).toBeNull()
  })

  it('位置变化后写入进度，包含 CFI 与百分比', async () => {
    const { emitLocation } = installEngine()
    renderReader()

    await screen.findByRole('button', { name: '下一页' })
    emitLocation({ cfi: 'epubcfi(/6/6!/4/2)', percentage: 0.5, chapterLabel: '第二章 继续' })

    await waitFor(() => expect(putProgressMock).toHaveBeenCalled())
    expect(putProgressMock).toHaveBeenCalledWith(
      expect.objectContaining({
        bookId: 'b1',
        cfi: 'epubcfi(/6/6!/4/2)',
        percentage: 0.5,
        chapterLabel: '第二章 继续',
      }),
    )
  })

  it('卸载时销毁引擎并落库待写入的进度', async () => {
    const { destroy, emitLocation } = installEngine()
    const { unmount } = renderReader()

    await screen.findByRole('button', { name: '下一页' })
    emitLocation({ cfi: 'epubcfi(/6/6!/4/2)', percentage: 0.5 })
    unmount()

    await waitFor(() => expect(putProgressMock).toHaveBeenCalled())
    expect(destroy).toHaveBeenCalled()
  })
})

describe('ReaderPage — 目录', () => {
  it('有目录时可打开，点击条目跳转并关闭面板', async () => {
    const { display } = installEngine({ toc })
    renderReader()

    fireEvent.click(await screen.findByRole('button', { name: '目录' }))
    expect(screen.getByRole('dialog', { name: '目录' })).toBeInTheDocument()

    fireEvent.click(screen.getByText('第二章 继续'))

    expect(display).toHaveBeenCalledWith('text/ch2.xhtml')
    expect(screen.queryByRole('dialog', { name: '目录' })).toBeNull()
  })

  it('没有目录时按钮禁用', async () => {
    installEngine({ toc: [] })
    renderReader()

    const button = await screen.findByRole('button', { name: '目录' })
    expect(button).toBeDisabled()
  })
})

describe('ReaderPage — 阅读设置', () => {
  it('调整字号后立刻应用到正在阅读的内容', async () => {
    const { applySettings } = installEngine()
    renderReader()

    fireEvent.click(await screen.findByRole('button', { name: '阅读设置' }))
    fireEvent.click(screen.getByRole('button', { name: '大' }))

    await waitFor(() =>
      expect(applySettings).toHaveBeenCalledWith(expect.objectContaining({ fontSize: 20 })),
    )
  })

  it('切换深色主题会作用到文档根节点', async () => {
    installEngine()
    renderReader()

    fireEvent.click(await screen.findByRole('button', { name: '阅读设置' }))
    fireEvent.click(screen.getByRole('button', { name: '深色' }))

    await waitFor(() => expect(document.documentElement.dataset.theme).toBe('dark'))
  })
})
