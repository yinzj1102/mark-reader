/**
 * 书籍内容的安全加固。
 *
 * 书籍是被当作不可信输入处理的：恶意 EPUB 可能携带脚本、外链追踪、超大资源。
 * 这里做三件事：
 *   1. 移除书内所有 <script>；
 *   2. 把 iframe 的 sandbox 收敛到「只保留 allow-same-origin」——epubjs 需要同源访问
 *      iframe 内部 DOM 才能做分页与定位，但绝不允许执行脚本；
 *   3. 注入 CSP，阻断一切外部网络请求（只放行 data: / blob:）。
 *
 * 注意 CSP 必须放行 blob: 的样式表与字体：epubjs 注入书内 CSS 用的就是 blob URL，
 * 早先只写 'unsafe-inline' 会把书籍自己的排版样式拦掉，表现为正文排版错乱。
 */

export const CONTENT_SECURITY_POLICY = [
  "default-src 'none'",
  "img-src data: blob:",
  "style-src 'unsafe-inline' blob:",
  "font-src data: blob:",
].join('; ')

export interface BookContents {
  document?: Document
}

function hardenFrame(doc: Document): void {
  const frame = doc.defaultView?.frameElement
  if (typeof HTMLIFrameElement === 'undefined' || !(frame instanceof HTMLIFrameElement)) return
  applyFrameSandbox(frame)
}

/**
 * 收敛 iframe 的 sandbox 权限：保留 allow-same-origin（epubjs 需要同源访问内部 DOM
 * 才能分页与定位），但绝不保留 allow-scripts。
 */
export function applyFrameSandbox(frame: HTMLIFrameElement): void {
  const tokens = (frame.getAttribute('sandbox') ?? '').split(/\s+/).filter(Boolean)
  const safe = tokens.filter((token) => token !== 'allow-scripts')
  if (!safe.includes('allow-same-origin')) safe.push('allow-same-origin')
  frame.setAttribute('sandbox', safe.join(' '))
}

function injectPolicy(doc: Document): void {
  if (doc.querySelector('meta[data-mark-reader-csp]')) return
  const meta = doc.createElement('meta')
  meta.setAttribute('http-equiv', 'Content-Security-Policy')
  meta.setAttribute('content', CONTENT_SECURITY_POLICY)
  meta.setAttribute('data-mark-reader-csp', '')
  doc.head?.prepend(meta)
}

export function hardenContents(contents: BookContents): void {
  const doc = contents.document
  if (!doc) return
  for (const script of Array.from(doc.querySelectorAll('script'))) script.remove()
  hardenFrame(doc)
  injectPolicy(doc)
}
