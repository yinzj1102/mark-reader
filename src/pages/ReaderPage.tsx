import { useEffect, useRef, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { getBook } from '../core/db'
import { messageOf } from '../core/errors'
import type { ReaderEngine } from '../features/reader/engine'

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
  const [location, setLocation] = useState<LocationView | null>(null)
  const [error, setError] = useState('')

  useEffect(() => {
    const container = containerRef.current
    if (!bookId || !container) return

    let disposed = false
    let unsubscribe: (() => void) | null = null

    void (async () => {
      try {
        const book = await getBook(bookId)
        if (disposed) return
        if (!book) {
          setStatus('missing')
          return
        }
        setTitle(book.title)
        // epubjs 体积较大：只有真正要读书时才加载引擎，书库首屏不带它
        const { createReaderEngine } = await import('../features/reader/engine')
        if (disposed) return
        const engine = createReaderEngine()
        engineRef.current = engine
        unsubscribe = engine.onLocationChange((next) => {
          setLocation({
            chapterLabel: next.chapterLabel,
            percentage: next.percentage,
          })
        })
        const opened = await engine.open(book.file, container)
        if (disposed) return
        setTitle(opened.title || book.title)
        setStatus('ready')
      } catch (caught) {
        if (disposed) return
        setError(messageOf(caught))
        setStatus('error')
      }
    })()

    return () => {
      disposed = true
      unsubscribe?.()
      engineRef.current?.destroy()
      engineRef.current = null
    }
  }, [bookId])

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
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
  }, [])

  const percent = location ? Math.round(location.percentage * 100) : null

  return (
    <div className="page reader">
      <header className="topbar">
        <Link className="btn" to="/">
          ← 书库
        </Link>
        <h1 className="topbar__title">{title || '阅读'}</h1>
        <div className="topbar__spacer" />
        {location?.chapterLabel ? (
          <span className="reader__chapter">{location.chapterLabel}</span>
        ) : null}
        {percent !== null ? <span className="reader__percent">{percent}%</span> : null}
      </header>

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
    </div>
  )
}
