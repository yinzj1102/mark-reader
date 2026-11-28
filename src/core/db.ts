import { openDB, type DBSchema, type IDBPDatabase } from 'idb'
import { DEFAULT_SETTINGS, type Book, type Progress, type ReaderSettings } from './types'

export const DB_NAME = 'mark-reader'
export const DB_VERSION = 1
const SETTINGS_KEY = 'reader'

interface SettingsRecord {
  key: string
  value: ReaderSettings
}

interface MarkReaderDB extends DBSchema {
  books: {
    key: string
    value: Book
    indexes: { 'by-addedAt': number }
  }
  progress: {
    key: string
    value: Progress
  }
  settings: {
    key: string
    value: SettingsRecord
  }
}

let dbPromise: Promise<IDBPDatabase<MarkReaderDB>> | null = null

function getDb(): Promise<IDBPDatabase<MarkReaderDB>> {
  if (!dbPromise) {
    dbPromise = openDB<MarkReaderDB>(DB_NAME, DB_VERSION, {
      upgrade(db) {
        const books = db.createObjectStore('books', { keyPath: 'id' })
        books.createIndex('by-addedAt', 'addedAt')
        db.createObjectStore('progress', { keyPath: 'bookId' })
        db.createObjectStore('settings', { keyPath: 'key' })
      },
    })
  }
  return dbPromise
}

/** 最近导入的排在最前。 */
export async function listBooks(): Promise<Book[]> {
  const db = await getDb()
  const books = await db.getAllFromIndex('books', 'by-addedAt')
  return books.reverse()
}

export async function getBook(id: string): Promise<Book | undefined> {
  const db = await getDb()
  return db.get('books', id)
}

export async function putBook(book: Book): Promise<void> {
  const db = await getDb()
  await db.put('books', book)
}

/** 删书时一并删掉它的进度，避免留下孤儿记录。 */
export async function deleteBook(id: string): Promise<void> {
  const db = await getDb()
  const tx = db.transaction(['books', 'progress'], 'readwrite')
  await tx.objectStore('books').delete(id)
  await tx.objectStore('progress').delete(id)
  await tx.done
}

export async function getProgress(bookId: string): Promise<Progress | undefined> {
  const db = await getDb()
  return db.get('progress', bookId)
}

export async function putProgress(progress: Progress): Promise<void> {
  const db = await getDb()
  await db.put('progress', progress)
}

export async function getSettings(): Promise<ReaderSettings> {
  const db = await getDb()
  const record = await db.get('settings', SETTINGS_KEY)
  return record ? record.value : { ...DEFAULT_SETTINGS }
}

export async function putSettings(settings: ReaderSettings): Promise<void> {
  const db = await getDb()
  await db.put('settings', { key: SETTINGS_KEY, value: settings })
}

/** 仅测试与热重载使用。 */
export async function closeDb(): Promise<void> {
  if (!dbPromise) return
  const db = await dbPromise
  db.close()
  dbPromise = null
}
