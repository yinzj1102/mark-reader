import { describe, expect, it, vi } from 'vitest'
import { attachSwipeTracking, resolveSwipe } from '../../src/features/reader/swipe'

describe('resolveSwipe', () => {
  it('向左滑是下一页', () => {
    expect(resolveSwipe({ x: 300, y: 100 }, { x: 100, y: 105 })).toBe('next')
  })

  it('向右滑是上一页', () => {
    expect(resolveSwipe({ x: 100, y: 100 }, { x: 300, y: 102 })).toBe('prev')
  })

  it('位移不足阈值不算翻页', () => {
    expect(resolveSwipe({ x: 200, y: 100 }, { x: 180, y: 100 })).toBeNull()
  })

  it('纵向为主时不算翻页，避免和滚动打架', () => {
    expect(resolveSwipe({ x: 300, y: 100 }, { x: 250, y: 300 })).toBeNull()
  })

  it('位移正好在阈值上是翻页', () => {
    expect(resolveSwipe({ x: 300, y: 0 }, { x: 252, y: 0 })).toBe('next')
  })

  it('阈值可配置', () => {
    expect(resolveSwipe({ x: 300, y: 0 }, { x: 250, y: 0 }, { threshold: 20 })).toBe('next')
    expect(resolveSwipe({ x: 300, y: 0 }, { x: 250, y: 0 }, { threshold: 200 })).toBeNull()
  })
})

function touchEvent(type: 'touchstart' | 'touchend', x: number, y: number): Event {
  const event = new Event(type)
  const point = { clientX: x, clientY: y }
  Object.defineProperty(event, type === 'touchstart' ? 'touches' : 'changedTouches', {
    value: [point],
  })
  return event
}

function dispatch(doc: Document, type: 'touchstart' | 'touchend', x: number, y: number): void {
  doc.dispatchEvent(touchEvent(type, x, y))
}

describe('attachSwipeTracking', () => {
  it('touchstart + 左滑 touchend 触发 next', () => {
    const doc = document.implementation.createHTMLDocument('book')
    const onSwipe = vi.fn()
    attachSwipeTracking(doc, onSwipe)

    dispatch(doc, 'touchstart', 300, 100)
    dispatch(doc, 'touchend', 100, 110)

    expect(onSwipe).toHaveBeenCalledWith('next')
  })

  it('没有起始触摸时不触发', () => {
    const doc = document.implementation.createHTMLDocument('book')
    const onSwipe = vi.fn()
    attachSwipeTracking(doc, onSwipe)

    dispatch(doc, 'touchend', 100, 100)
    expect(onSwipe).not.toHaveBeenCalled()
  })

  it('纵向滑动不触发', () => {
    const doc = document.implementation.createHTMLDocument('book')
    const onSwipe = vi.fn()
    attachSwipeTracking(doc, onSwipe)

    dispatch(doc, 'touchstart', 300, 100)
    dispatch(doc, 'touchend', 260, 400)

    expect(onSwipe).not.toHaveBeenCalled()
  })

  it('一次手势只触发一次，不会残留起点', () => {
    const doc = document.implementation.createHTMLDocument('book')
    const onSwipe = vi.fn()
    attachSwipeTracking(doc, onSwipe)

    dispatch(doc, 'touchstart', 300, 100)
    dispatch(doc, 'touchend', 100, 100)
    dispatch(doc, 'touchend', 100, 100)

    expect(onSwipe).toHaveBeenCalledTimes(1)
  })
})
