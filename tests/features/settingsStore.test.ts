import { beforeEach, describe, expect, it, vi } from 'vitest'
import { getSettings, putSettings } from '../../src/core/db'
import { DEFAULT_SETTINGS } from '../../src/core/types'
import { useSettingsStore } from '../../src/features/settings/useSettingsStore'

vi.mock('../../src/core/db', () => ({
  getSettings: vi.fn(),
  putSettings: vi.fn(),
}))

const getSettingsMock = vi.mocked(getSettings)
const putSettingsMock = vi.mocked(putSettings)

beforeEach(() => {
  getSettingsMock.mockReset()
  putSettingsMock.mockReset()
  getSettingsMock.mockResolvedValue(DEFAULT_SETTINGS)
  putSettingsMock.mockResolvedValue(undefined)
  useSettingsStore.setState({ settings: DEFAULT_SETTINGS, loaded: false })
  delete document.documentElement.dataset.theme
})

describe('useSettingsStore', () => {
  it('初始为默认设置', () => {
    expect(useSettingsStore.getState().settings).toEqual(DEFAULT_SETTINGS)
  })

  it('load 从存储读取并应用主题', async () => {
    getSettingsMock.mockResolvedValue({ theme: 'dark', fontSize: 20, lineHeight: 1.5 })

    await useSettingsStore.getState().load()

    expect(useSettingsStore.getState().settings.theme).toBe('dark')
    expect(useSettingsStore.getState().loaded).toBe(true)
    expect(document.documentElement.dataset.theme).toBe('dark')
  })

  it('重复 load 只读一次存储', async () => {
    await useSettingsStore.getState().load()
    await useSettingsStore.getState().load()
    expect(getSettingsMock).toHaveBeenCalledTimes(1)
  })

  it('update 合并补丁、写库并切换主题', () => {
    useSettingsStore.getState().update({ fontSize: 20 })

    expect(useSettingsStore.getState().settings).toEqual({ ...DEFAULT_SETTINGS, fontSize: 20 })
    expect(putSettingsMock).toHaveBeenCalledWith({ ...DEFAULT_SETTINGS, fontSize: 20 })
    expect(document.documentElement.dataset.theme).toBe('light')
  })

  it('切换深色主题后立即反映到根节点', () => {
    useSettingsStore.getState().update({ theme: 'dark' })
    expect(document.documentElement.dataset.theme).toBe('dark')
  })

  it('多次 update 累加而不是互相覆盖', () => {
    useSettingsStore.getState().update({ theme: 'dark' })
    useSettingsStore.getState().update({ lineHeight: 2 })

    expect(useSettingsStore.getState().settings).toEqual({
      theme: 'dark',
      fontSize: 18,
      lineHeight: 2,
    })
  })
})
