import { getBook, putBook } from '../../core/db'
import { computeBookId } from '../../core/hash'
import type { Book } from '../../core/types'

export type ImportResult =
  | { status: 'imported'; book: Book }
  | { status: 'duplicate'; book: Book }

/**
 * 导入一本 EPUB。
 * 顺序刻意是「算指纹 → 查重 → 解析元数据 → 落库」：
 * 重复导入一本书时不必付出解析成本，也不必写库。
 *
 * 解析器（epubjs）在这里用动态 import 加载：书库首屏不需要它，
 * 只有真的执行导入时才付出这部分体积。
 */
export async function importBookFile(file: File): Promise<ImportResult> {
  const bytes = await file.arrayBuffer()
  const id = await computeBookId(bytes, {
    name: file.name,
    size: file.size,
    lastModified: file.lastModified,
  })

  const existing = await getBook(id)
  if (existing) return { status: 'duplicate', book: existing }

  const { inspectBook } = await import('../reader/engine')
  const payload = new Blob([bytes], { type: 'application/epub+zip' })
  const inspection = await inspectBook(payload, { fallbackTitle: file.name })

  const book: Book = {
    id,
    title: inspection.title || file.name.replace(/\.epub$/i, '') || '未命名书籍',
    author: inspection.author || '佚名',
    file: payload,
    fileSize: file.size,
    addedAt: Date.now(),
  }
  if (inspection.cover) book.cover = inspection.cover

  await putBook(book)
  return { status: 'imported', book }
}
