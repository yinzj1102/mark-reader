import { describe, expect, it } from 'vitest'
import {
  CONTENT_SECURITY_POLICY,
  applyFrameSandbox,
  hardenContents,
} from '../../src/features/reader/contentSecurity'

function makeDocument(html: string): Document {
  return new DOMParser().parseFromString(
    `<html><head><title>t</title></head><body>${html}</body></html>`,
    'text/html',
  )
}

describe('CONTENT_SECURITY_POLICY', () => {
  it('默认拒绝一切外部资源', () => {
    expect(CONTENT_SECURITY_POLICY).toContain("default-src 'none'")
  })

  it('放行 blob: 样式表 —— epubjs 注入书内 CSS 用的就是 blob URL', () => {
    // 这条曾经被写成只有 'unsafe-inline'，导致书籍样式被 CSP 拦掉
    const styleDirective = CONTENT_SECURITY_POLICY.split('; ')
      .find((part) => part.startsWith('style-src'))
    expect(styleDirective).toContain("'unsafe-inline'")
    expect(styleDirective).toContain('blob:')
  })

  it('放行图片与字体的 blob: / data:', () => {
    expect(CONTENT_SECURITY_POLICY).toContain('img-src data: blob:')
    expect(CONTENT_SECURITY_POLICY).toContain('font-src data: blob:')
  })
})

describe('hardenContents', () => {
  it('移除书内所有脚本', () => {
    const doc = makeDocument('<p>正文</p><script>alert(1)</script><script src="x.js"></script>')
    hardenContents({ document: doc })

    expect(doc.querySelectorAll('script')).toHaveLength(0)
    expect(doc.body.textContent).toContain('正文')
  })

  it('向 iframe 文档注入 CSP meta', () => {
    const doc = makeDocument('<p>正文</p>')
    hardenContents({ document: doc })

    const meta = doc.querySelector('meta[http-equiv="Content-Security-Policy"]')
    expect(meta).not.toBeNull()
    expect(meta?.getAttribute('content')).toBe(CONTENT_SECURITY_POLICY)
  })

  it('重复加固不会插入第二个 CSP meta', () => {
    const doc = makeDocument('<p>正文</p>')
    hardenContents({ document: doc })
    hardenContents({ document: doc })

    expect(doc.querySelectorAll('meta[data-mark-reader-csp]')).toHaveLength(1)
  })

  it('没有 document 时安全退出', () => {
    expect(() => hardenContents({})).not.toThrow()
  })
})

describe('applyFrameSandbox', () => {
  it('没有 sandbox 时补上 allow-same-origin', () => {
    const frame = document.createElement('iframe')
    applyFrameSandbox(frame)
    expect(frame.getAttribute('sandbox')).toBe('allow-same-origin')
  })

  it('剥掉 allow-scripts，保留其他权限', () => {
    const frame = document.createElement('iframe')
    frame.setAttribute('sandbox', 'allow-scripts allow-forms allow-same-origin')
    applyFrameSandbox(frame)

    const tokens = (frame.getAttribute('sandbox') ?? '').split(' ')
    expect(tokens).not.toContain('allow-scripts')
    expect(tokens).toContain('allow-forms')
    expect(tokens).toContain('allow-same-origin')
  })
})
