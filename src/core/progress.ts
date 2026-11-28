import type { Progress, ReaderLocation } from './types'

/** 进度百分比归一到 [0, 1]，任何异常输入都退化为 0。 */
export function clampPercentage(value: number): number {
  if (!Number.isFinite(value) || value <= 0) return 0
  if (value >= 1) return 1
  return value
}

export function buildProgress(
  bookId: string,
  location: ReaderLocation,
  updatedAt: number,
): Progress {
  const progress: Progress = {
    bookId,
    cfi: location.cfi,
    percentage: clampPercentage(location.percentage),
    updatedAt,
  }
  if (location.chapterLabel) progress.chapterLabel = location.chapterLabel
  return progress
}

/** CFI 相同即视为同一位置，不需要再写库。 */
export function isSameLocation(previous: Progress | undefined, next: Progress): boolean {
  if (!previous) return false
  return previous.cfi === next.cfi
}

export interface ProgressWriterOptions {
  /** 两次落库的最小间隔，默认 2s。 */
  intervalMs?: number
  now?: () => number
}

export interface ProgressWriter {
  push(progress: Progress): void
  flush(): Promise<void>
  dispose(): Promise<void>
}

/**
 * 节流写入器：阅读中的 relocated 事件很密集，直接落库会拖慢翻页。
 * 规则：距上次写入超过 intervalMs 立即写，否则合并为尾部写入；
 * 所有写入串行化，保证后写覆盖先写，不会出现旧值盖新值。
 */
export function createProgressWriter(
  save: (progress: Progress) => Promise<void>,
  options: ProgressWriterOptions = {},
): ProgressWriter {
  const intervalMs = options.intervalMs ?? 2000
  const now = options.now ?? (() => Date.now())

  let pending: Progress | null = null
  let timer: ReturnType<typeof setTimeout> | null = null
  let lastWriteAt = Number.NEGATIVE_INFINITY
  let chain: Promise<void> = Promise.resolve()
  let disposed = false

  function write(progress: Progress): void {
    lastWriteAt = now()
    chain = chain.then(() => save(progress)).catch(() => {
      /* 单次落库失败不应打断后续保存 */
    })
  }

  function clearTimer(): void {
    if (timer !== null) {
      clearTimeout(timer)
      timer = null
    }
  }

  function push(progress: Progress): void {
    if (disposed) return
    pending = progress
    const elapsed = now() - lastWriteAt
    if (elapsed >= intervalMs) {
      clearTimer()
      const next = pending
      pending = null
      write(next)
      return
    }
    if (timer === null) {
      timer = setTimeout(() => {
        timer = null
        const next = pending
        pending = null
        if (next) write(next)
      }, Math.max(0, intervalMs - elapsed))
    }
  }

  async function flush(): Promise<void> {
    clearTimer()
    const next = pending
    pending = null
    if (next) write(next)
    await chain
  }

  async function dispose(): Promise<void> {
    disposed = true
    await flush()
  }

  return { push, flush, dispose }
}
