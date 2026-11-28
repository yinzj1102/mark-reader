/**
 * manifest 的单一事实来源。
 * 截图是可选的：只有 public/screenshots/ 里真的存在图片时才会被写进 manifest，
 * 避免声明一个 404 的资源反而引入新的警告。
 */
export interface ManifestScreenshot {
  src: string
  sizes: string
  type: 'image/png'
  form_factor?: 'wide'
}

export interface ManifestIcon {
  src: string
  sizes: string
  type: 'image/png'
  purpose?: 'maskable'
}

export interface AppManifest {
  name: string
  short_name: string
  description: string
  lang: string
  start_url: string
  scope: string
  display: 'standalone'
  orientation: 'portrait'
  background_color: string
  theme_color: string
  icons: ManifestIcon[]
  screenshots?: ManifestScreenshot[]
}

const ICONS: ManifestIcon[] = [
  { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' },
  { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png' },
  {
    src: '/icons/icon-maskable-512.png',
    sizes: '512x512',
    type: 'image/png',
    purpose: 'maskable',
  },
]

export const baseManifest: AppManifest = {
  name: '马克阅读',
  short_name: '马克阅读',
  description: '浏览器里的 EPUB 阅读器：导入一本书，读完它，下次打开还在原处。',
  lang: 'zh-CN',
  start_url: '/',
  scope: '/',
  display: 'standalone',
  orientation: 'portrait',
  background_color: '#f7f5f1',
  theme_color: '#8a5a2b',
  icons: ICONS,
}

/**
 * 生成最终 manifest。
 * screenshots 为空时不会带上该字段 —— Chrome 会提示「没有截图」，
 * 但那只是样式降级；声明了却 404 才是真正的错误。
 */
export function buildManifest(
  options: { screenshots?: ManifestScreenshot[] } = {},
): AppManifest {
  const { screenshots } = options
  if (!screenshots || screenshots.length === 0) return { ...baseManifest }
  return { ...baseManifest, screenshots }
}

/** 兼容旧引用的默认导出（当前即无截图的 manifest）。 */
export const appManifest = buildManifest()

export const APPLE_TOUCH_ICON = '/icons/apple-touch-icon.png'

/** 截图约定：桌面宽屏 + 手机竖屏各一张，文件放在 public/screenshots/。 */
export const SCREENSHOT_FILES = {
  desktop: { file: 'desktop.png', form_factor: 'wide' as const },
  mobile: { file: 'mobile.png' },
}
