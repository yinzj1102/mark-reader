import { useCallback, useEffect, useState } from 'react'
import {
  runInstall,
  watchInstallPrompt,
  type BeforeInstallPromptEvent,
  type InstallOutcome,
} from './installPrompt'

export interface InstallPromptState {
  /** 浏览器是否已确认可安装。 */
  canInstall: boolean
  install: () => Promise<InstallOutcome>
}

export function useInstallPrompt(): InstallPromptState {
  const [pending, setPending] = useState<BeforeInstallPromptEvent | null>(null)

  useEffect(() => {
    if (typeof window === 'undefined') return
    return watchInstallPrompt(window, {
      onAvailable: (event) => setPending(event),
      onInstalled: () => setPending(null),
    })
  }, [])

  const install = useCallback(async (): Promise<InstallOutcome> => {
    if (!pending) return 'unavailable'
    const outcome = await runInstall(pending)
    // 用户接受后浏览器不会再给同一个事件，清掉避免重复点击
    if (outcome === 'accepted') setPending(null)
    return outcome
  }, [pending])

  return { canInstall: pending !== null, install }
}
