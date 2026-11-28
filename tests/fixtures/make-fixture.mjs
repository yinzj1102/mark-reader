/**
 * 生成 tests/fixtures/minimal.epub —— 一个最小的合法 EPUB 3 文件。
 * 所有解析相关测试都基于它，不依赖任何人手工准备素材。
 *
 * 用法：node tests/fixtures/make-fixture.mjs
 */
import { writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import JSZip from 'jszip'

const here = dirname(fileURLToPath(import.meta.url))

const container = `<?xml version="1.0" encoding="UTF-8"?>
<container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container">
  <rootfiles>
    <rootfile full-path="OEBPS/content.opf" media-type="application/oebps-package+xml"/>
  </rootfiles>
</container>
`

const contentOpf = `<?xml version="1.0" encoding="UTF-8"?>
<package xmlns="http://www.idpf.org/2007/opf" version="3.0" unique-identifier="bookid">
  <metadata xmlns:dc="http://purl.org/dc/elements/1.1/">
    <dc:identifier id="bookid">urn:uuid:8d0f2a4e-0000-4000-8000-000000000001</dc:identifier>
    <dc:title>测试书</dc:title>
    <dc:creator>测试作者</dc:creator>
    <dc:language>zh-CN</dc:language>
    <meta property="dcterms:modified">2026-01-01T00:00:00Z</meta>
  </metadata>
  <manifest>
    <item id="nav" href="nav.xhtml" media-type="application/xhtml+xml" properties="nav"/>
    <item id="chapter1" href="chapter1.xhtml" media-type="application/xhtml+xml"/>
    <item id="chapter2" href="chapter2.xhtml" media-type="application/xhtml+xml"/>
  </manifest>
  <spine>
    <itemref idref="chapter1"/>
    <itemref idref="chapter2"/>
  </spine>
</package>
`

const nav = `<?xml version="1.0" encoding="UTF-8"?>
<html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="http://www.idpf.org/2007/ops" lang="zh-CN">
  <head><title>目录</title></head>
  <body>
    <nav epub:type="toc" id="toc">
      <h1>目录</h1>
      <ol>
        <li><a href="chapter1.xhtml">第一章 开始</a></li>
        <li><a href="chapter2.xhtml">第二章 继续</a></li>
      </ol>
    </nav>
  </body>
</html>
`

const chapter = (title, body) => `<?xml version="1.0" encoding="UTF-8"?>
<html xmlns="http://www.w3.org/1999/xhtml" lang="zh-CN">
  <head><title>${title}</title></head>
  <body>
    <h1>${title}</h1>
    <p>${body}</p>
    <p>阅读器的第一版只做一件事：让你读完一本书，并且下次回来还在原处。</p>
  </body>
</html>
`

const zip = new JSZip()
// EPUB 规范要求 mimetype 是第一个条目且不压缩
zip.file('mimetype', 'application/epub+zip', { compression: 'STORE' })
zip.file('META-INF/container.xml', container)
zip.file('OEBPS/content.opf', contentOpf)
zip.file('OEBPS/nav.xhtml', nav)
zip.file('OEBPS/chapter1.xhtml', chapter('第一章 开始', '这是用来验证导入与渲染的测试正文。'))
zip.file('OEBPS/chapter2.xhtml', chapter('第二章 继续', '这一章用来验证章节切换与位置记忆。'))

const buffer = await zip.generateAsync({
  type: 'nodebuffer',
  mimeType: 'application/epub+zip',
  compression: 'DEFLATE',
  compressionOptions: { level: 6 },
})

const target = join(here, 'minimal.epub')
writeFileSync(target, buffer)
console.log(`已生成 ${target}（${buffer.length} 字节）`)
