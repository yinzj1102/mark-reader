import ePub from 'epubjs'
import { BookImportError } from '../../core/errors'
import { clampPercentage } from '../../core/progress'
import { findChapterLabel } from '../../core/toc'
import { DEFAULT_SETTINGS, type ReaderLocation, type ReaderSettings, type TocItem } from '../../core/types'

/**
 * 内核适配层。全项目只有这个文件允许 import 'epubjs'。
 * 对外接口刻意不暴露 epubjs 的任何类型，将来换内核时上层零改动。
 */

/** 200MB：既是性能边界，也是解压炸弹的第一道闸。 */
export const MAX_FILE_BYTES = 200 * 1024 * 1024

const CONTENT_CSP =
  "default-src 'none'; img-src data: blob:; style-src 'unsafe-inline'; font-src data:"

export interface BookInspection {
  title: string
  author: string
  cover?: Blob
}

export interface OpenResult {
  toc: TocItem[]
  title: string
}

export interface ReaderEngine {
  open(
    file: Blob,
    container: HTMLElement,
    options?: { initialCfi?: string; settings?: ReaderSettings },
  ): Promise<OpenResult>
  display(cfi: string): Promise<void>
  next(): Promise<void>
  prev(): Promise<void>
  applySettings(settings: ReaderSettings): void
  currentLocation(): ReaderLocation | null
  onLocationChange(listener: (location: ReaderLocation) => void): () => void
  destroy(): void
}

/* ---------- epubjs 的最小类型表面（该库无官方类型） ---------- */

interface EpubContents {
  document?: Document
}

interface EpubLocationEvent {
  start?: {
    index?: number
    href?: string
    cfi?: string
  }
}

interface EpubNavItem {
  label?: string
  href?: string
  subitems?: EpubNavItem[]
}

interface EpubRendition {
  display(target?: string): Promise<void>
  next(): Promise<void>
  prev(): Promise<void>
  destroy(): void
  on(event: string, callback: (payload: EpubLocationEvent) => void): void
  themes: {
    default(rules: Record<string, Record<string, string>>): void
    override(name: string, value: string, priority?: boolean): void
    fontSize(size: string): void
  }
  hooks: {
    content: {
      register(callback: (contents: EpubContents) => void): void
    }
  }
}

interface EpubBook {
  ready: Promise<unknown>
  loaded: {
    metadata: Promise<{ title?: string; creator?: string }>
    navigation: Promise<{ toc?: EpubNavItem[] }>
  }
  spine: { length: number }
  renderTo(element: HTMLElement, options: Record<string, unknown>): EpubRendition
  coverUrl(): Promise<string | null>
  destroy(): void
}

/* ---------- 安全加固（P0） ---------- */

function hardenFrame(doc: Document): void {
  const frame = doc.defaultView?.frameElement
  if (typeof HTMLIFrameElement === 'undefined' || !(frame instanceof HTMLIFrameElement)) return
  const tokens = (frame.getAttribute('sandbox') ?? '').split(/\s+/).filter(Boolean)
  const safe = tokens.filter((token) => token !== 'allow-scripts')
  if (!safe.includes('allow-same-origin')) safe.push('allow-same-origin')
  frame.setAttribute('sandbox', safe.join(' '))
}

function injectCsp(doc: Document): void {
  if (doc.querySelector('meta[data-mark-reader-csp]')) return
  const meta = doc.createElement('meta')
  meta.setAttribute('http-equiv', 'Content-Security-Policy')
  meta.setAttribute('content', CONTENT_CSP)
  meta.setAttribute('data-mark-reader-csp', '')
  doc.head?.prepend(meta)
}

function hardenContents(contents: EpubContents): void {
  const doc = contents.document
  if (!doc) return
  for (const script of Array.from(doc.querySelectorAll('script'))) script.remove()
  hardenFrame(doc)
  injectCsp(doc)
}

/* ---------- 元数据读取 ---------- */

async function readCover(book: EpubBook): Promise<Blob | undefined> {
  let url: string | null
  try {
    url = await book.coverUrl()
  } catch {
    // 没有封面、或环境不支持 objectURL 时，封面缺失不应导致整本书导入失败
    return undefined
  }
  if (!url) return undefined
  try {
    const response = await fetch(url)
    if (!response.ok) return undefined
    return await response.blob()
  } catch {
    return undefined
  } finally {
    URL.revokeObjectURL(url)
  }
}

function classifyError(error: unknown): BookImportError {
  const text = error instanceof Error ? `${error.name} ${error.message}` : String(error ?? '')
  if (/encrypt|drm/i.test(text)) return new BookImportError('ENCRYPTED', text.slice(0, 120))
  if (/no spine|empty|no content/i.test(text)) return new BookImportError('EMPTY', text.slice(0, 120))
  return new BookImportError('NOT_EPUB', text.slice(0, 120))
}

/** 只解析元数据，不渲染。供导入流程使用。 */
export async function inspectBook(
  file: Blob,
  options: { fallbackTitle?: string } = {},
): Promise<BookInspection> {
  if (file.size > MAX_FILE_BYTES) throw new BookImportError('TOO_LARGE')

  const bytes = await file.arrayBuffer()
  let book: EpubBook | null = null
  try {
    book = ePub(bytes.slice(0)) as unknown as EpubBook
    await book.ready
  } catch (error) {
    throw classifyError(error)
  }

  try {
    const metadata = await book.loaded.metadata
    const cover = await readCover(book)
    const fallback = (options.fallbackTitle ?? '').replace(/\.epub$/i, '').trim()
    const title = (metadata.title ?? '').trim() || fallback
    const author = (metadata.creator ?? '').trim()
    return cover ? { title, author, cover } : { title, author }
  } catch (error) {
    throw error instanceof BookImportError ? error : classifyError(error)
  } finally {
    book.destroy()
  }
}

/* ---------- 渲染引擎 ---------- */

function toToc(items: EpubNavItem[]): TocItem[] {
  const out: TocItem[] = []
  for (const item of items) {
    const href = item.href ?? ''
    if (!href) continue
    const node: TocItem = { label: (item.label ?? '').trim() || '未命名章节', href }
    if (item.subitems?.length) {
      const children = toToc(item.subitems)
      if (children.length) node.children = children
    }
    out.push(node)
  }
  return out
}

class EpubReaderEngine implements ReaderEngine {
  private book: EpubBook | null = null
  private rendition: EpubRendition | null = null
  private listeners = new Set<(location: ReaderLocation) => void>()
  private lastLocation: ReaderLocation | null = null
  private toc: TocItem[] = []
  private spineLength = 0

  async open(
    file: Blob,
    container: HTMLElement,
    options: { initialCfi?: string; settings?: ReaderSettings } = {},
  ): Promise<OpenResult> {
    if (file.size > MAX_FILE_BYTES) throw new BookImportError('TOO_LARGE')
    this.destroy()

    const bytes = await file.arrayBuffer()
    let book: EpubBook
    try {
      book = ePub(bytes.slice(0)) as unknown as EpubBook
      await book.ready
    } catch (error) {
      throw classifyError(error)
    }

    this.book = book
    this.spineLength = book.spine?.length ?? 0

    const rendition = book.renderTo(container, {
      width: '100%',
      height: '100%',
      flow: 'paginated',
      spread: 'none',
      allowScriptedContent: false,
    })
    this.rendition = rendition

    rendition.hooks.content.register(hardenContents)
    rendition.themes.default({
      body: { 'line-break': 'strict', 'word-break': 'normal' },
      'p, li, div': { 'line-break': 'strict', 'word-break': 'normal' },
      img: { 'max-width': '100%', height: 'auto' },
    })
    this.applySettings(options.settings ?? DEFAULT_SETTINGS)
    rendition.on('relocated', this.handleRelocated)

    const [navigation, metadata] = await Promise.all([book.loaded.navigation, book.loaded.metadata])
    this.toc = toToc(navigation?.toc ?? [])

    await rendition.display(options.initialCfi)
    // display 之后主题与字号才真正落到视图上
    this.applySettings(options.settings ?? DEFAULT_SETTINGS)

    return { toc: this.toc, title: (metadata?.title ?? '').trim() }
  }

  async display(cfi: string): Promise<void> {
    if (!this.rendition) return
    await this.rendition.display(cfi)
  }

  async next(): Promise<void> {
    if (!this.rendition) return
    await this.rendition.next()
  }

  async prev(): Promise<void> {
    if (!this.rendition) return
    await this.rendition.prev()
  }

  applySettings(settings: ReaderSettings): void {
    const rendition = this.rendition
    if (!rendition) return
    const dark = settings.theme === 'dark'
    rendition.themes.fontSize(`${settings.fontSize}px`)
    rendition.themes.override('line-height', String(settings.lineHeight))
    rendition.themes.override('color', dark ? '#d7d7d7' : '#1b1b1b')
    rendition.themes.override('background-color', dark ? '#141414' : '#ffffff')
  }

  currentLocation(): ReaderLocation | null {
    return this.lastLocation
  }

  onLocationChange(listener: (location: ReaderLocation) => void): () => void {
    this.listeners.add(listener)
    return () => {
      this.listeners.delete(listener)
    }
  }

  destroy(): void {
    this.listeners.clear()
    this.lastLocation = null
    this.toc = []
    this.spineLength = 0
    if (this.rendition) {
      try {
        this.rendition.destroy()
      } catch {
        /* epubjs 在某些状态下销毁会抛错，不应影响调用方 */
      }
      this.rendition = null
    }
    if (this.book) {
      try {
        this.book.destroy()
      } catch {
        /* 同上 */
      }
      this.book = null
    }
  }

  private handleRelocated = (payload: EpubLocationEvent): void => {
    const start = payload?.start
    const cfi = start?.cfi
    if (!cfi) return

    const index = start?.index ?? 0
    const total = this.spineLength || 1
    // M0 用 spine 位置粗估全书进度；M1 换成 locations 精确值。
    const percentage = clampPercentage((index + 1) / total)
    const label = findChapterLabel(this.toc, start?.href ?? '')

    const next: ReaderLocation = label
      ? { cfi, percentage, chapterLabel: label }
      : { cfi, percentage }
    this.lastLocation = next
    for (const listener of this.listeners) listener(next)
  }
}

export function createReaderEngine(): ReaderEngine {
  return new EpubReaderEngine()
}
