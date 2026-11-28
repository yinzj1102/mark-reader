import { beforeEach, describe, expect, it, vi } from 'vitest'
import {
  runInstall,
  watchInstallPrompt,
  type BeforeInstallPromptEvent,
} from '../../src/features/pwa/installPrompt'

function makePromptEvent(outcome: 'accepted' | 'dismissed' = 'accepted'): BeforeInstallPromptEvent {
  const prompt = vi.fn(async () => {})
  const event = new Event('beforeinstallprompt') as BeforeInstallPromptEvent
  Object.assign(event, {
    prompt,
    userChoice: Promise.resolve({ outcome }),
  })
  return event
}

beforeEach(() => {
  vi.restoreAllMocks()
})

describe('watchInstallPrompt', () => {
  it('收到 beforeinstallprompt 时回调并阻止默认横幅', () => {
    const onAvailable = vi.fn()
    const off = watchInstallPrompt(window, { onAvailable, onInstalled: vi.fn() })

    const event = makePromptEvent()
    const prevented = vi.spyOn(event, 'preventDefault')
    window.dispatchEvent(event)

    expect(onAvailable).toHaveBeenCalledTimes(1)
    expect(prevented).toHaveBeenCalled()
    off()
  })

  it('appinstalled 触发安装完成回调', () => {
    const onInstalled = vi.fn()
    const off = watchInstallPrompt(window, { onAvailable: vi.fn(), onInstalled })

    window.dispatchEvent(new Event('appinstalled'))
    expect(onInstalled).toHaveBeenCalledTimes(1)
    off()
  })

  it('忽略形状不对的事件（缺少 prompt 或 userChoice）', () => {
    const onAvailable = vi.fn()
    const off = watchInstallPrompt(window, { onAvailable, onInstalled: vi.fn() })

    const bogus = new Event('beforeinstallprompt')
    window.dispatchEvent(bogus)
    expect(onAvailable).not.toHaveBeenCalled()
    off()
  })

  it('解绑后不再收到事件', () => {
    const onAvailable = vi.fn()
    const off = watchInstallPrompt(window, { onAvailable, onInstalled: vi.fn() })
    off()

    window.dispatchEvent(makePromptEvent())
    expect(onAvailable).not.toHaveBeenCalled()
  })
})

describe('runInstall', () => {
  it('返回用户的选择', async () => {
    expect(await runInstall(makePromptEvent('accepted'))).toBe('accepted')
    expect(await runInstall(makePromptEvent('dismissed'))).toBe('dismissed')
  })

  it('prompt 抛错时返回 unavailable，而不是让界面崩掉', async () => {
    const event = makePromptEvent()
    event.prompt = vi.fn(async () => {
      throw new Error('not allowed')
    })
    expect(await runInstall(event)).toBe('unavailable')
  })
})
