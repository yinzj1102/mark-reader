import type { TocItem } from './types'

/** 拍平目录树，保留原有顺序。 */
export function flattenToc(items: TocItem[]): TocItem[] {
  const out: TocItem[] = []
  for (const item of items) {
    out.push(item)
    if (item.children?.length) out.push(...flattenToc(item.children))
  }
  return out
}

function stripFragment(href: string): string {
  const index = href.indexOf('#')
  return index === -1 ? href : href.slice(0, index)
}

/**
 * 统一 href 形态：去掉锚点、开头的 "./" 与 "/"，并解码 %xx。
 * 目录里的 href 与书中实际渲染的路径常带不同前缀（如 "./text/ch1.xhtml"），
 * 不归一化就会一章都匹配不上，表现为顶部永远不显示章节名。
 */
function normalizeHref(href: string): string {
  const stripped = stripFragment(href).replace(/^\.?\//, '').replace(/^\/+/, '')
  try {
    return decodeURI(stripped)
  } catch {
    return stripped
  }
}

function baseName(href: string): string {
  const parts = normalizeHref(href).split('/')
  return parts[parts.length - 1] ?? ''
}

/**
 * 找到当前 href 所属的章节标题。
 * 先按完整路径精确匹配；匹配不到时退化为「文件名相同」的宽松匹配。
 * 同一文件可能被多个目录项指向，取最靠后的那个作为标签。
 */
export function findChapterLabel(items: TocItem[], href: string): string | undefined {
  if (!href) return undefined

  const target = normalizeHref(href)
  if (!target) return undefined
  const targetBase = baseName(target)

  let exact: string | undefined
  let loose: string | undefined

  for (const item of flattenToc(items)) {
    if (!item.label) continue
    const candidate = normalizeHref(item.href)
    if (!candidate) continue
    if (candidate === target) {
      exact = item.label
    } else if (baseName(candidate) === targetBase) {
      loose = item.label
    }
  }

  return exact ?? loose
}
