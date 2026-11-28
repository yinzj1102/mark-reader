import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  checkQuota,
  formatBytes,
  isQuotaExceeded,
  requestPersistence,
} from '../../src/core/storage'

function stubStorage(storage: unknown): void {
  Object.defineProperty(globalThis.navigator, 'storage', {
    value: storage,
    configurable: true,
  })
}

afterEach(() => {
  stubStorage(undefined)
})

describe('checkQuota', () => {
  it('放不下时返回 ok=false 并给出可用空间', async () => {
    stubStorage({ estimate: vi.fn(async () => ({ usage: 990, quota: 1000 })) })
    const result = await checkQuota(100)

    expect(result.ok).toBe(false)
    expect(result.available).toBe(10)
    expect(result.quota).toBe(1000)
  })

  it('空间充足时放行', async () => {
    stubStorage({ estimate: vi.fn(async () => ({ usage: 0, quota: 1024 * 1024 })) })
    const result = await checkQuota(1024)

    expect(result.ok).toBe(true)
    expect(result.available).toBe(1024 * 1024)
  })

  it('预留了安全余量：刚好卡边也算放不下', async () => {
    stubStorage({ estimate: vi.fn(async () => ({ usage: 0, quota: 1000 })) })
    expect((await checkQuota(1000)).ok).toBe(false)
  })

  it('浏览器不支持估算时放行（不因未知而拒绝用户）', async () => {
    stubStorage(undefined)
    const result = await checkQuota(Number.MAX_SAFE_INTEGER)
    expect(result.ok).toBe(true)
    expect(result.available).toBeNull()
  })

  it('quota 为 0 视为无法估算', async () => {
    stubStorage({ estimate: vi.fn(async () => ({ usage: 0, quota: 0 })) })
    expect((await checkQuota(1)).ok).toBe(true)
  })

  it('估算抛错时放行，交给写入阶段报错', async () => {
    stubStorage({
      estimate: vi.fn(async () => {
        throw new Error('not supported')
      }),
    })
    expect((await checkQuota(1024)).ok).toBe(true)
  })
})

describe('requestPersistence', () => {
  it('浏览器支持时返回实际结果', async () => {
    stubStorage({ persist: vi.fn(async () => true) })
    expect(await requestPersistence()).toBe(true)
  })

  it('被浏览器拒绝时返回 false，而不是抛错', async () => {
    stubStorage({ persist: vi.fn(async () => false) })
    expect(await requestPersistence()).toBe(false)
  })

  it('不支持或抛错时返回 false', async () => {
    stubStorage(undefined)
    expect(await requestPersistence()).toBe(false)

    stubStorage({
      persist: vi.fn(async () => {
        throw new Error('denied')
      }),
    })
    expect(await requestPersistence()).toBe(false)
  })
})

describe('isQuotaExceeded', () => {
  it('识别 QuotaExceededError', () => {
    expect(isQuotaExceeded(new DOMException('full', 'QuotaExceededError'))).toBe(true)
  })

  it('旧浏览器的 code 22 也能识别', () => {
    const legacy = Object.create(DOMException.prototype) as DOMException
    Object.defineProperty(legacy, 'name', { value: 'Error' })
    Object.defineProperty(legacy, 'code', { value: 22 })

    expect(legacy instanceof DOMException).toBe(true)
    expect(isQuotaExceeded(legacy)).toBe(true)
  })

  it('普通 DOMException 不认', () => {
    expect(isQuotaExceeded(new DOMException('nope', 'NotFoundError'))).toBe(false)
  })

  it('识别错误信息里的 quota 字样', () => {
    expect(isQuotaExceeded(new Error('Quota exceeded'))).toBe(true)
    expect(isQuotaExceeded(new Error('The storage is full'))).toBe(true)
  })

  it('其他错误一律不认', () => {
    expect(isQuotaExceeded(new Error('network down'))).toBe(false)
    expect(isQuotaExceeded('boom')).toBe(false)
    expect(isQuotaExceeded(null)).toBe(false)
  })
})

describe('formatBytes', () => {
  it('按量级选择单位', () => {
    expect(formatBytes(0)).toBe('0 B')
    expect(formatBytes(512)).toBe('512 B')
    expect(formatBytes(1024)).toBe('1.0 KB')
    expect(formatBytes(1536)).toBe('1.5 KB')
    expect(formatBytes(5 * 1024 * 1024)).toBe('5.0 MB')
    expect(formatBytes(2 * 1024 * 1024 * 1024)).toBe('2.0 GB')
  })

  it('非法输入退化为 0 B', () => {
    expect(formatBytes(Number.NaN)).toBe('0 B')
    expect(formatBytes(-1)).toBe('0 B')
  })
})
