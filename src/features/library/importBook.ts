import { BookImportError } from '../../core/errors'
import { getBook, putBook } from '../../core/db'
import { computeBookId } from '../../core/hash'
import { checkQuota, formatBytes, isQuotaExceeded, requestPersistence } from '../../core/storage'
import type { Book } from '../../core/types'

/** 超过这个体积的书写入与首次打开都会明显变慢，导入后提醒用户。 */
export const LARGE_BOOK_BYTES = 50 * 1024 * 1024

export type ImportResult =
  | { status: 'imported'; book: Book }
  | { status: 'duplicate'; book: Book }

/**
 * 导入一本 EPUB。
 * 顺序刻意是「查配额 → 算指纹 → 查重 → 解析元数据 → 落库」：
 * 重复导入一本书时不必付出解析成本，也不必写库。
 *
 * 解析器（epubjs）在这里用动态 import 加载：书库首屏不需要它，
 * 只有真的执行导入时才付出这部分体积。
 */
export async function importBookFile(file: File): Promise<ImportResult> {
  const quota = await checkQuota(file.size)
  if (!quota.ok) {
    throw new BookImportError('STORAGE', `可用空间约 ${formatBytes(quota.available ?? 0)}`)
  }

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

  try {
    await putBook(book)
  } catch (error) {
    // 估算通过但写入时仍然满了：转成用户能看懂的分类错误
    if (isQuotaExceeded(error)) {
      throw new BookImportError('STORAGE', '写入时存储已满')
    }
    throw error
  }

  // 第一次成功导入说明用户打算长期使用，此时申请持久化最有意义
  await requestPersistence()

  return { status: 'imported', book }
}
