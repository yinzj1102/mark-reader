/**
 * 「安装到桌面」能力。
 *
 * 浏览器的安装图标是否出现由各自的启发式决定（Chrome 还要求二次访问、
 * 可能在菜单里而非地址栏），用户找不到入口是常态。这里监听标准的
 * beforeinstallprompt，只要浏览器认为可安装，就在界面上给一个明确按钮。
 *
 * 如果事件始终不触发，说明可安装性条件没满足 —— 这本身是个可用的信号。
 */

export interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>
}

export type InstallOutcome = 'accepted' | 'dismissed' | 'unavailable'

function isBeforeInstallPromptEvent(event: Event): event is BeforeInstallPromptEvent {
  const candidate = event as Partial<BeforeInstallPromptEvent>
  return typeof candidate.prompt === 'function' && candidate.userChoice !== undefined
}

export interface InstallPromptHandlers {
  onAvailable: (event: BeforeInstallPromptEvent) => void
  onInstalled: () => void
}

/**
 * 订阅安装提示事件。返回清理函数，便于在组件卸载时解绑。
 * 抽成独立函数是为了能在没有 React 的环境里直接测试。
 */
export function watchInstallPrompt(
  target: Window,
  handlers: InstallPromptHandlers,
): () => void {
  const onPrompt = (event: Event) => {
    if (!isBeforeInstallPromptEvent(event)) return
    // 拦住浏览器自带的横幅，改由我们决定何时弹出
    event.preventDefault()
    handlers.onAvailable(event)
  }
  const onInstalled = () => handlers.onInstalled()

  target.addEventListener('beforeinstallprompt', onPrompt)
  target.addEventListener('appinstalled', onInstalled)

  return () => {
    target.removeEventListener('beforeinstallprompt', onPrompt)
    target.removeEventListener('appinstalled', onInstalled)
  }
}

/** 触发系统安装对话框，返回用户的选择。 */
export async function runInstall(event: BeforeInstallPromptEvent): Promise<InstallOutcome> {
  try {
    await event.prompt()
    const choice = await event.userChoice
    return choice.outcome
  } catch {
    return 'unavailable'
  }
}
