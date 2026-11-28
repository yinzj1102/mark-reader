/** 阅读器全局共享的数据结构。此文件不允许依赖 React、DOM 或 epubjs。 */

export type ThemeMode = 'light' | 'dark'
export type FontSize = 16 | 18 | 20
export type LineHeight = 1.5 | 1.8 | 2.0

export interface ReaderSettings {
  theme: ThemeMode
  fontSize: FontSize
  lineHeight: LineHeight
}

export const DEFAULT_SETTINGS: ReaderSettings = {
  theme: 'light',
  fontSize: 18,
  lineHeight: 1.8,
}

export const FONT_SIZES: readonly FontSize[] = [16, 18, 20]
export const LINE_HEIGHTS: readonly LineHeight[] = [1.5, 1.8, 2]

export const FONT_SIZE_LABELS: Record<FontSize, string> = {
  16: '小',
  18: '中',
  20: '大',
}

export const LINE_HEIGHT_LABELS: Record<LineHeight, string> = {
  1.5: '紧',
  1.8: '标准',
  2: '松',
}

export interface Book {
  /** EPUB 字节的 SHA-256，同一本书重复导入会命中同一条记录。 */
  id: string
  title: string
  author: string
  /** 封面原图字节。渲染时按需创建 objectURL，用完必须 revoke。 */
  cover?: Blob
  /** 原始 EPUB 文件，阅读时直接喂给渲染引擎。 */
  file: Blob
  fileSize: number
  addedAt: number
}

export interface Progress {
  bookId: string
  /** 唯一真实位置。百分比只用于展示，永远不参与定位。 */
  cfi: string
  /** 全书进度，0–1。 */
  percentage: number
  chapterLabel?: string
  updatedAt: number
}

export interface TocItem {
  label: string
  href: string
  children?: TocItem[]
}

export interface ReaderLocation {
  cfi: string
  percentage: number
  chapterLabel?: string
}
