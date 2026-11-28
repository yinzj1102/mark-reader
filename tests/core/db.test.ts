import { beforeEach, describe, expect, it } from 'vitest'
import {
  DB_NAME,
  closeDb,
  deleteBook,
  getBook,
  getProgress,
  getSettings,
  listBooks,
  putBook,
  putProgress,
  putSettings,
} from '../../src/core/db'
import { DEFAULT_SETTINGS, type Book, type Progress } from '../../src/core/types'

function deleteDatabase(): Promise<void> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.deleteDatabase(DB_NAME)
    request.onsuccess = () => resolve()
    request.onerror = () => reject(request.error)
    request.onblocked = () => resolve()
  })
}

function makeBook(overrides: Partial<Book> = {}): Book {
  return {
    id: 'book-1',
    title: '示例书',
    author: '某人',
    file: new Blob(['dummy']),
    fileSize: 5,
    addedAt: 1000,
    ...overrides,
  }
}

beforeEach(async () => {
  await closeDb()
  await deleteDatabase()
})

describe('books', () => {
  it('写入后能按 id 读回', async () => {
    const book = makeBook()
    await putBook(book)
    expect(await getBook(book.id)).toMatchObject({ id: 'book-1', title: '示例书' })
  })

  it('列表按导入时间倒序（最新在前）', async () => {
    await putBook(makeBook({ id: 'old', addedAt: 1000 }))
    await putBook(makeBook({ id: 'new', addedAt: 2000 }))
    const books = await listBooks()
    expect(books.map((book) => book.id)).toEqual(['new', 'old'])
  })

  it('删除书籍时一并删除进度', async () => {
    await putBook(makeBook())
    const progress: Progress = {
      bookId: 'book-1',
      cfi: 'epubcfi(/6/4!/4/2)',
      percentage: 0.3,
      updatedAt: 1,
    }
    await putProgress(progress)
    expect(await getProgress('book-1')).toBeDefined()

    await deleteBook('book-1')
    expect(await getBook('book-1')).toBeUndefined()
    expect(await getProgress('book-1')).toBeUndefined()
  })
})

describe('progress', () => {
  it('同一本书覆盖写入，不做合并', async () => {
    await putProgress({ bookId: 'b', cfi: 'a', percentage: 0.1, updatedAt: 1 })
    await putProgress({ bookId: 'b', cfi: 'b', percentage: 0.5, updatedAt: 2 })
    expect(await getProgress('b')).toMatchObject({ cfi: 'b', percentage: 0.5 })
  })
})

describe('settings', () => {
  it('没有记录时返回默认值', async () => {
    expect(await getSettings()).toEqual(DEFAULT_SETTINGS)
  })

  it('写入后能读回', async () => {
    await putSettings({ theme: 'dark', fontSize: 20, lineHeight: 1.5 })
    expect(await getSettings()).toEqual({ theme: 'dark', fontSize: 20, lineHeight: 1.5 })
  })

  it('返回的是副本，修改结果不会污染默认值', async () => {
    const settings = await getSettings()
    settings.theme = 'dark'
    expect(DEFAULT_SETTINGS.theme).toBe('light')
  })
})
