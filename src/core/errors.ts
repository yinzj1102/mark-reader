/** 导入/打开书籍时对用户可见的错误分类。界面上必须区分提示，不能一律白屏。 */

export type ImportErrorCode = 'NOT_EPUB' | 'ENCRYPTED' | 'EMPTY' | 'TOO_LARGE' | 'STORAGE'

const MESSAGES: Record<ImportErrorCode, string> = {
  NOT_EPUB: '这不是一个有效的 EPUB 文件（可能是 PDF、MOBI，或者文件已损坏）',
  ENCRYPTED: '这本书受 DRM 保护，暂时无法打开',
  EMPTY: '这本书没有可阅读的正文内容',
  TOO_LARGE: '文件太大，超出了浏览器能处理的上限',
  STORAGE: '浏览器存储空间不足，导入失败。请清理一些书籍或站点数据后重试',
}

export class BookImportError extends Error {
  readonly code: ImportErrorCode

  constructor(code: ImportErrorCode, detail?: string) {
    super(detail ? `${MESSAGES[code]}：${detail}` : MESSAGES[code])
    this.name = 'BookImportError'
    this.code = code
  }
}

export function messageOf(error: unknown): string {
  if (error instanceof BookImportError) return error.message
  if (error instanceof Error && error.message) return error.message
  return '发生了未知错误'
}
