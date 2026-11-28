/** 书籍指纹：优先 SHA-256；非安全上下文（非 https/localhost）降级为元数据指纹。 */

export class HashUnavailableError extends Error {
  constructor() {
    super('当前环境不支持 SHA-256 摘要（需要 HTTPS 或 localhost）')
    this.name = 'HashUnavailableError'
  }
}

export interface IdFallback {
  name: string
  size: number
  lastModified: number
}

function toHex(bytes: Uint8Array): string {
  let out = ''
  for (const byte of bytes) out += byte.toString(16).padStart(2, '0')
  return out
}

export async function sha256Hex(bytes: ArrayBuffer): Promise<string> {
  const subtle = globalThis.crypto?.subtle
  if (!subtle || typeof subtle.digest !== 'function') {
    throw new HashUnavailableError()
  }
  const digest = await subtle.digest('SHA-256', bytes)
  return toHex(new Uint8Array(digest))
}

/** FNV-1a，仅用于降级场景，不用于任何安全判断。 */
export function fnv1a(input: string): string {
  let hash = 0x811c9dc5
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i)
    hash = Math.imul(hash, 0x01000193) >>> 0
  }
  return hash.toString(16).padStart(8, '0')
}

export function fallbackBookId(meta: IdFallback): string {
  return `fb-${fnv1a(`${meta.name}:${meta.size}:${meta.lastModified}`)}`
}

/**
 * 计算书籍 id。SHA-256 不可用时降级（文件名 + 大小 + 修改时间），
 * 此时同一本书改名后会被视为新书 —— 这是可接受的降级代价。
 */
export async function computeBookId(bytes: ArrayBuffer, meta: IdFallback): Promise<string> {
  try {
    return await sha256Hex(bytes)
  } catch (error) {
    if (error instanceof HashUnavailableError) return fallbackBookId(meta)
    throw error
  }
}
