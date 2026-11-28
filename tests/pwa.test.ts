import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import {
  APPLE_TOUCH_ICON,
  SCREENSHOT_FILES,
  appManifest,
  buildManifest,
} from '../src/pwa/manifest'

const ROOT = process.cwd()

/** 读取 PNG 的 IHDR 尺寸（宽高在固定偏移上，大端序）。 */
function pngSize(path: string): { width: number; height: number } {
  const bytes = readFileSync(path)
  return {
    width: bytes.readUInt32BE(16),
    height: bytes.readUInt32BE(20),
  }
}

describe('PWA manifest', () => {
  it('必备字段齐全', () => {
    expect(appManifest.name).toBeTruthy()
    expect(appManifest.short_name).toBeTruthy()
    expect(appManifest.start_url).toBe('/')
    expect(appManifest.scope).toBe('/')
    expect(appManifest.display).toBe('standalone')
    expect(appManifest.theme_color).toMatch(/^#[0-9a-f]{6}$/i)
    expect(appManifest.background_color).toMatch(/^#[0-9a-f]{6}$/i)
  })

  it('图标声明了 192 与 512 两种尺寸', () => {
    const sizes = appManifest.icons.map((icon) => icon.sizes)
    expect(sizes).toContain('192x192')
    expect(sizes).toContain('512x512')
  })

  it('至少有一张 maskable 图标（Android 自适应图标必需）', () => {
    const maskable = appManifest.icons.filter((icon) => icon.purpose === 'maskable')
    expect(maskable.length).toBeGreaterThan(0)
  })

  it('声明的图标文件真实存在，且尺寸与声明一致', () => {
    for (const icon of appManifest.icons) {
      const path = join(ROOT, 'public', icon.src.replace(/^\//, ''))
      expect(existsSync(path), `缺少图标文件: ${icon.src}`).toBe(true)

      const [declaredWidth, declaredHeight] = icon.sizes.split('x').map(Number)
      const actual = pngSize(path)
      expect(actual.width).toBe(declaredWidth)
      expect(actual.height).toBe(declaredHeight)
    }
  })

  it('iOS 主屏图标存在且为 180x180', () => {
    const path = join(ROOT, 'public', APPLE_TOUCH_ICON.replace(/^\//, ''))
    expect(existsSync(path)).toBe(true)
    expect(pngSize(path)).toEqual({ width: 180, height: 180 })
  })
})

describe('manifest 截图（影响安装对话框的丰富程度）', () => {
  it('没有截图时不写 screenshots 字段，避免声明 404 资源引入新警告', () => {
    expect(buildManifest().screenshots).toBeUndefined()
    expect(buildManifest({ screenshots: [] }).screenshots).toBeUndefined()
  })

  it('传入截图时原样写入 manifest', () => {
    const manifest = buildManifest({
      screenshots: [
        {
          src: '/screenshots/desktop.png',
          sizes: '1280x720',
          type: 'image/png',
          form_factor: 'wide',
        },
      ],
    })

    expect(manifest.screenshots).toHaveLength(1)
    expect(manifest.screenshots?.[0]).toMatchObject({
      src: '/screenshots/desktop.png',
      form_factor: 'wide',
    })
  })

  it('截图约定同时覆盖 Chrome 的两条提示：一张 wide、一张非 wide', () => {
    expect(SCREENSHOT_FILES.desktop.form_factor).toBe('wide')
    expect('form_factor' in SCREENSHOT_FILES.mobile).toBe(false)
  })
})

describe('静态托管配置', () => {  it('提供 SPA 回退规则，保证直接访问 /read/xxx 不 404', () => {
    const path = join(ROOT, 'public', '_redirects')
    expect(existsSync(path)).toBe(true)

    const content = readFileSync(path, 'utf8')
    // 具体规则与无限循环防护由 tests/deploy.test.ts 覆盖，这里只确认回退存在
    expect(content).toMatch(/^\/read\/\*\s+\/index\.html\s+200\s*$/m)
  })
})

describe('Service Worker 注册入口', () => {
  it('main.tsx 只在支持 serviceWorker 的环境里注册，且不阻塞渲染', () => {
    const source = readFileSync(join(ROOT, 'src', 'main.tsx'), 'utf8')

    expect(source).toContain("'serviceWorker' in navigator")
    expect(source).toMatch(/registerSW\(\{\s*immediate:\s*true\s*\}\)/)
    // 注册调用必须写在渲染之后，避免拖慢首屏（注意排除顶部的 import 语句）
    expect(source.indexOf('createRoot')).toBeLessThan(source.indexOf('registerSW({'))
  })
})
