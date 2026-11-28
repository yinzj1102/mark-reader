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
