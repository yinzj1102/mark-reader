/**
 * 存储容量与持久化。
 *
 * 浏览器给站点的配额并不总是够用，而且可能被回收：
 *   - 导入前先估算可用空间，不够就明确拒绝，而不是等写入时抛一个用户看不懂的异常；
 *   - 导入成功后申请持久化存储，降低被当成「可回收缓存」清掉的概率。
 */

/** 预留给浏览器自身与后续读写的余量。 */
const SAFETY_MARGIN = 1.2

export interface QuotaCheck {
  ok: boolean
  /** 可用字节数；无法估算时为 null。 */
  available: number | null
  /** 总配额；无法估算时为 null。 */
  quota: number | null
}

function storageManager(): StorageManager | undefined {
  return globalThis.navigator?.storage
}

/**
 * 判断是否放得下。无法估算时一律放行 —— 宁可在写入时给出错误，
 * 也不要因为拿不到配额信息就拒绝用户导入。
 */
export async function checkQuota(requiredBytes: number): Promise<QuotaCheck> {
  const storage = storageManager()
  if (!storage?.estimate) return { ok: true, available: null, quota: null }

  try {
    const { usage = 0, quota = 0 } = await storage.estimate()
    if (!quota) return { ok: true, available: null, quota: null }
    const available = Math.max(0, quota - usage)
    return {
      ok: available >= requiredBytes * SAFETY_MARGIN,
      available,
      quota,
    }
  } catch {
    return { ok: true, available: null, quota: null }
  }
}

/** 申请持久化存储。浏览器可能直接拒绝，或按自己的启发式决定，都不影响阅读。 */
export async function requestPersistence(): Promise<boolean> {
  const storage = storageManager()
  if (!storage?.persist) return false
  try {
    return await storage.persist()
  } catch {
    return false
  }
}

/** IndexedDB 写入时配额耗尽的错误，各浏览器形态不一，需要宽松识别。 */
export function isQuotaExceeded(error: unknown): boolean {
  if (typeof DOMException !== 'undefined' && error instanceof DOMException) {
    return error.name === 'QuotaExceededError' || error.code === 22
  }
  if (error instanceof Error) {
    return /quota ?exceeded|storage is full|超出.*配额/i.test(error.message)
  }
  return false
}

/** 人类可读的容量，用于提示文案。 */
export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B'
  const units = ['B', 'KB', 'MB', 'GB'] as const
  let value = bytes
  let unit = 0
  while (value >= 1024 && unit < units.length - 1) {
    value /= 1024
    unit += 1
  }
  return `${value.toFixed(unit === 0 ? 0 : 1)} ${units[unit]}`
}
