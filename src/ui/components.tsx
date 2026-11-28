import { useEffect, useState } from 'react'

export function CoverImage({ cover, title }: { cover?: Blob; title: string }) {
  const [url, setUrl] = useState<string | null>(null)

  useEffect(() => {
    if (!cover) {
      setUrl(null)
      return
    }
    const objectUrl = URL.createObjectURL(cover)
    setUrl(objectUrl)
    return () => URL.revokeObjectURL(objectUrl)
  }, [cover])

  if (!url) {
    return (
      <div className="cover cover--placeholder" aria-hidden="true">
        {title.slice(0, 2)}
      </div>
    )
  }
  return <img className="cover" src={url} alt={`《${title}》封面`} />
}

export function Notice({ children }: { children: React.ReactNode }) {
  return (
    <div className="notice" role="status">
      {children}
    </div>
  )
}
