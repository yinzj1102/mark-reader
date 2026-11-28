import { useCallback, useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { deleteBook, listBooks } from '../core/db'
import { messageOf } from '../core/errors'
import { formatBytes } from '../core/storage'
import type { Book } from '../core/types'
import { LARGE_BOOK_BYTES, importBookFile } from '../features/library/importBook'
import { useInstallPrompt } from '../features/pwa/useInstallPrompt'
import { CoverImage, Notice } from '../ui/components'

export default function LibraryPage() {
  const navigate = useNavigate()
  const inputRef = useRef<HTMLInputElement>(null)
  const { canInstall, install } = useInstallPrompt()
  const [books, setBooks] = useState<Book[]>([])
  const [loading, setLoading] = useState(true)
  const [notice, setNotice] = useState<string | null>(null)
  const [dragging, setDragging] = useState(false)
  const [importing, setImporting] = useState(false)

  const refresh = useCallback(async () => {
    setBooks(await listBooks())
  }, [])

  useEffect(() => {
    void refresh().finally(() => setLoading(false))
  }, [refresh])

  const handleFiles = useCallback(
    async (files: File[]) => {
      if (files.length === 0) return
      setImporting(true)
      const messages: string[] = []
      for (const file of files) {
        try {
          const result = await importBookFile(file)
          if (result.status === 'duplicate') {
            messages.push(`《${result.book.title}》已在书库中`)
          } else if (result.book.fileSize > LARGE_BOOK_BYTES) {
            messages.push(
              `已导入《${result.book.title}》（${formatBytes(result.book.fileSize)}），首次打开可能需要几秒`,
            )
          } else {
            messages.push(`已导入《${result.book.title}》`)
          }
        } catch (error) {
          messages.push(`${file.name}：${messageOf(error)}`)
        }
      }
      setNotice(messages.join('；'))
      setImporting(false)
      await refresh()
    },
    [refresh],
  )

  const handleDelete = useCallback(
    async (book: Book) => {
      if (!window.confirm(`确定从书库移除《${book.title}》吗？`)) return
      await deleteBook(book.id)
      setNotice(`已移除《${book.title}》`)
      await refresh()
    },
    [refresh],
  )

  return (
    <div className="page">
      <header className="topbar">
        <h1 className="topbar__title">马克阅读</h1>
        <div className="topbar__spacer" />
        {canInstall ? (
          <button type="button" className="btn" onClick={() => void install()}>
            安装到桌面
          </button>
        ) : null}
        <button
          type="button"
          className="btn btn--primary"
          onClick={() => inputRef.current?.click()}
          disabled={importing}
        >
          {importing ? '导入中…' : '导入 EPUB'}
        </button>
        <input
          ref={inputRef}
          type="file"
          accept=".epub,application/epub+zip"
          multiple
          hidden
          onChange={(event) => {
            const files = Array.from(event.target.files ?? [])
            event.target.value = ''
            void handleFiles(files)
          }}
        />
      </header>

      {notice ? <Notice>{notice}</Notice> : null}

      <main className="library">
        <div
          className={`dropzone${dragging ? ' dropzone--active' : ''}`}
          onDragOver={(event) => {
            event.preventDefault()
            setDragging(true)
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={(event) => {
            event.preventDefault()
            setDragging(false)
            void handleFiles(Array.from(event.dataTransfer.files))
          }}
        >
          <div>把 EPUB 文件拖到这里</div>
          <div className="dropzone__hint">支持多选，也可以点右上角「导入 EPUB」</div>
        </div>

        {loading ? (
          <div className="empty">正在打开书库…</div>
        ) : books.length === 0 ? (
          <div className="empty">
            <p className="empty__title">书库还是空的</p>
            <p>导入第一本 EPUB 就可以开始阅读了</p>
          </div>
        ) : (
          <ul className="grid">
            {books.map((book) => (
              <li className="card" key={book.id}>
                <button
                  type="button"
                  className="card__cover-button"
                  onClick={() => navigate(`/read/${book.id}`)}
                  aria-label={`阅读《${book.title}》`}
                >
                  <CoverImage cover={book.cover} title={book.title} />
                </button>
                <div className="card__meta">
                  <p className="card__title">{book.title}</p>
                  <p className="card__author">{book.author}</p>
                </div>
                <div className="card__actions">
                  <button
                    type="button"
                    className="btn btn--ghost"
                    onClick={() => void handleDelete(book)}
                  >
                    移除
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </main>
    </div>
  )
}
