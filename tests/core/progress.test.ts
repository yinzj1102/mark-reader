import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  buildProgress,
  clampPercentage,
  createProgressWriter,
  isSameLocation,
} from '../../src/core/progress'
import type { Progress } from '../../src/core/types'

function progress(cfi: string, percentage = 0): Progress {
  return { bookId: 'book-1', cfi, percentage, updatedAt: 0 }
}

describe('clampPercentage', () => {
  it('把非法值归零', () => {
    expect(clampPercentage(Number.NaN)).toBe(0)
    expect(clampPercentage(-1)).toBe(0)
  })

  it('把越界值夹到边界', () => {
    expect(clampPercentage(1.5)).toBe(1)
    expect(clampPercentage(0.42)).toBe(0.42)
  })
})

describe('buildProgress', () => {
  it('带上章节名', () => {
    const result = buildProgress('book-1', { cfi: 'c1', percentage: 0.5, chapterLabel: '第二章' }, 99)
    expect(result).toEqual({
      bookId: 'book-1',
      cfi: 'c1',
      percentage: 0.5,
      chapterLabel: '第二章',
      updatedAt: 99,
    })
  })

  it('没有章节名时不写入该字段', () => {
    const result = buildProgress('book-1', { cfi: 'c1', percentage: 2 }, 1)
    expect(result.percentage).toBe(1)
    expect('chapterLabel' in result).toBe(false)
  })
})

describe('isSameLocation', () => {
  it('无历史记录时视为不同', () => {
    expect(isSameLocation(undefined, progress('a'))).toBe(false)
  })

  it('CFI 相同视为同一位置', () => {
    expect(isSameLocation(progress('a', 0.1), progress('a', 0.9))).toBe(true)
  })

  it('CFI 不同视为位置变化', () => {
    expect(isSameLocation(progress('a'), progress('b'))).toBe(false)
  })
})

describe('createProgressWriter', () => {
  beforeEach(() => {
    vi.useFakeTimers()
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('第一次 push 立即落库', async () => {
    const saved: string[] = []
    const writer = createProgressWriter(async (p) => void saved.push(p.cfi), {
      intervalMs: 1000,
      now: () => 0,
    })
    writer.push(progress('a'))
    await writer.flush()
    expect(saved).toEqual(['a'])
  })

  it('间隔内的多次 push 合并成一次尾部写入，且只写最后一个', async () => {
    let clock = 0
    const saved: string[] = []
    const writer = createProgressWriter(async (p) => void saved.push(p.cfi), {
      intervalMs: 1000,
      now: () => clock,
    })

    writer.push(progress('a'))
    await writer.flush()
    expect(saved).toEqual(['a'])

    clock = 200
    writer.push(progress('b'))
    writer.push(progress('c'))
    expect(saved).toEqual(['a'])

    vi.advanceTimersByTime(800)
    await writer.flush()
    expect(saved).toEqual(['a', 'c'])
  })

  it('flush 立即写入待处理项', async () => {
    let clock = 0
    const saved: string[] = []
    const writer = createProgressWriter(async (p) => void saved.push(p.cfi), {
      intervalMs: 5000,
      now: () => clock,
    })

    writer.push(progress('a'))
    await writer.flush()
    clock = 100
    writer.push(progress('b'))
    await writer.flush()
    expect(saved).toEqual(['a', 'b'])
  })

  it('单次保存失败不会阻断后续保存', async () => {
    let calls = 0
    const writer = createProgressWriter(
      async () => {
        calls += 1
        if (calls === 1) throw new Error('boom')
      },
      { intervalMs: 0, now: () => 0 },
    )

    writer.push(progress('a'))
    writer.push(progress('b'))
    await writer.flush()
    expect(calls).toBe(2)
  })

  it('dispose 之后不再接受写入', async () => {
    const saved: string[] = []
    const writer = createProgressWriter(async (p) => void saved.push(p.cfi), {
      intervalMs: 0,
      now: () => 0,
    })
    await writer.dispose()
    writer.push(progress('a'))
    await writer.flush()
    expect(saved).toEqual([])
  })
})
