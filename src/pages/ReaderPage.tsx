import { useEffect, useRef, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { getBook } from '../core/db'
import { messageOf } from '../core/errors'
import type { ReaderEngine } from '../features/reader/engine'

type Status = 'loading' | 'ready' | 'missing' | 'error'

export default function ReaderPage() {
  const { bookId } = useParams<{ bookId: string }>()
  const containerRef = useRef<HTMLDivElement>(null)
  const [status, setStatus] = useState<Status>('loading')
  const [title, setTitle] = useState('')
  const [error, setError] = useState('')

  useEffect(() => {
    const container = containerRef.current
    if (!bookId || !container) return

    let disposed = false
    let engine: ReaderEngine | null = null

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
        engine = createReaderEngine()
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
      engine?.destroy()
      engine = null
    }
  }, [bookId])

  return (
    <div className="page reader">
      <header className="topbar">
        <Link className="btn" to="/">
          ← 书库
        </Link>
        <h1 className="topbar__title">{title || '阅读'}</h1>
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

      <div
        className="reader__canvas"
        ref={containerRef}
        hidden={status === 'missing' || status === 'error'}
      />
    </div>
  )
}
