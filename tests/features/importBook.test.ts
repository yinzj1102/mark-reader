import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { DB_NAME, closeDb, getBook, listBooks } from '../../src/core/db'
import { BookImportError } from '../../src/core/errors'
import { importBookFile } from '../../src/features/library/importBook'
import { inspectBook } from '../../src/features/reader/engine'

// 导入流程只依赖 engine 的 inspectBook 契约，不需要真的解析 EPUB。
vi.mock('../../src/features/reader/engine', () => ({
  inspectBook: vi.fn(),
}))

const inspectMock = vi.mocked(inspectBook)

function makeFile(text = 'fake epub bytes', name = '测试书.epub'): File {
  return new File([new TextEncoder().encode(text)], name, {
    type: 'application/epub+zip',
    lastModified: 1_700_000_000_000,
  })
}

function deleteDatabase(): Promise<void> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.deleteDatabase(DB_NAME)
    request.onsuccess = () => resolve()
    request.onerror = () => reject(request.error)
    request.onblocked = () => resolve()
  })
}

function stubStorage(storage: unknown): void {
  Object.defineProperty(globalThis.navigator, 'storage', {
    value: storage,
    configurable: true,
  })
}

afterEach(() => {
  stubStorage(undefined)
})

beforeEach(async () => {
  await closeDb()
  await deleteDatabase()
  inspectMock.mockReset()
  inspectMock.mockResolvedValue({ title: '三体', author: '刘慈欣' })
})

describe('importBookFile', () => {
  it('解析元数据后写入书库', async () => {
    const result = await importBookFile(makeFile())

    expect(result.status).toBe('imported')
    const books = await listBooks()
    expect(books).toHaveLength(1)
    expect(books[0]).toMatchObject({ title: '三体', author: '刘慈欣' })
    expect(books[0]?.file).toBeInstanceOf(Blob)
  })

  it('重复导入同一文件不产生副本，也不再解析一次', async () => {
    const file = makeFile()
    const first = await importBookFile(file)
    const second = await importBookFile(file)

    expect(first.status).toBe('imported')
    expect(second.status).toBe('duplicate')
    expect(second.book.id).toBe(first.book.id)
    expect(await listBooks()).toHaveLength(1)
    expect(inspectMock).toHaveBeenCalledTimes(1)
  })

  it('解析失败时抛出原始错误，且书库不被污染', async () => {
    inspectMock.mockRejectedValue(new BookImportError('NOT_EPUB'))

    await expect(importBookFile(makeFile())).rejects.toBeInstanceOf(BookImportError)
    expect(await listBooks()).toHaveLength(0)
  })

  it('缺少作者时回退为「佚名」', async () => {
    inspectMock.mockResolvedValue({ title: '无名之书', author: '' })
    await importBookFile(makeFile())
    const [book] = await listBooks()
    expect(book?.author).toBe('佚名')
  })

  it('元数据没有标题时用文件名兜底', async () => {
    inspectMock.mockResolvedValue({ title: '', author: '某人' })
    await importBookFile(makeFile('x', '我的书.epub'))
    const [book] = await listBooks()
    expect(book?.title).toBe('我的书')
  })

  it('写入的是可独立读取的 Blob，且记录文件大小', async () => {
    const file = makeFile('1234567890')
    const result = await importBookFile(file)
    const stored = await getBook(result.book.id)

    expect(stored?.fileSize).toBe(file.size)
    expect(await stored?.file.text()).toBe('1234567890')
  })
})

describe('importBookFile — 存储容量', () => {
  it('可用空间不足时直接拒绝，且不解析文件', async () => {
    stubStorage({ estimate: vi.fn(async () => ({ usage: 990, quota: 1000 })) })

    await expect(importBookFile(makeFile())).rejects.toMatchObject({
      name: 'BookImportError',
      code: 'STORAGE',
    })
    expect(inspectMock).not.toHaveBeenCalled()
    expect(await listBooks()).toHaveLength(0)
  })

  it('可用空间充足时正常导入', async () => {
    stubStorage({ estimate: vi.fn(async () => ({ usage: 0, quota: 1024 * 1024 * 1024 })) })

    const result = await importBookFile(makeFile())
    expect(result.status).toBe('imported')
  })

  it('首次导入成功后申请持久化存储', async () => {
    const persist = vi.fn(async () => true)
    stubStorage({ persist })

    await importBookFile(makeFile())
    expect(persist).toHaveBeenCalledTimes(1)
  })

  it('重复导入不再重复申请持久化', async () => {
    const persist = vi.fn(async () => true)
    stubStorage({ persist })
    const file = makeFile()

    await importBookFile(file)
    await importBookFile(file)
    expect(persist).toHaveBeenCalledTimes(1)
  })
})
