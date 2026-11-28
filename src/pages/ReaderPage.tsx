import { useEffect, useRef, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { getBook, getProgress, getSettings, putProgress } from '../core/db'
import { messageOf } from '../core/errors'
import { buildProgress, createProgressWriter, type ProgressWriter } from '../core/progress'
import type { TocItem } from '../core/types'
import type { ReaderEngine } from '../features/reader/engine'
import { TocPanel } from '../features/reader/TocPanel'
import { Notice } from '../ui/components'

type Status = 'loading' | 'ready' | 'missing' | 'error'

interface LocationView {
  chapterLabel?: string
  percentage: number
}

export default function ReaderPage() {
  const { bookId } = useParams<{ bookId: string }>()
  const containerRef = useRef<HTMLDivElement>(null)
  const engineRef = useRef<ReaderEngine | null>(null)
  const [status, setStatus] = useState<Status>('loading')
  const [title, setTitle] = useState('')
  const [toc, setToc] = useState<TocItem[]>([])
  const [tocOpen, setTocOpen] = useState(false)
  const [location, setLocation] = useState<LocationView | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [error, setError] = useState('')

  useEffect(() => {
    const container = containerRef.current
    if (!bookId || !container) return

    let disposed = false
    let unsubscribe: (() => void) | null = null
    let writer: ProgressWriter | null = null

    // 切到后台/最小化时立刻落库，避免最后一屏的进度丢掉
    const flushWhenHidden = () => {
      if (document.hidden) void writer?.flush()
    }

    void (async () => {
      try {
        const book = await getBook(bookId)
        if (disposed) return
        if (!book) {
          setStatus('missing')
          return
        }
        setTitle(book.title)

        const [saved, settings] = await Promise.all([getProgress(bookId), getSettings()])
        if (disposed) return

        // epubjs 体积较大：只有真正要读书时才加载引擎，书库首屏不带它
        const { createReaderEngine } = await import('../features/reader/engine')
        if (disposed) return

        const engine = createReaderEngine()
        engineRef.current = engine

        writer = createProgressWriter((progress) => putProgress(progress))
        unsubscribe = engine.onLocationChange((next) => {
          setLocation({ chapterLabel: next.chapterLabel, percentage: next.percentage })
          writer?.push(buildProgress(bookId, next, Date.now()))
        })
        document.addEventListener('visibilitychange', flushWhenHidden)

        const opened = await engine.open(book.file, container, {
          initialCfi: saved?.cfi,
          settings,
        })
        if (disposed) return

        setToc(opened.toc)
        setTitle(opened.title || book.title)
        if (saved?.cfi && !opened.resumed) {
          setNotice('上次的阅读位置已失效，已跳到开头')
        }
        setStatus('ready')
      } catch (caught) {
        if (disposed) return
        setError(messageOf(caught))
        setStatus('error')
      }
    })()

    return () => {
      disposed = true
      document.removeEventListener('visibilitychange', flushWhenHidden)
      unsubscribe?.()
      // 先把待写入的进度落库，再销毁渲染内核
      void writer?.dispose()
      engineRef.current?.destroy()
      engineRef.current = null
    }
  }, [bookId])

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (tocOpen) return
      if (event.key === 'ArrowRight' || event.key === 'PageDown') {
        event.preventDefault()
        void engineRef.current?.next()
      } else if (event.key === 'ArrowLeft' || event.key === 'PageUp') {
        event.preventDefault()
        void engineRef.current?.prev()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [tocOpen])

  const percent = location ? Math.round(location.percentage * 100) : null

  return (
    <div className="page reader">
      <header className="topbar">
        <Link className="btn" to="/">
          ← 书库
        </Link>
        <h1 className="topbar__title">{title || '阅读'}</h1>
        <button
          type="button"
          className="btn"
          onClick={() => setTocOpen(true)}
          disabled={toc.length === 0 || status !== 'ready'}
        >
          目录
        </button>
        <div className="topbar__spacer" />
        {location?.chapterLabel ? (
          <span className="reader__chapter">{location.chapterLabel}</span>
        ) : null}
        {percent !== null ? <span className="reader__percent">{percent}%</span> : null}
      </header>

      {notice ? <Notice>{notice}</Notice> : null}

      {status === 'loading' ? <div className="reader__status">正在打开…</div> : null}
      {status === 'missing' ? (
        <div className="reader__status">
          <p>这本书不在书库里，可能已被移除。</p>
        </div>
      ) : null}
      {status === 'error' ? (
        <div className="reader__status">
          <p className="reader__error">{error}</p>
        </div>
      ) : null}

      <div className="reader__stage">
        <div
          className="reader__canvas"
          ref={containerRef}
          hidden={status === 'missing' || status === 'error'}
        />

        {status === 'ready' ? (
          <>
            <button
              type="button"
              className="reader__nav reader__nav--prev"
              aria-label="上一页"
              onClick={() => void engineRef.current?.prev()}
            >
              ‹
            </button>
            <button
              type="button"
              className="reader__nav reader__nav--next"
              aria-label="下一页"
              onClick={() => void engineRef.current?.next()}
            >
              ›
            </button>
          </>
        ) : null}
      </div>

      {tocOpen ? (
        <TocPanel
          toc={toc}
          currentLabel={location?.chapterLabel}
          onSelect={(href) => {
            setTocOpen(false)
            void engineRef.current?.display(href)
          }}
          onClose={() => setTocOpen(false)}
        />
      ) : null}
    </div>
  )
}
