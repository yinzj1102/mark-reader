import { describe, expect, it } from 'vitest'
import { findChapterLabel, flattenToc } from '../../src/core/toc'
import type { TocItem } from '../../src/core/types'

const toc: TocItem[] = [
  {
    label: '第一章',
    href: 'text/ch1.xhtml',
    children: [
      { label: '1.1 小节', href: 'text/ch1.xhtml#sec1' },
      { label: '1.2 小节', href: 'text/ch1.xhtml#sec2' },
    ],
  },
  { label: '第二章', href: 'text/ch2.xhtml' },
]

describe('flattenToc', () => {
  it('按先序拍平，保留顺序', () => {
    expect(flattenToc(toc).map((item) => item.label)).toEqual([
      '第一章',
      '1.1 小节',
      '1.2 小节',
      '第二章',
    ])
  })

  it('空目录返回空数组', () => {
    expect(flattenToc([])).toEqual([])
  })
})

describe('findChapterLabel', () => {
  it('按文件匹配章节标题', () => {
    expect(findChapterLabel(toc, 'text/ch2.xhtml')).toBe('第二章')
  })

  it('忽略 href 中的锚点，取最靠后的匹配标题', () => {
    expect(findChapterLabel(toc, 'text/ch1.xhtml#sec2')).toBe('1.2 小节')
  })

  it('无匹配时返回 undefined', () => {
    expect(findChapterLabel(toc, 'text/ch9.xhtml')).toBeUndefined()
    expect(findChapterLabel(toc, '')).toBeUndefined()
  })
})

describe('findChapterLabel — href 归一化', () => {
  it('忽略 "./" 前缀', () => {
    expect(findChapterLabel(toc, './text/ch2.xhtml')).toBe('第二章')
  })

  it('忽略开头的 "/"', () => {
    expect(findChapterLabel(toc, '/text/ch2.xhtml')).toBe('第二章')
  })

  it('解码 %xx 转义', () => {
    const items: TocItem[] = [{ label: '中文路径', href: 'text/%E7%AC%AC1%E7%AB%A0.xhtml' }]
    expect(findChapterLabel(items, 'text/第1章.xhtml')).toBe('中文路径')
  })

  it('路径前缀不同但文件名相同时宽松匹配', () => {
    const items: TocItem[] = [{ label: '第一章', href: 'OEBPS/text/ch1.xhtml' }]
    expect(findChapterLabel(items, 'ch1.xhtml')).toBe('第一章')
  })

  it('精确匹配优先于宽松匹配', () => {
    const items: TocItem[] = [
      { label: '附录', href: 'other/ch1.xhtml' },
      { label: '正文', href: 'text/ch1.xhtml' },
    ]
    expect(findChapterLabel(items, 'text/ch1.xhtml')).toBe('正文')
  })
})
