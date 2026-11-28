import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { ReaderLocation } from '../../src/core/types'

/**
 * 引擎层的真实行为测试。
 *
 * epubjs 在 jsdom 里跑不起来（会用浏览器专有的 CSS 命名空间选择器），
 * 所以我们替换的是「epubjs 这个外部依赖」，而不是自己的适配层 ——
 * 这样 open()/destroy()/事件转发/CFI 降级这些逻辑都是真跑的。
 */

const record = vi.hoisted(() => ({
  displayTargets: [] as Array<string | undefined>,
  failTargets: new Set<string>(),
  relocatedHandlers: [] as Array<(payload: unknown) => void>,
  payload: null as unknown,
  renditionDestroyed: 0,
  bookDestroyed: 0,
  resizeCalls: [] as Array<[number, number]>,
  contentHooks: 0,
  contentHook: null as unknown,
  swipe: [] as string[],
}))

vi.mock('epubjs', () => {
  function makeRendition() {
    return {
      display: async (target?: string) => {
        if (target && record.failTargets.has(target)) throw new Error('invalid cfi')
        record.displayTargets.push(target)
        const cfi = target ?? 'epubcfi(/6/2!/4/2)'
        const payload = record.payload ?? {
          start: { index: 0, href: 'text/ch1.xhtml', cfi, percentage: 0 },
        }
        for (const handler of record.relocatedHandlers) {
          handler(payload)
        }
      },
      next: async () => {},
      prev: async () => {},
      resize: (width: number, height: number) => {
        record.resizeCalls.push([width, height])
      },
      destroy: () => {
        record.renditionDestroyed += 1
      },
      on: (event: string, callback: (payload: unknown) => void) => {
        if (event === 'relocated') record.relocatedHandlers.push(callback)
      },
      themes: { default: () => {}, override: () => {}, fontSize: () => {} },
      hooks: {
        content: {
          register: (callback: (contents: unknown) => void) => {
            record.contentHooks += 1
            record.contentHook = callback
          },
        },
      },
    }
  }

  function makeBook() {
    return {
      ready: Promise.resolve(),
      loaded: {
        metadata: Promise.resolve({ title: '测试书', creator: '作者' }),
        navigation: Promise.resolve({ toc: [{ label: '第一章', href: 'text/ch1.xhtml' }] }),
      },
      spine: { length: 2 },
      renderTo: () => makeRendition(),
      coverUrl: async () => null,
      destroy: () => {
        record.bookDestroyed += 1
      },
    }
  }

  return { default: () => makeBook() }
})

const { createReaderEngine } = await import('../../src/features/reader/engine')

function makeContainer(): HTMLElement {
  const element = document.createElement('div')
  document.body.append(element)
  return element
}

beforeEach(() => {
  record.displayTargets.length = 0
  record.failTargets.clear()
  record.relocatedHandlers.length = 0
  record.payload = null
  record.renditionDestroyed = 0
  record.bookDestroyed = 0
  record.resizeCalls.length = 0
  record.contentHooks = 0
  record.contentHook = null
  record.swipe.length = 0
})

describe('ReaderEngine — 事件订阅', () => {
  it('open 之前注册的位置监听，在 open 之后依然有效', async () => {
    // 回归测试：open() 内部曾调用 destroy()，把上层刚注册的监听清空了，
    // 表现为顶部不显示章节名/进度、且阅读进度不会落库。
    const engine = createReaderEngine()
    const seen: ReaderLocation[] = []
    engine.onLocationChange((location) => seen.push(location))

    await engine.open(new Blob(['x']), makeContainer())

    expect(seen.length).toBeGreaterThan(0)
    expect(seen.at(-1)?.cfi).toBeTruthy()
    engine.destroy()
  })

  it('章节名与进度由 relocated 事件算出', async () => {
    const engine = createReaderEngine()
    const seen: ReaderLocation[] = []
    engine.onLocationChange((location) => seen.push(location))

    await engine.open(new Blob(['x']), makeContainer())

    const last = seen.at(-1)
    expect(last?.chapterLabel).toBe('第一章')
    // 第 1 章章首，全书共 2 章 → 0%
    expect(last?.percentage).toBe(0)
    engine.destroy()
  })

  it('取消订阅后不再收到事件', async () => {
    const engine = createReaderEngine()
    const seen: ReaderLocation[] = []
    const unsubscribe = engine.onLocationChange((location) => seen.push(location))
    unsubscribe()

    await engine.open(new Blob(['x']), makeContainer())
    expect(seen).toHaveLength(0)
    engine.destroy()
  })
})

describe('ReaderEngine — 位置恢复与降级', () => {
  it('有效的 CFI 直接恢复，并标记 resumed', async () => {
    const engine = createReaderEngine()
    const opened = await engine.open(new Blob(['x']), makeContainer(), {
      initialCfi: 'epubcfi(/6/4!/4/2)',
    })

    expect(opened.resumed).toBe(true)
    expect(record.displayTargets).toEqual(['epubcfi(/6/4!/4/2)'])
    engine.destroy()
  })

  it('CFI 失效时退回开头，resumed 为 false', async () => {
    record.failTargets.add('epubcfi(/6/99!/4/2)')
    const engine = createReaderEngine()
    const opened = await engine.open(new Blob(['x']), makeContainer(), {
      initialCfi: 'epubcfi(/6/99!/4/2)',
    })

    expect(opened.resumed).toBe(false)
    // 只有一次成功显示，且目标为空 —— 即书的第一页
    expect(record.displayTargets).toEqual([undefined])
    engine.destroy()
  })

  it('没有历史位置时直接显示第一页', async () => {
    const engine = createReaderEngine()
    const opened = await engine.open(new Blob(['x']), makeContainer())

    expect(opened.resumed).toBe(false)
    expect(record.displayTargets).toEqual([undefined])
    engine.destroy()
  })
})

describe('ReaderEngine — 全书进度估算', () => {
  function payload(index: number, percentage: number) {
    return { start: { index, href: 'text/ch1.xhtml', cfi: 'epubcfi(/6/2)', percentage } }
  }

  it('章首为 0%，章末为 100%，章内连续增长', async () => {
    const engine = createReaderEngine()
    const seen: ReaderLocation[] = []
    engine.onLocationChange((location) => seen.push(location))

    record.payload = payload(0, 0)
    await engine.open(new Blob(['x']), makeContainer())
    expect(seen.at(-1)?.percentage).toBe(0)

    record.payload = payload(0, 0.5)
    await engine.display('epubcfi(/6/2!/4/6)')
    expect(seen.at(-1)?.percentage).toBeCloseTo(0.25)

    record.payload = payload(1, 0)
    await engine.display('epubcfi(/6/4!/4/2)')
    expect(seen.at(-1)?.percentage).toBeCloseTo(0.5)

    record.payload = payload(1, 1)
    await engine.display('epubcfi(/6/4!/4/9)')
    expect(seen.at(-1)?.percentage).toBeCloseTo(1)

    engine.destroy()
  })

  it('进度单调不减', async () => {
    const engine = createReaderEngine()
    const percentages: number[] = []
    engine.onLocationChange((location) => percentages.push(location.percentage))

    record.payload = payload(0, 0)
    await engine.open(new Blob(['x']), makeContainer())
    for (const [index, within] of [
      [0, 0.3],
      [0, 0.9],
      [1, 0.1],
      [1, 0.6],
    ] as const) {
      record.payload = payload(index, within)
      await engine.display('epubcfi(/6/x)')
    }

    for (let i = 1; i < percentages.length; i += 1) {
      expect(percentages[i]).toBeGreaterThanOrEqual(percentages[i - 1] as number)
    }
    engine.destroy()
  })
})

describe('ReaderEngine — 触摸滑动', () => {
  function runContentHook(doc: Document): void {
    const hook = record.contentHook as (contents: { document: Document }) => void
    hook({ document: doc })
  }

  function touchEvent(type: 'touchstart' | 'touchend', x: number, y: number): Event {
    const event = new Event(type)
    const point = { clientX: x, clientY: y }
    Object.defineProperty(event, type === 'touchstart' ? 'touches' : 'changedTouches', {
      value: [point],
    })
    return event
  }

  it('内容层左滑触发 onSwipe(next)', async () => {
    const engine = createReaderEngine()
    const directions: string[] = []
    engine.onSwipe((direction) => directions.push(direction))

    await engine.open(new Blob(['x']), makeContainer())
    const doc = document.implementation.createHTMLDocument('book')
    runContentHook(doc)
    doc.dispatchEvent(touchEvent('touchstart', 300, 100))
    doc.dispatchEvent(touchEvent('touchend', 100, 105))

    expect(directions).toEqual(['next'])
    engine.destroy()
  })

  it('取消订阅后不再收到滑动', async () => {
    const engine = createReaderEngine()
    const directions: string[] = []
    const off = engine.onSwipe((direction) => directions.push(direction))
    off()

    await engine.open(new Blob(['x']), makeContainer())
    const doc = document.implementation.createHTMLDocument('book')
    runContentHook(doc)
    doc.dispatchEvent(touchEvent('touchstart', 300, 100))
    doc.dispatchEvent(touchEvent('touchend', 100, 105))

    expect(directions).toEqual([])
    engine.destroy()
  })
})

describe('ReaderEngine — 资源管理', () => {
  it('注册了内容钩子（安全加固挂载点）', async () => {
    const engine = createReaderEngine()
    await engine.open(new Blob(['x']), makeContainer())

    expect(record.contentHooks).toBe(1)
    engine.destroy()
  })

  it('窗口尺寸变化会转给 rendition 重新分页', async () => {
    const engine = createReaderEngine()
    await engine.open(new Blob(['x']), makeContainer())

    window.dispatchEvent(new Event('resize'))
    expect(record.resizeCalls.length).toBeGreaterThan(0)
    engine.destroy()
  })

  it('destroy 会释放 rendition 与 book，并停止转发事件', async () => {
    const engine = createReaderEngine()
    const seen: ReaderLocation[] = []
    engine.onLocationChange((location) => seen.push(location))
    await engine.open(new Blob(['x']), makeContainer())
    const before = seen.length

    engine.destroy()
    expect(record.renditionDestroyed).toBe(1)
    expect(record.bookDestroyed).toBe(1)

    // 销毁后再触发 resize 不应再调用已释放的 rendition
    const resizesBefore = record.resizeCalls.length
    window.dispatchEvent(new Event('resize'))
    expect(record.resizeCalls.length).toBe(resizesBefore)
    expect(seen.length).toBe(before)
  })

  it('打开第二本书时不会误清空订阅者', async () => {
    const engine = createReaderEngine()
    const seen: ReaderLocation[] = []
    engine.onLocationChange((location) => seen.push(location))

    await engine.open(new Blob(['x']), makeContainer())
    const afterFirst = seen.length
    await engine.open(new Blob(['y']), makeContainer())

    expect(seen.length).toBeGreaterThan(afterFirst)
    engine.destroy()
  })
})
