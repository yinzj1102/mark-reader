import { useEffect } from 'react'
import type { TocItem } from '../../core/types'

interface TocPanelProps {
  toc: TocItem[]
  currentLabel?: string
  onSelect: (href: string) => void
  onClose: () => void
}

export function TocPanel({ toc, currentLabel, onSelect, onClose }: TocPanelProps) {
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [onClose])

  return (
    <div className="toc" role="dialog" aria-modal="true" aria-label="目录">
      <div className="toc__backdrop" onClick={onClose} aria-hidden="true" />
      <aside className="toc__panel">
        <header className="toc__header">
          <h2 className="toc__title">目录</h2>
          <button type="button" className="btn btn--ghost" onClick={onClose} aria-label="关闭目录">
            ×
          </button>
        </header>

        {toc.length === 0 ? (
          <p className="toc__empty">这本书没有提供目录</p>
        ) : (
          <nav className="toc__list">
            {toc.map((item) => (
              <TocNode
                key={`${item.href}#${item.label}`}
                item={item}
                depth={0}
                currentLabel={currentLabel}
                onSelect={onSelect}
              />
            ))}
          </nav>
        )}
      </aside>
    </div>
  )
}

interface TocNodeProps {
  item: TocItem
  depth: number
  currentLabel?: string
  onSelect: (href: string) => void
}

function TocNode({ item, depth, currentLabel, onSelect }: TocNodeProps) {
  const active = currentLabel !== undefined && currentLabel === item.label

  return (
    <>
      <button
        type="button"
        className={`toc__item${active ? ' toc__item--active' : ''}`}
        style={{ paddingLeft: `${12 + depth * 14}px` }}
        onClick={() => onSelect(item.href)}
      >
        {item.label}
      </button>
      {item.children?.map((child) => (
        <TocNode
          key={`${child.href}#${child.label}`}
          item={child}
          depth={depth + 1}
          currentLabel={currentLabel}
          onSelect={onSelect}
        />
      ))}
    </>
  )
}
