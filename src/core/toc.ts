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

function withoutFragment(href: string): string {
  const index = href.indexOf('#')
  return index === -1 ? href : href.slice(0, index)
}

/**
 * 找到当前 href 所属的章节标题。
 * 同一文件可能被多个目录项指向，取最深/最靠后的那个匹配项作为标签。
 */
export function findChapterLabel(items: TocItem[], href: string): string | undefined {
  if (!href) return undefined
  const target = withoutFragment(href)
  let label: string | undefined
  for (const item of flattenToc(items)) {
    if (withoutFragment(item.href) === target && item.label) label = item.label
  }
  return label
}
