/**
 * 触摸滑动翻页。
 *
 * 手势判定放在引擎层，是因为触摸事件发生在书籍内容的 iframe 内部：
 * 外层 React 的 onClick/onTouch* 根本收不到 iframe 里的事件，
 * 必须在 content hook 拿到的 Document 上挂监听。
 */

export type SwipeDirection = 'next' | 'prev'

export interface SwipePoint {
  x: number
  y: number
}

export interface SwipeOptions {
  /** 触发翻页的最小水平位移（px）。 */
  threshold?: number
  /** 水平位移必须大于垂直位移的这个倍数，避免纵向滚动误触。 */
  dominance?: number
}

/**
 * 判定一次滑动。返回 null 表示「不算翻页」（位移太小，或更像纵向滚动）。
 * 向左滑 = 下一页，向右滑 = 上一页。
 */
export function resolveSwipe(
  start: SwipePoint,
  end: SwipePoint,
  options: SwipeOptions = {},
): SwipeDirection | null {
  const threshold = options.threshold ?? 48
  const dominance = options.dominance ?? 1.2

  const dx = end.x - start.x
  const dy = end.y - start.y

  if (Math.abs(dx) < threshold) return null
  if (Math.abs(dx) < Math.abs(dy) * dominance) return null

  return dx < 0 ? 'next' : 'prev'
}

interface TouchLike {
  clientX: number
  clientY: number
}

interface TouchEventLike {
  touches?: ArrayLike<TouchLike>
  changedTouches?: ArrayLike<TouchLike>
}

/**
 * 在书籍内容的 document 上挂滑动监听。
 * 监听是 passive 的：不阻止浏览器自身的滚动与缩放。
 */
export function attachSwipeTracking(
  targetDoc: Document,
  onSwipe: (direction: SwipeDirection) => void,
  options: SwipeOptions = {},
): void {
  let start: SwipePoint | null = null

  targetDoc.addEventListener(
    'touchstart',
    (event) => {
      const touch = (event as unknown as TouchEventLike).touches?.[0]
      if (!touch) return
      start = { x: touch.clientX, y: touch.clientY }
    },
    { passive: true },
  )

  targetDoc.addEventListener(
    'touchend',
    (event) => {
      const from = start
      start = null
      if (!from) return
      const touch = (event as unknown as TouchEventLike).changedTouches?.[0]
      if (!touch) return
      const direction = resolveSwipe(from, { x: touch.clientX, y: touch.clientY }, options)
      if (direction) onSwipe(direction)
    },
    { passive: true },
  )
}
