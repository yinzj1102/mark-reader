import { create } from 'zustand'
import { getSettings, putSettings } from '../../core/db'
import { DEFAULT_SETTINGS, type ReaderSettings } from '../../core/types'

interface SettingsState {
  settings: ReaderSettings
  loaded: boolean
  load: () => Promise<void>
  update: (patch: Partial<ReaderSettings>) => void
}

/** 主题同时作用于阅读内容与界面本身（CSS 变量挂在 :root[data-theme] 上）。 */
function applyTheme(theme: ReaderSettings['theme']): void {
  if (typeof document === 'undefined') return
  document.documentElement.dataset.theme = theme
}

export const useSettingsStore = create<SettingsState>()((set, get) => ({
  settings: DEFAULT_SETTINGS,
  loaded: false,

  async load() {
    if (get().loaded) return
    const settings = await getSettings()
    applyTheme(settings.theme)
    set({ settings, loaded: true })
  },

  update(patch) {
    const settings = { ...get().settings, ...patch }
    applyTheme(settings.theme)
    set({ settings })
    // 设置属于偏好，写失败不必阻塞阅读
    void putSettings(settings)
  },
}))
