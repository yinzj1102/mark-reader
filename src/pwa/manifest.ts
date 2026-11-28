/**
 * PWA manifest 的单一事实来源：vite.config.ts 用它生成 manifest.webmanifest，
 * 测试也读它来校验图标文件是否齐全。改了这里不需要改别处。
 */
export const appManifest = {
  name: '马克阅读',
  short_name: '马克阅读',
  description: '浏览器里的 EPUB 阅读器：导入一本书，读完它，下次打开还在原处。',
  lang: 'zh-CN',
  start_url: '/',
  scope: '/',
  display: 'standalone' as const,
  orientation: 'portrait' as const,
  background_color: '#f7f5f1',
  theme_color: '#8a5a2b',
  icons: [
    { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' },
    { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png' },
    {
      src: '/icons/icon-maskable-512.png',
      sizes: '512x512',
      type: 'image/png',
      purpose: 'maskable',
    },
  ],
}

export const APPLE_TOUCH_ICON = '/icons/apple-touch-icon.png'
